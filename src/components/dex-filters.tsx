"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { CONSERVATION, DIETS, SPECIES_TYPES } from "@/lib/constants";

export function DexFilters({
  habitats,
  ecosystems,
  total,
}: {
  habitats: { slug: string; name: string }[];
  ecosystems: { slug: string; name: string }[];
  total: number;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");

  // debounce the free-text search, commit the rest immediately
  useEffect(() => {
    const id = setTimeout(() => {
      const current = params.get("q") ?? "";
      if (q === current) return;
      push({ q, page: "1" });
    }, 280);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  function push(patch: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (!v || v === "all") next.delete(k);
      else next.set(k, v);
    }
    start(() => router.push(`/dex?${next.toString()}`, { scroll: false }));
  }

  const active = ["type", "diet", "conservation", "habitat", "ecosystem"].filter((k) => params.get(k));

  return (
    <div className="card p-4">
      <div className="flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <svg
            width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          >
            <circle cx="6.5" cy="6.5" r="4.5" stroke="currentColor" strokeWidth="1.4" />
            <path d="m10 10 3.5 3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name, species, or family…"
            aria-label="Search the dex"
            className="field !pl-9"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:w-auto xl:grid-cols-5">
          <Select label="Type" name="type" value={params.get("type") ?? "all"} onChange={(v) => push({ type: v, page: "1" })}
            options={SPECIES_TYPES.map((t) => [t, t])} />
          <Select label="Diet" name="diet" value={params.get("diet") ?? "all"} onChange={(v) => push({ diet: v, page: "1" })}
            options={DIETS.map((t) => [t, t])} />
          <Select label="Status" name="conservation" value={params.get("conservation") ?? "all"} onChange={(v) => push({ conservation: v, page: "1" })}
            options={Object.entries(CONSERVATION).map(([k, v]) => [k, `${k} — ${v.label}`])} />
          <Select label="Habitat" name="habitat" value={params.get("habitat") ?? "all"} onChange={(v) => push({ habitat: v, page: "1" })}
            options={habitats.map((h) => [h.slug, h.name])} />
          <Select label="Ecosystem" name="ecosystem" value={params.get("ecosystem") ?? "all"} onChange={(v) => push({ ecosystem: v, page: "1" })}
            options={ecosystems.map((e) => [e.slug, e.name])} />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="label" role="status" aria-live="polite">
          {pending ? "Searching…" : `${total} ${total === 1 ? "entry" : "entries"}`}
          {active.length > 0 && !pending && ` · ${active.length} filter${active.length > 1 ? "s" : ""}`}
        </p>
        <div className="flex items-center gap-2">
          <label className="label" htmlFor="sort">Sort</label>
          <select
            id="sort"
            className="field !py-1 !text-sm !w-auto"
            value={params.get("sort") ?? "dex"}
            onChange={(e) => push({ sort: e.target.value, page: "1" })}
          >
            <option value="dex">Dex number</option>
            <option value="name">Name A–Z</option>
            <option value="rarity">Rarity</option>
            <option value="newest">Recently added</option>
          </select>
          {(active.length > 0 || q) && (
            <button
              className="btn btn-ghost !py-1 !text-sm"
              onClick={() => { setQ(""); start(() => router.push("/dex", { scroll: false })); }}
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Select({
  label, name, value, onChange, options,
}: {
  label: string; name: string; value: string;
  onChange: (v: string) => void; options: [string, string][];
}) {
  return (
    <div>
      <label htmlFor={name} className="sr-only">{label}</label>
      <select id={name} className="field !py-2 !text-sm" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="all">{label}: any</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </div>
  );
}
