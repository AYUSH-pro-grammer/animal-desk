"use client";

import Link from "next/link";
import { useState } from "react";
import { TYPE_COLOR } from "@/lib/constants";

export type WebNode = {
  id: string;
  taxonName: string;
  commonName: string | null;
  group: string | null;
  sourceCount: number;
  slug: string | null;
  accentColor: string | null;
};

export type FoodWebData = {
  eats: WebNode[];
  eatenBy: WebNode[];
  totalEats: number;
  totalEatenBy: number;
};

type Props = {
  focus: { commonName: string; scientificName: string; accentColor: string | null };
  data: FoodWebData;
  /** where a catalogue node leads: the dex entry, or the next step of a walk */
  linkBase?: "/dex" | "/food-web";
  /** appended to every node link, so a walk keeps its trail */
  linkQuery?: string;
};

/* ---- geometry ---------------------------------------------------------- */

const W = 1000;
const COL_W = 260;      // width of a side card
const CENTRE_W = 232;
const ROW_H = 66;       // vertical pitch between nodes
const PAD_Y = 28;

function layout(count: number, height: number) {
  if (count === 0) return [];
  const span = (count - 1) * ROW_H;
  const top = (height - span) / 2;
  return Array.from({ length: count }, (_, i) => top + i * ROW_H);
}

/** Energy flows from the eaten to the eater, so arrows point at the consumer. */
function linkPath(fromX: number, fromY: number, toX: number, toY: number) {
  const dx = Math.abs(toX - fromX);
  const c = Math.max(48, dx * 0.45);
  const dir = toX > fromX ? 1 : -1;
  return `M ${fromX} ${fromY} C ${fromX + c * dir} ${fromY}, ${toX - c * dir} ${toY}, ${toX} ${toY}`;
}

function strokeFor(sourceCount: number) {
  // 1 study -> hairline, 5+ -> confident
  return Math.min(5, 1.4 + Math.log2(Math.max(1, sourceCount)) * 1.25);
}

export function FoodWeb({ focus, data, linkBase = "/dex", linkQuery = "" }: Props) {
  const [hover, setHover] = useState<string | null>(null);

  const left = data.eatenBy;
  const right = data.eats;
  const rows = Math.max(left.length, right.length, 1);
  const H = Math.max(300, rows * ROW_H + PAD_Y * 2);

  const leftY = layout(left.length, H);
  const rightY = layout(right.length, H);
  const centreY = H / 2;

  const leftX = COL_W;                 // right edge of the left column
  const rightX = W - COL_W;            // left edge of the right column
  const centreLeft = W / 2 - CENTRE_W / 2;
  const centreRight = W / 2 + CENTRE_W / 2;

  const accent = focus.accentColor ?? "#00c2a8";
  const nothing = left.length === 0 && right.length === 0;

  if (nothing) {
    return (
      <div className="card p-8 text-center">
        <p className="text-md font-semibold text-ink">No feeding links recorded yet.</p>
        <p className="mx-auto mt-2 max-w-md text-base leading-[1.6] text-body">
          A curator can pull this animal&rsquo;s predators and prey from the Global Biotic
          Interactions database, which collects them from published field studies.
        </p>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      {/* legend */}
      <div className="hidden flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5 md:flex">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <span className="label">Eaten by</span>
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <svg width="26" height="8" aria-hidden>
              <line x1="1" y1="4" x2="25" y2="4" stroke="var(--color-muted)" strokeWidth="1.2" />
            </svg>
            one study
          </span>
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <svg width="26" height="8" aria-hidden>
              <line x1="1" y1="4" x2="25" y2="4" stroke="var(--color-muted)" strokeWidth="3.6" />
            </svg>
            many studies
          </span>
        </div>
        <span className="label">Eats</span>
      </div>

      {/* ---------- wide: the actual web ---------- */}
      <div className="hidden overflow-x-auto md:block">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full min-w-[720px]"
          role="img"
          aria-label={`Food web for ${focus.commonName}: eaten by ${left.length}, eats ${right.length}`}
        >
          <defs>
            <marker id="fw-arrow" viewBox="0 0 10 10" refX="9" refY="5"
              markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--color-muted)" />
            </marker>
            <marker id="fw-arrow-on" viewBox="0 0 10 10" refX="9" refY="5"
              markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill={accent} />
            </marker>
          </defs>

          {/* links: prey -> focus -> predator, always pointing at the eater */}
          <g fill="none">
            {right.map((n, i) => {
              const on = hover === n.id;
              return (
                <path
                  key={n.id}
                  d={linkPath(rightX, rightY[i], centreRight, centreY)}
                  stroke={on ? accent : "#cbd4e1"}
                  strokeWidth={strokeFor(n.sourceCount)}
                  markerEnd={on ? "url(#fw-arrow-on)" : "url(#fw-arrow)"}
                  opacity={hover && !on ? 0.35 : 1}
                />
              );
            })}
            {left.map((n, i) => {
              const on = hover === n.id;
              return (
                <path
                  key={n.id}
                  d={linkPath(centreLeft, centreY, leftX, leftY[i])}
                  stroke={on ? accent : "#cbd4e1"}
                  strokeWidth={strokeFor(n.sourceCount)}
                  markerEnd={on ? "url(#fw-arrow-on)" : "url(#fw-arrow)"}
                  opacity={hover && !on ? 0.35 : 1}
                />
              );
            })}
          </g>

          {/* centre */}
          <g>
            <rect
              x={centreLeft} y={centreY - 33} width={CENTRE_W} height={66} rx="12"
              fill={`${accent}1f`} stroke={accent} strokeWidth="1.5"
            />
            <text x={W / 2} y={centreY - 7} textAnchor="middle"
              className="fill-[var(--color-ink)]" fontSize="17" fontWeight="700">
              {truncate(focus.commonName, 24)}
            </text>
            <text x={W / 2} y={centreY + 13} textAnchor="middle"
              className="fill-[var(--color-muted)]" fontSize="12" fontStyle="italic">
              {truncate(focus.scientificName, 28)}
            </text>
          </g>

          {left.map((n, i) => (
            <NodeBox key={n.id} node={n} x={0} y={leftY[i]} width={COL_W - 14} align="left"
              hovered={hover === n.id} dim={Boolean(hover) && hover !== n.id}
              onHover={setHover} accent={accent} linkBase={linkBase} linkQuery={linkQuery} />
          ))}
          {right.map((n, i) => (
            <NodeBox key={n.id} node={n} x={rightX + 14} y={rightY[i]} width={COL_W - 14} align="right"
              hovered={hover === n.id} dim={Boolean(hover) && hover !== n.id}
              onHover={setHover} accent={accent} linkBase={linkBase} linkQuery={linkQuery} />
          ))}
        </svg>
      </div>

      {/* ---------- narrow: two honest lists ---------- */}
      <div className="grid gap-5 p-4 md:hidden">
        <NodeList title="Eaten by" nodes={left} total={data.totalEatenBy} linkBase={linkBase} linkQuery={linkQuery}
          empty="No predator recorded — this animal sits at the top of its web." />
        <NodeList title="Eats" nodes={right} total={data.totalEats} linkBase={linkBase} linkQuery={linkQuery}
          empty="No prey recorded." />
      </div>

      <p className="border-t border-line px-4 py-2.5 text-xs text-muted">
        Interactions from the{" "}
        <a href="https://www.globalbioticinteractions.org" target="_blank" rel="noreferrer noopener"
          className="font-semibold text-brand-dark hover:underline">
          Global Biotic Interactions
        </a>{" "}
        database, compiled from published field studies. Line weight shows how many studies
        record each interaction. Showing {left.length} of {data.totalEatenBy} predators and{" "}
        {right.length} of {data.totalEats} prey.
      </p>
    </div>
  );
}

/* ---- pieces ------------------------------------------------------------ */

function truncate(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

function NodeBox({
  node, x, y, width, align, hovered, dim, onHover, accent, linkBase, linkQuery,
}: {
  node: WebNode; x: number; y: number; width: number;
  align: "left" | "right"; hovered: boolean; dim: boolean;
  onHover: (id: string | null) => void; accent: string; linkBase: string; linkQuery: string;
}) {
  const colour = node.group ? (TYPE_COLOR[node.group] ?? "#5c6070") : "#9ea5b4";
  const label = node.commonName ?? node.taxonName;
  const sub = node.commonName ? node.taxonName : node.group ?? "";
  const textX = align === "left" ? x + width - 12 : x + 12;
  const anchor = align === "left" ? "end" : "start";
  const dotX = align === "left" ? x + 10 : x + width - 10;

  const body = (
    <g
      onMouseEnter={() => onHover(node.id)}
      onMouseLeave={() => onHover(null)}
      opacity={dim ? 0.45 : 1}
      style={{ cursor: node.slug ? "pointer" : "default" }}
    >
      <rect
        x={x} y={y - 23} width={width} height={46} rx="10"
        fill={hovered ? `${accent}14` : "var(--color-surface)"}
        stroke={hovered ? accent : "var(--color-line)"}
        strokeWidth={hovered ? 1.6 : 1}
      />
      <circle cx={dotX} cy={y} r="4" fill={colour} />
      <text x={textX} y={y - 2} textAnchor={anchor} fontSize="14.5" fontWeight="600"
        className={node.slug ? "fill-[var(--color-brand-dark)]" : "fill-[var(--color-ink)]"}>
        {truncate(label, 28)}
      </text>
      <text x={textX} y={y + 14} textAnchor={anchor} fontSize="11.5"
        className="fill-[var(--color-muted)]" fontStyle={node.commonName ? "italic" : "normal"}>
        {truncate(sub, 32)}
      </text>
    </g>
  );

  if (!node.slug) return body;
  return (
    <Link href={`${linkBase}/${node.slug}${linkQuery}`} aria-label={`Open ${label}`}>
      {body}
    </Link>
  );
}

function NodeList({
  title, nodes, total, empty, linkBase = "/dex", linkQuery = "",
}: { title: string; nodes: WebNode[]; total: number; empty: string; linkBase?: string; linkQuery?: string }) {
  return (
    <section>
      <h3 className="label">
        {title} {total > 0 && <span className="text-brand-dark">({total})</span>}
      </h3>
      {nodes.length === 0 ? (
        <p className="mt-2 text-base text-muted">{empty}</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {nodes.map((n) => {
            const colour = n.group ? (TYPE_COLOR[n.group] ?? "#5c6070") : "#9ea5b4";
            const label = n.commonName ?? n.taxonName;
            const inner = (
              <span className="flex items-center gap-2.5">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: colour }} />
                <span className="min-w-0">
                  <span className={`block truncate text-base font-semibold ${n.slug ? "text-brand-dark" : "text-ink"}`}>
                    {label}
                  </span>
                  {n.commonName && (
                    <span className="block truncate text-xs italic text-muted">{n.taxonName}</span>
                  )}
                </span>
              </span>
            );
            return (
              <li key={n.id} className="rounded-md border border-line px-3 py-2">
                {n.slug ? <Link href={`${linkBase}/${n.slug}${linkQuery}`}>{inner}</Link> : inner}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
