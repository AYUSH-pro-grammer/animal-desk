"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { TYPE_COLOR } from "@/lib/constants";
import type { ChainStep } from "@/lib/services/chain";

/**
 * The food chain from the bottom up.
 *
 * A food web drawn all at once is a hairball. A chain is a story: grass feeds
 * a zebra, the zebra feeds a lion. So this starts at a plant and grows one
 * column at a time, rightwards, each column answering "and what eats that?".
 * Catalogue animals come first in every column and open their own profile,
 * which is the point — the chain is a route into the dex, not a diagram.
 */

export type Producer = {
  taxon: string;
  label: string;
  sub: string;
  blurb: string;
};

type Level = {
  /** the taxon this column was grown from */
  from: ChainStep;
  nodes: ChainStep[];
  loading: boolean;
  error: string | null;
  /** which card here is open, i.e. grew the column to its right */
  picked: string | null;
};

const PLANT = "#15803d";

function producerStep(p: Producer): ChainStep {
  return {
    taxonName: p.taxon,
    commonName: p.label,
    group: "Plant",
    sourceCount: 0,
    slug: null,
    accentColor: PLANT,
    inDex: false,
  };
}

function colourOf(n: ChainStep) {
  if (n.accentColor) return n.accentColor;
  if (n.group === "Plant") return PLANT;
  return (n.group && TYPE_COLOR[n.group]) || "#5c6070";
}

function labelOf(n: ChainStep) {
  return n.commonName ?? n.taxonName;
}

export function ChainExplorer({
  producers,
  initialProducer,
  initialNodes,
  initialError,
}: {
  producers: Producer[];
  initialProducer: Producer;
  initialNodes: ChainStep[];
  initialError: string | null;
}) {
  const [producer, setProducer] = useState(initialProducer);
  const [levels, setLevels] = useState<Level[]>([
    {
      from: producerStep(initialProducer),
      nodes: initialNodes,
      loading: false,
      error: initialError,
      picked: null,
    },
  ]);

  const fetchStep = useCallback(async (taxon: string) => {
    const res = await fetch(`/api/food-chain?taxon=${encodeURIComponent(taxon)}`);
    const body = (await res.json()) as { eatenBy?: ChainStep[]; error?: string };
    return { nodes: body.eatenBy ?? [], error: body.error ?? null };
  }, []);

  /** Open a card: cut everything to its right, then grow one new column. */
  const open = useCallback(
    async (depth: number, node: ChainStep) => {
      setLevels((prev) => [
        ...prev.slice(0, depth + 1).map((l, i) =>
          i === depth ? { ...l, picked: node.taxonName } : l,
        ),
        { from: node, nodes: [], loading: true, error: null, picked: null },
      ]);

      const { nodes, error } = await fetchStep(node.taxonName);

      setLevels((prev) => {
        // the reader may have clicked elsewhere while this was in flight
        if (prev.length !== depth + 2 || prev[depth + 1].from.taxonName !== node.taxonName) {
          return prev;
        }
        const next = [...prev];
        next[depth + 1] = {
          from: node,
          nodes,
          loading: false,
          error:
            error ??
            (nodes.length === 0
              ? `No predator of ${labelOf(node)} has been recorded. It may sit at the top of its chain.`
              : null),
          picked: null,
        };
        return next;
      });
    },
    [fetchStep],
  );

  /** Walk back along the trail. */
  const collapseTo = useCallback((depth: number) => {
    setLevels((prev) =>
      prev.slice(0, depth + 1).map((l, i) => (i === depth ? { ...l, picked: null } : l)),
    );
  }, []);

  const switchProducer = useCallback(
    async (p: Producer) => {
      setProducer(p);
      setLevels([
        { from: producerStep(p), nodes: [], loading: true, error: null, picked: null },
      ]);
      const { nodes, error } = await fetchStep(p.taxon);
      setLevels((prev) => {
        if (prev[0]?.from.taxonName !== p.taxon) return prev;
        return [
          {
            from: producerStep(p),
            nodes,
            loading: false,
            error: error ?? (nodes.length === 0 ? "Nothing recorded here yet." : null),
            picked: null,
          },
        ];
      });
    },
    [fetchStep],
  );

  const trail = levels.map((l) => l.from);

  return (
    <div className="space-y-5">
      {/* where the chain starts */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="label mr-1">Start from</span>
        {producers.map((p) => {
          const active = p.taxon === producer.taxon;
          return (
            <button
              key={p.taxon}
              type="button"
              onClick={() => !active && switchProducer(p)}
              aria-pressed={active}
              className={`rounded-md border px-3 py-1.5 text-sm font-semibold transition-colors ${
                active
                  ? "border-transparent bg-brand-light text-brand-dark"
                  : "border-line text-body hover:border-muted hover:text-ink"
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <p className="max-w-3xl text-base leading-[1.6] text-body">{producer.blurb}</p>

      {/* the chain so far, as words */}
      {trail.length > 1 && (
        <nav aria-label="Chain so far" className="flex flex-wrap items-center gap-1.5 text-sm">
          {trail.map((n, i) => (
            <span key={`${n.taxonName}-${i}`} className="flex items-center gap-1.5">
              {i > 0 && <span className="text-muted" aria-hidden>→</span>}
              {i === trail.length - 1 ? (
                <span className="font-semibold text-ink">{labelOf(n)}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => collapseTo(i)}
                  className="font-medium text-brand-dark hover:underline"
                >
                  {labelOf(n)}
                </button>
              )}
            </span>
          ))}
        </nav>
      )}

      <div className="card scroll-thin overflow-x-auto">
        <div className="flex min-w-max items-start gap-0 p-4">
          {/* the producer: where the energy enters */}
          <div className="w-[13rem] shrink-0">
            <p className="label mb-2">Producer</p>
            <div
              className="rounded-xl border-2 p-4"
              style={{ borderColor: PLANT, backgroundColor: `${PLANT}14` }}
            >
              <p className="text-md font-bold leading-tight text-ink">{producer.label}</p>
              <p className="mt-0.5 text-xs italic text-muted">{producer.sub}</p>
              <p className="mt-2 text-xs leading-[1.5] text-body">
                Makes its own food from sunlight. Every chain above it runs on this.
              </p>
            </div>
          </div>

          {levels.map((level, depth) => (
            <div key={`${level.from.taxonName}-${depth}`} className="flex shrink-0 items-start">
              <Arrow />
              <ChainColumn level={level} depth={depth} onOpen={open} />
            </div>
          ))}
        </div>
      </div>

      <p className="max-w-3xl text-sm leading-[1.6] text-muted">
        Every link is looked up live from{" "}
        <a
          href="https://www.globalbioticinteractions.org"
          target="_blank"
          rel="noreferrer noopener"
          className="font-semibold text-brand-dark hover:underline"
        >
          Global Biotic Interactions
        </a>
        , which collects feeding records from published field studies. Animals held in the dex
        come first and open their own profile. The ones below them are real records we simply
        have no entry for yet — and an animal with no predators recorded is not an animal with
        no predators, only one nobody has published on under that name.
      </p>
    </div>
  );
}

function Arrow() {
  return (
    <div className="flex w-10 shrink-0 flex-col items-center pt-9" aria-hidden>
      <span className="text-xs font-semibold text-muted">eaten by</span>
      <svg width="34" height="10" viewBox="0 0 34 10" className="mt-1 text-line">
        <path d="M0 5h27" stroke="currentColor" strokeWidth="1.5" />
        <path d="M26 1l6 4-6 4z" fill="currentColor" />
      </svg>
    </div>
  );
}

function ChainColumn({
  level,
  depth,
  onOpen,
}: {
  level: Level;
  depth: number;
  onOpen: (depth: number, node: ChainStep) => void;
}) {
  const inDex = level.nodes.filter((n) => n.inDex);
  const others = level.nodes.filter((n) => !n.inDex);

  return (
    <div className="w-[15.5rem] shrink-0">
      <p className="label mb-2 truncate">
        {depth === 0 ? "Eats it" : `Eats ${labelOf(level.from)}`}
      </p>

      {level.loading && (
        <p className="rounded-lg border border-line p-3 text-sm text-muted" role="status">
          Looking it up…
        </p>
      )}

      {level.error && !level.loading && level.nodes.length === 0 && (
        <p className="rounded-lg border border-line bg-subtle p-3 text-sm leading-[1.5] text-muted">
          {level.error}
        </p>
      )}

      {/* An apex predator ends the chain. Say so, rather than leaving a blank
          column that reads like something failed to load. */}
      {!level.loading && !level.error && inDex.length === 0 && (
        <p className="rounded-lg border border-line bg-subtle p-3 text-sm leading-[1.5] text-muted">
          Nothing in the dex preys on {labelOf(level.from)}
          {others.length > 0
            ? ". The records below are real, but we hold no entry for them yet."
            : " — it sits at the top of this chain."}
        </p>
      )}

      {!level.loading && inDex.length > 0 && (
        <ul className="scroll-thin max-h-[30rem] space-y-1.5 overflow-y-auto pr-0.5">
          {inDex.map((n) => (
            <li key={n.taxonName}>
              <Card node={n} open={level.picked === n.taxonName} onOpen={() => onOpen(depth, n)} />
            </li>
          ))}
        </ul>
      )}

      {!level.loading && others.length > 0 && (
        <details className="mt-2.5 group">
          <summary className="cursor-pointer list-none rounded-md border border-line px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-ink">
            {others.length} more, not in the dex
          </summary>
          <ul className="mt-1.5 space-y-1.5">
            {others.map((n) => (
              <li key={n.taxonName}>
                <Card
                  node={n}
                  open={level.picked === n.taxonName}
                  onOpen={() => onOpen(depth, n)}
                />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function Card({
  node,
  open,
  onOpen,
}: {
  node: ChainStep;
  open: boolean;
  onOpen: () => void;
}) {
  const colour = colourOf(node);

  return (
    <div
      className={`rounded-lg border transition-colors ${
        open ? "border-brand bg-brand-light" : "border-line bg-surface hover:border-muted"
      } ${node.inDex ? "" : "opacity-80"}`}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-expanded={open}
        className="flex w-full items-start gap-2 p-2.5 text-left"
      >
        <span
          className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: colour }}
          aria-hidden
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink">{labelOf(node)}</span>
          {node.commonName && (
            <span className="block truncate text-xs italic text-muted">{node.taxonName}</span>
          )}
          <span className="mt-0.5 block truncate text-xs text-muted">
            {node.group ?? "Unclassified"}
            {node.sourceCount > 1 && ` · ${node.sourceCount} studies`}
          </span>
        </span>
        <span className="mt-0.5 shrink-0 text-xs font-semibold text-muted" aria-hidden>
          {open ? "−" : "+"}
        </span>
      </button>

      {node.slug && (
        <Link
          href={`/dex/${node.slug}`}
          className="block border-t border-line px-2.5 py-1.5 text-xs font-semibold text-brand-dark hover:bg-subtle"
        >
          Open profile →
        </Link>
      )}
    </div>
  );
}
