"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function CuratorSpeciesFilters({ q, status }: { q: string; status: string }) {
  const router = useRouter();
  const [value, setValue] = useState(q);
  const [lastQ, setLastQ] = useState(q);
  const [pending, start] = useTransition();

  // re-sync when navigation changes the query (back/forward, Clear)
  if (q !== lastQ) {
    setLastQ(q);
    setValue(q);
  }

  function push(next: { q?: string; status?: string }) {
    const params = new URLSearchParams();
    const nq = next.q ?? value;
    const ns = next.status ?? status;
    if (nq) params.set("q", nq);
    if (ns && ns !== "all") params.set("status", ns);
    start(() => router.push(`/dashboard/admin/species?${params.toString()}`));
  }

  return (
    <form
      className="card flex flex-wrap items-end gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        push({});
      }}
      role="search"
    >
      <div className="min-w-[14rem] flex-1">
        <label htmlFor="curator-q" className="label mb-1.5 block">
          Search the catalogue
        </label>
        <input
          id="curator-q"
          className="field"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Common name, scientific name or slug"
        />
      </div>
      <div>
        <label htmlFor="curator-status" className="label mb-1.5 block">
          Status
        </label>
        <select
          id="curator-status"
          className="field"
          value={status}
          onChange={(e) => push({ status: e.target.value })}
        >
          <option value="all">All</option>
          <option value="published">Published</option>
          <option value="draft">Drafts</option>
        </select>
      </div>
      <button className="btn btn-ghost btn-sm" disabled={pending}>
        {pending ? "Searching…" : "Search"}
      </button>
      {(q || status !== "all") && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            setValue("");
            start(() => router.push("/dashboard/admin/species"));
          }}
        >
          Clear
        </button>
      )}
    </form>
  );
}
