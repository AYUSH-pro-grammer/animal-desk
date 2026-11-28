import { CONSERVATION, TYPE_COLOR, type ConservationCode } from "@/lib/constants";
import { db } from "@/lib/db";
import { cachedSearch, searchTaxa, TaxaUnavailable, tryPublicLookupSlot } from "@/lib/services/taxa";

/**
 * When the dex itself has little or nothing for a search, this says what else
 * exists rather than leaving a dead end.
 *
 * A server component behind Suspense: the results above render and stream
 * first, so an external lookup never holds up the page, and the browser makes
 * no extra request at all.
 */
export async function ElsewhereResults({ q, localCount }: { q: string; localCount: number }) {
  const term = q.trim();
  if (term.length < 2) return null;

  // a cached answer is free; a miss has to pass the process-wide throttle
  let page = cachedSearch(term, 8);
  if (!page) {
    if (!tryPublicLookupSlot()) return null;
    try {
      page = await searchTaxa(term, { perPage: 8 });
    } catch (e) {
      if (e instanceof TaxaUnavailable) return null;
      throw e;
    }
  }

  if (!page.results.length) return null;

  // never offer something the dex already has — that belongs in the results above
  const known = await db.species.findMany({
    where: {
      scientificName: { in: page.results.map((r) => r.scientificName) },
      published: true,
    },
    select: { scientificName: true },
  });
  const seen = new Set(known.map((k) => k.scientificName.toLowerCase()));
  const results = page.results
    .filter((r) => !seen.has(r.scientificName.toLowerCase()))
    .slice(0, 6);

  if (!results.length) return null;

  return (
    <section className="mt-10 border-t border-line pt-7">
      <h2 className="text-lg font-semibold leading-[1.3] text-ink">Not in the dex yet</h2>
      <p className="mt-1.5 max-w-2xl text-base leading-[1.6] text-body">
        {localCount === 0
          ? `Nothing in the catalogue matches “${term}”, but iNaturalist knows these.`
          : `These also match “${term}”, but no curator has written them up yet.`}{" "}
        They have no profile, photo credit or food web here until someone does.
      </p>

      <ul className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
        {results.map((r) => {
          const cons = r.conservation ? CONSERVATION[r.conservation as ConservationCode] : null;
          const dot = r.primaryType ? (TYPE_COLOR[r.primaryType] ?? "#9ea5b4") : "#9ea5b4";
          return (
            <li key={r.scientificName} className="card overflow-hidden">
              <div className="preview aspect-square">
                {r.thumbUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={r.thumbUrl}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover opacity-90"
                  />
                ) : (
                  <span className="text-xs text-muted">No photo</span>
                )}
              </div>
              <div className="px-3 py-2.5">
                <p className="truncate text-sm font-semibold text-ink">
                  {r.commonName ?? r.scientificName}
                </p>
                <p className="mt-0.5 truncate text-xs italic text-muted">{r.scientificName}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {r.isGroup && <span className="badge badge--premium">{r.rank}</span>}
                  {r.primaryType && (
                    <span className="badge" style={{ backgroundColor: `${dot}1f`, color: dot }}>
                      {r.primaryType}
                    </span>
                  )}
                  {cons && (
                    <span
                      className="badge"
                      style={{ backgroundColor: `${cons.color}1f`, color: cons.color }}
                    >
                      {r.conservation}
                    </span>
                  )}
                </div>
                {r.wikipediaUrl && (
                  <a
                    href={r.wikipediaUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mt-2 inline-block text-xs font-semibold text-brand-dark hover:underline"
                  >
                    Read on Wikipedia ↗
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <p className="mt-4 text-sm text-muted">
        Names and photos from{" "}
        <a
          href="https://www.inaturalist.org"
          target="_blank"
          rel="noreferrer noopener"
          className="font-semibold text-brand-dark hover:underline"
        >
          iNaturalist
        </a>
        . Nothing here is stored by the zoo.
      </p>
    </section>
  );
}
