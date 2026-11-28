"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { TYPE_COLOR } from "@/lib/constants";

/**
 * The food chain as a chain, not a pair of columns.
 *
 * Energy runs left to right: plants feed herbivores, herbivores feed
 * predators. Every node can be opened to grow the chain another step, which
 * is the point — a reader follows grass to zebra to lion themselves instead
 * of being shown one fixed picture.
 */

export type ChainNode = {
  taxonName: string;
  commonName: string | null;
  group: string | null;
  sourceCount: number;
  slug: string | null;
};

type Column = {
  /** what this column was grown from; null for the starting animal */
  parent: string | null;
  direction: "EATS" | "EATEN_BY";
  nodes: ChainNode[];
  loading: boolean;
  error: string | null;
};

type Props = {
  focus: { commonName: string; scientificName: string; accentColor: string | null; primaryType: string };
  initialEats: ChainNode[];
  initialEatenBy: ChainNode[];
};

const PLANT = "#15803d";

function colourFor(node: ChainNode) {
  if (node.group === "Plant") return PLANT;
  return (node.group && TYPE_COLOR[node.group]) || "#5c6070";
}

export function FoodChain({ focus, initialEats, initialEatenBy }: Props) {
  // columns to the left of the focus animal are what it eats, and what those eat
  const [left, setLeft] = useState<Column[]>([
    { parent: null, direction: "EATS", nodes: initialEats, loading: false, error: null },
  ]);
  const [right, setRight] = useState<Column[]>([
    { parent: null, direction: "EATEN_BY", nodes: initialEatenBy, loading: false, error: null },
  ]);
  const [openPath, setOpenPath] = useState<{ side: "left" | "right"; depth: number; taxon: string } | null>(null);

  const grow = useCallback(
    async (side: "left" | "right", depth: number, node: ChainNode) => {
      const setter = side === "left" ? setLeft : setRight;
      const direction = side === "left" ? "EATS" : "EATEN_BY";

      setOpenPath({ side, depth, taxon: node.taxonName });
      setter((cols) => [
        ...cols.slice(0, depth + 1),
        { parent: node.taxonName, direction, nodes: [], loading: true, error: null },
      ]);

      const res = await fetch(`/api/food-chain?taxon=${encodeURIComponent(node.taxonName)}`);
      const body = await res.json();
      const nodes: ChainNode[] = (direction === "EATS" ? body.eats : body.eatenBy) ?? [];

      setter((cols) => {
        const next = [...cols];
        next[depth + 1] = {
          parent: node.taxonName,
          direction,
          nodes,
          loading: false,
          error:
            body.error ??
            (nodes.length === 0
              ? `Nothing recorded for ${node.commonName ?? node.taxonName}.`
              : null),
        };
        return next;
      });
    },
    [],
  );

  const collapse = (side: "left" | "right", depth: number) => {
    const setter = side === "left" ? setLeft : setRight;
    setter((cols) => cols.slice(0, depth + 1));
    setOpenPath(null);
  };

  const accent = focus.accentColor ?? "#00c2a8";

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <p className="label">What it eats →</p>
        <p className="text-xs text-muted">Energy flows left to right. Open any card to grow the chain.</p>
        <p className="label">→ What eats it</p>
      </div>

      <div className="scroll-thin overflow-x-auto">
        <div className="flex min-w-max items-stretch gap-3 p-4">
          {/* deepest prey first, so the chain reads left to right */}
          {[...left].reverse().map((col, i) => {
            const depth = left.length - 1 - i;
            return (
              <ChainColumn
                key={`l-${depth}`}
                col={col}
                side="left"
                depth={depth}
                heading={depth === 0 ? "Eaten by this animal" : `What ${shorten(col.parent)} eats`}
                openTaxon={openPath?.side === "left" && openPath.depth === depth ? openPath.taxon : null}
                canCollapse={depth > 0}
                onOpen={grow}
                onCollapse={collapse}
              />
            );
          })}

          {/* the animal itself */}
          <div className="flex w-[13rem] shrink-0 flex-col justify-center">
            <div
              className="rounded-xl border-2 p-4 text-center"
              style={{ borderColor: accent, backgroundColor: `${accent}14` }}
            >
              <p className="label" style={{ color: accent }}>This animal</p>
              <p className="mt-1.5 text-md font-bold leading-tight text-ink">{focus.commonName}</p>
              <p className="text-xs italic text-muted">{focus.scientificName}</p>
            </div>
          </div>

          {right.map((col, depth) => (
            <ChainColumn
              key={`r-${depth}`}
              col={col}
              side="right"
              depth={depth}
              heading={depth === 0 ? "Eats this animal" : `What eats ${shorten(col.parent)}`}
              openTaxon={openPath?.side === "right" && openPath.depth === depth ? openPath.taxon : null}
              canCollapse={depth > 0}
              onOpen={grow}
              onCollapse={collapse}
            />
          ))}
        </div>
      </div>

      <p className="border-t border-line px-4 py-2.5 text-xs leading-[1.6] text-muted">
        Each step is looked up live from{" "}
        <a href="https://www.globalbioticinteractions.org" target="_blank" rel="noreferrer noopener"
          className="font-semibold text-brand-dark hover:underline">GloBI</a>
        , which collects feeding records from published field studies. Green cards are plants.
        A card with an arrow can be opened; one without has no records under that name.
      </p>
    </div>
  );
}

function shorten(name: string | null) {
  if (!name) return "it";
  return name.length > 18 ? `${name.slice(0, 17)}…` : name;
}

function ChainColumn({
  col, side, depth, heading, openTaxon, canCollapse, onOpen, onCollapse,
}: {
  col: Column;
  side: "left" | "right";
  depth: number;
  heading: string;
  openTaxon: string | null;
  canCollapse: boolean;
  onOpen: (side: "left" | "right", depth: number, node: ChainNode) => void;
  onCollapse: (side: "left" | "right", depth: number) => void;
}) {
  return (
    <div className="w-[15rem] shrink-0">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <p className="label truncate">{heading}</p>
        {canCollapse && (
          <button
            type="button"
            onClick={() => onCollapse(side, depth - 1)}
            className="text-xs font-semibold text-muted hover:text-ink"
            aria-label="Close this step"
          >
            ✕
          </button>
        )}
      </div>

      {col.loading && (
        <p className="rounded-lg border border-line p-3 text-sm text-muted" role="status">
          Looking it up…
        </p>
      )}

      {col.error && !col.loading && (
        <p className="rounded-lg border border-line bg-subtle p-3 text-sm text-muted">{col.error}</p>
      )}

      {!col.loading && col.nodes.length > 0 && (
        <ul className="space-y-1.5">
          {col.nodes.map((n) => {
            const open = openTaxon === n.taxonName;
            const colour = colourFor(n);
            return (
              <li key={n.taxonName}>
                <div
                  className={`rounded-lg border p-2.5 transition-colors ${
                    open ? "border-brand bg-brand-light" : "border-line bg-surface hover:border-muted"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: colour }}
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      {n.slug ? (
                        <Link
                          href={`/dex/${n.slug}`}
                          className="block truncate text-sm font-semibold text-brand-dark hover:underline"
                        >
                          {n.commonName ?? n.taxonName}
                        </Link>
                      ) : (
                        <p className="truncate text-sm font-semibold text-ink">
                          {n.commonName ?? n.taxonName}
                        </p>
                      )}
                      {n.commonName && (
                        <p className="truncate text-xs italic text-muted">{n.taxonName}</p>
                      )}
                      <p className="text-xs text-muted">
                        {n.group ?? "Unclassified"}
                        {n.sourceCount > 1 && ` · ${n.sourceCount} studies`}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpen(side, depth, n)}
                    aria-expanded={open}
                    className="mt-2 w-full rounded-md border border-line px-2 py-1 text-xs font-semibold text-body transition-colors hover:border-brand hover:text-brand-dark"
                  >
                    {side === "left" ? "What does it eat? →" : "← What eats it?"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
