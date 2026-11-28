"use client";

import Link from "next/link";
import { useState } from "react";
import { TYPE_COLOR } from "@/lib/constants";

export type MapAnimal = {
  slug: string;
  commonName: string;
  scientificName: string;
  accentColor: string | null;
  primaryType: string;
  tier: number;
  eatsCount: number;
  eatenByCount: number;
};

export type MapEdge = {
  id: string;
  predatorSlug: string;
  preySlug: string;
  sourceCount: number;
};

const W = 1120;
const NODE_W = 196;
const NODE_H = 56;
const TIER_GAP = 156;
const PAD = 52;

/**
 * The animals in the dex that are recorded eating each other, stacked by how
 * far up the chain they sit. Energy flows upward, so arrows point at the eater.
 */
export function WebMap({ animals, edges }: { animals: MapAnimal[]; edges: MapEdge[] }) {
  const [hover, setHover] = useState<string | null>(null);

  if (animals.length === 0) {
    return (
      <div className="card p-10 text-center">
        <p className="text-md font-semibold text-ink">No animal in the dex eats another one yet.</p>
        <p className="mx-auto mt-2 max-w-lg text-base leading-[1.6] text-body">
          Links appear here as soon as two catalogue animals turn up in the same recorded
          interaction. Add more animals, or pull their food webs, and the map fills in.
        </p>
      </div>
    );
  }

  const tiers = [...new Set(animals.map((a) => a.tier))].sort((a, b) => b - a);
  const rows = tiers.map((t) => animals.filter((a) => a.tier === t));
  const H = PAD * 2 + (rows.length - 1) * TIER_GAP + NODE_H;

  const pos = new Map<string, { x: number; y: number }>();
  rows.forEach((row, ri) => {
    const totalW = row.length * NODE_W + (row.length - 1) * 28;
    const startX = (W - totalW) / 2;
    row.forEach((a, i) => {
      pos.set(a.slug, {
        x: startX + i * (NODE_W + 28) + NODE_W / 2,
        y: PAD + ri * TIER_GAP + NODE_H / 2,
      });
    });
  });

  const tierLabel = (t: number, i: number) =>
    i === 0 ? "Top of the chain" : t === 0 ? "Eaten here" : "Eats and is eaten";

  const touches = (slug: string) =>
    hover === slug ||
    edges.some(
      (e) =>
        (e.predatorSlug === hover && e.preySlug === slug) ||
        (e.preySlug === hover && e.predatorSlug === slug),
    );

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full min-w-[760px]"
          role="img"
          aria-label={`${animals.length} animals in the dex connected by ${edges.length} feeding links`}
        >
          <defs>
            <marker id="wm-arrow" viewBox="0 0 10 10" refX="9" refY="5"
              markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#b6c0cf" />
            </marker>
            <marker id="wm-arrow-on" viewBox="0 0 10 10" refX="9" refY="5"
              markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--color-brand-dark)" />
            </marker>
          </defs>

          {/* tier guides */}
          {rows.map((_, ri) => {
            const y = PAD + ri * TIER_GAP + NODE_H / 2;
            return (
              <g key={ri}>
                <line x1="16" y1={y} x2={W - 16} y2={y} stroke="var(--color-line)" strokeDasharray="3 6" />
                <text x="16" y={y - NODE_H / 2 - 11} fontSize="11" fontWeight="600"
                  className="fill-[var(--color-muted)]" letterSpacing="0.06em">
                  {tierLabel(tiers[ri], ri).toUpperCase()}
                </text>
              </g>
            );
          })}

          {/* edges: prey -> predator */}
          <g fill="none">
            {edges.map((e) => {
              const from = pos.get(e.preySlug);
              const to = pos.get(e.predatorSlug);
              if (!from || !to) return null;
              const on = hover === e.predatorSlug || hover === e.preySlug;
              const fy = from.y - NODE_H / 2;
              const ty = to.y + NODE_H / 2;
              const mid = (fy + ty) / 2;
              return (
                <path
                  key={e.id}
                  d={`M ${from.x} ${fy} C ${from.x} ${mid}, ${to.x} ${mid}, ${to.x} ${ty}`}
                  stroke={on ? "var(--color-brand-dark)" : "#cbd4e1"}
                  strokeWidth={on ? 2.6 : 1.6}
                  markerEnd={on ? "url(#wm-arrow-on)" : "url(#wm-arrow)"}
                  opacity={hover && !on ? 0.3 : 1}
                />
              );
            })}
          </g>

          {/* nodes */}
          {animals.map((a) => {
            const p = pos.get(a.slug);
            if (!p) return null;
            const lit = !hover || touches(a.slug);
            const accent = a.accentColor ?? "#00c2a8";
            const dot = TYPE_COLOR[a.primaryType] ?? "#5c6070";
            return (
              <Link key={a.slug} href={`/food-web/${a.slug}`} aria-label={`Explore ${a.commonName}`}>
                <g
                  onMouseEnter={() => setHover(a.slug)}
                  onMouseLeave={() => setHover(null)}
                  opacity={lit ? 1 : 0.4}
                  style={{ cursor: "pointer" }}
                >
                  <rect
                    x={p.x - NODE_W / 2} y={p.y - NODE_H / 2} width={NODE_W} height={NODE_H} rx="12"
                    fill={hover === a.slug ? `${accent}1f` : "var(--color-surface)"}
                    stroke={hover === a.slug ? accent : "var(--color-line)"}
                    strokeWidth={hover === a.slug ? 1.8 : 1}
                  />
                  <circle cx={p.x - NODE_W / 2 + 14} cy={p.y} r="4" fill={dot} />
                  <text x={p.x - NODE_W / 2 + 26} y={p.y - 3} fontSize="14" fontWeight="600"
                    className="fill-[var(--color-ink)]">
                    {a.commonName.length > 22 ? `${a.commonName.slice(0, 21)}…` : a.commonName}
                  </text>
                  <text x={p.x - NODE_W / 2 + 26} y={p.y + 13} fontSize="10.5" fontStyle="italic"
                    className="fill-[var(--color-muted)]">
                    {a.scientificName.length > 26 ? `${a.scientificName.slice(0, 25)}…` : a.scientificName}
                  </text>
                </g>
              </Link>
            );
          })}
        </svg>
      </div>

      <p className="border-t border-line px-4 py-2.5 text-xs text-muted">
        {animals.length} animals in the dex, {edges.length} recorded links between them. Arrows
        point at whichever animal does the eating. Hover a card to trace its links; open one to
        see its full web.
      </p>
    </div>
  );
}
