"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { TypeBadge } from "./dex-bits";

/**
 * The best-connected animals in the catalogue, ten at a time.
 *
 * This replaced a grid of every animal with a food web — hundreds of cards,
 * alphabetical, which nobody scrolled. A ranked ten answers the question
 * people actually have ("who is in the middle of all this?") and the search
 * covers the rest.
 */

export type LeaderRow = {
  slug: string;
  commonName: string;
  scientificName: string;
  primaryType: string;
  accentColor: string | null;
  photoUrl: string | null;
  eats: number;
  eatenBy: number;
};

const SHOWN = 10;

export function WebLeaderboard({ rows }: { rows: LeaderRow[] }) {
  const [query, setQuery] = useState("");

  const { shown, searching, total } = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { shown: rows.slice(0, SHOWN), searching: false, total: rows.length };
    const hits = rows.filter(
      (r) =>
        r.commonName.toLowerCase().includes(q) ||
        r.scientificName.toLowerCase().includes(q),
    );
    return { shown: hits.slice(0, SHOWN), searching: true, total: hits.length };
  }, [query, rows]);

  return (
    <div className="max-w-2xl">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search all animals with a food web…"
        aria-label="Search animals with a food web"
        className="w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-muted focus:border-brand focus:outline-none"
      />

      <p className="mt-2 text-xs text-muted">
        {searching
          ? `${total} ${total === 1 ? "match" : "matches"}${total > SHOWN ? ` · showing the first ${SHOWN}` : ""}`
          : `Best connected of ${rows.length}`}
      </p>

      {shown.length === 0 ? (
        <p className="card mt-3 p-6 text-sm text-muted">
          No animal with a food web matches that.
        </p>
      ) : (
        <ol className="mt-3 space-y-1.5">
          {shown.map((r, i) => (
            <li key={r.slug}>
              <Link
                href={`/food-web/${r.slug}`}
                className="card card-interactive flex items-center gap-3 p-2.5"
              >
                <span className="w-5 shrink-0 text-right text-sm font-bold tabular-nums text-muted">
                  {searching ? "·" : i + 1}
                </span>

                <span
                  className="h-11 w-11 shrink-0 overflow-hidden rounded-full"
                  style={{ background: `${r.accentColor ?? "#9ea5b4"}1f` }}
                >
                  {r.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={r.photoUrl}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold text-ink">
                    {r.commonName}
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <TypeBadge type={r.primaryType} />
                    <span className="text-xs text-muted">
                      eats {r.eats} · eaten by {r.eatenBy}
                    </span>
                  </span>
                </span>

                <span className="shrink-0 text-right">
                  <span className="block text-base font-bold tabular-nums text-ink">
                    {r.eats + r.eatenBy}
                  </span>
                  <span className="label">links</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
