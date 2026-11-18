"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "./form-bits";
import { CONSERVATION, type ConservationCode } from "@/lib/constants";

type Result = {
  id: number;
  scientificName: string;
  commonName: string | null;
  rank: string;
  primaryType: string | null;
  conservation: string | null;
  thumbUrl: string | null;
  photoAttribution: string | null;
  observations: number;
  wikipediaUrl: string | null;
  summary: string | null;
  isGroup: boolean;
  taxonomy: {
    kingdom: string | null; phylum: string | null; class: string | null;
    order: string | null; family: string | null;
  } | null;
  inCatalogue: { slug: string; published: boolean } | null;
};

export function TaxonSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [results, setResults] = useState<Result[] | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [searching, setSearching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [importing, setImporting] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [providerError, setProviderError] = useState<string | null>(null);

  const sentinel = useRef<HTMLDivElement | null>(null);

  const fetchPage = useCallback(async (term: string, nextPage: number) => {
    const res = await fetch(
      `/api/admin/taxa/search?q=${encodeURIComponent(term)}&page=${nextPage}`,
    );
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? "The search failed.");
    return body as {
      results: Result[];
      hasMore: boolean;
      total: number;
      providerError?: string;
    };
  }, []);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    if (term.length < 2) return;
    setSearching(true);
    setError(null);
    setProviderError(null);
    setResults(null);
    try {
      const body = await fetchPage(term, 1);
      setSubmitted(term);
      setResults(body.results);
      setPage(1);
      setHasMore(body.hasMore);
      setTotal(body.total);
      if (body.providerError) setProviderError(body.providerError);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The search failed.");
      setResults([]);
    } finally {
      setSearching(false);
    }
  }

  const loadMore = useCallback(async () => {
    if (!submitted || loadingMore || !hasMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const next = page + 1;
      const body = await fetchPage(submitted, next);
      // the provider can repeat a row across pages; key on the taxon id
      setResults((prev) => {
        const seen = new Set((prev ?? []).map((r) => r.id));
        return [...(prev ?? []), ...body.results.filter((r) => !seen.has(r.id))];
      });
      setPage(next);
      setHasMore(body.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load more.");
      setHasMore(false);
    } finally {
      setLoadingMore(false);
    }
  }, [submitted, loadingMore, hasMore, page, fetchPage]);

  // pull the next page as the end of the list comes into view
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { rootMargin: "320px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  async function addDraft(r: Result) {
    setImporting(r.id);
    setError(null);
    const res = await fetch("/api/admin/taxa/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scientificName: r.scientificName,
        commonName: r.commonName,
        primaryType: r.primaryType,
        conservation: r.conservation ?? "DD",
        summary: r.summary ?? "",
        taxonomy: r.taxonomy,
        isGroup: r.isGroup,
      }),
    });
    const body = await res.json();
    setImporting(null);
    if (!res.ok) {
      setError(body.error ?? "Could not add that animal.");
      return;
    }
    router.push(`/dashboard/admin/species/${body.species.id}/edit?created=1`);
  }

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Find an animal</h2>
          <p className="mt-1.5 max-w-2xl text-base leading-[1.6] text-body">
            Every animal iNaturalist knows — around 777,000 species — is reachable here. Scroll
            and the next page loads. Nothing is stored until you add it, and adding one creates
            a draft you then edit and publish.
          </p>
        </div>
        <Link href="/dashboard/admin/species" className="btn btn-ghost btn-sm">
          Back to species
        </Link>
      </div>

      <form onSubmit={search} className="card mt-5 flex flex-wrap items-end gap-3 p-4" role="search">
        <div className="min-w-[16rem] flex-1">
          <label htmlFor="taxon-q" className="label mb-1.5 block">
            Animal name
          </label>
          <input
            id="taxon-q"
            className="field"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Axolotl, Vaquita, Panthera onca…"
          />
        </div>
        <button className="btn btn-primary" disabled={searching || q.trim().length < 2}>
          {searching ? "Searching…" : "Search"}
        </button>
      </form>

      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
      {providerError && (
        <div className="mt-4">
          <Alert kind="info">{providerError} Add the animal by hand instead.</Alert>
        </div>
      )}

      {results && results.length === 0 && !providerError && (
        <div className="card mt-5 p-8 text-center">
          <p className="text-md font-semibold text-ink">No animal matched that.</p>
          <p className="mt-1.5 text-base text-body">
            Try the scientific name, or{" "}
            <Link href="/dashboard/admin/species/new" className="font-semibold text-brand-dark hover:underline">
              add it by hand
            </Link>
            .
          </p>
        </div>
      )}

      {results && results.length > 0 && (
        <p className="mt-5 label" role="status" aria-live="polite">
          Showing {results.length} of {total.toLocaleString()} matches for &ldquo;{submitted}&rdquo;
        </p>
      )}

      {results && results.length > 0 && (
        <ul className="mt-3 space-y-3">
          {results.map((r) => {
            const cons = r.conservation
              ? CONSERVATION[r.conservation as ConservationCode]
              : null;
            return (
              <li key={r.id} className="card p-4">
                <div className="flex gap-4">
                  <div className="preview h-20 w-20 shrink-0 overflow-hidden rounded-md">
                    {r.thumbUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.thumbUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-xs text-muted">No photo</span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <h3 className="text-md font-semibold text-ink">
                        {r.commonName ?? r.scientificName}
                      </h3>
                      <span className="text-sm italic text-muted">{r.scientificName}</span>
                      {r.rank !== "species" && (
                        <span className={`badge ${r.isGroup ? "badge--premium" : "bg-subtle text-muted"}`}>
                          {r.rank}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                      {r.primaryType && <span>{r.primaryType}</span>}
                      {cons && (
                        <span className="badge" style={{ backgroundColor: `${cons.color}1f`, color: cons.color }}>
                          {r.conservation}
                        </span>
                      )}
                      {r.taxonomy?.family && <span>{r.taxonomy.family}</span>}
                      <span>{r.observations.toLocaleString()} observations</span>
                    </div>

                    {r.summary && (
                      <p className="mt-2 line-clamp-2 text-base leading-[1.55] text-body">{r.summary}</p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {r.isGroup ? (
                        <span className="text-sm text-muted">
                          A group, not one animal — search for a species inside it.
                        </span>
                      ) : r.inCatalogue ? (
                        <>
                          <span className="badge bg-success/12 text-success">Already in the dex</span>
                          <Link href={`/dex/${r.inCatalogue.slug}`} className="btn btn-ghost btn-sm">
                            Open entry
                          </Link>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={importing !== null}
                          onClick={() => addDraft(r)}
                        >
                          {importing === r.id ? "Adding…" : "Add as draft"}
                        </button>
                      )}
                      {r.wikipediaUrl && (
                        <a href={r.wikipediaUrl} target="_blank" rel="noreferrer noopener"
                          className="text-sm font-semibold text-brand-dark hover:underline">
                          Wikipedia ↗
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {results && results.length > 0 && (
        <div ref={sentinel} className="mt-5 flex flex-col items-center gap-3 pb-4">
          {loadingMore && (
            <p className="text-base text-muted" role="status" aria-live="polite">
              Loading more…
            </p>
          )}
          {hasMore && !loadingMore && (
            <button type="button" onClick={loadMore} className="btn btn-ghost btn-sm">
              Load more
            </button>
          )}
          {!hasMore && (
            <p className="text-sm text-muted">
              That is every match for &ldquo;{submitted}&rdquo;.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
