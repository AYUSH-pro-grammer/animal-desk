import Link from "next/link";
import { Suspense } from "react";
import { regions, searchSpecies } from "@/lib/services/species";
import { speciesQuerySchema } from "@/lib/validation";
import { DexCard } from "@/components/dex-card";
import { DexFilters } from "@/components/dex-filters";
import { ElsewhereResults } from "@/components/elsewhere-results";
import { Pagination } from "@/components/pagination";

export const metadata = { title: "Dex" };

export default async function DexPage({ searchParams }: PageProps<"/dex">) {
  const sp = await searchParams;
  const cleaned = Object.fromEntries(
    Object.entries(sp)
      .map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])
      .filter(([, v]) => v !== undefined && v !== "" && v !== "all"),
  );
  const parsed = speciesQuerySchema.safeParse(cleaned);
  const query = parsed.success ? parsed.data : speciesQuerySchema.parse({});

  const [result, { habitats, ecosystems }] = await Promise.all([searchSpecies(query), regions()]);

  // carry the active search into each entry so its "Back to results" returns here
  const carried = new URLSearchParams(cleaned as Record<string, string>).toString();
  const entryHref = (slug: string) => (carried ? `/dex/${slug}?${carried}` : `/dex/${slug}`);

  function pageHref(p: number) {
    const next = new URLSearchParams(cleaned as Record<string, string>);
    next.set("page", String(p));
    return `/dex?${next.toString()}`;
  }

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10">
      <header className="mb-6">
        <p className="label">The catalogue</p>
        <h1 className="mt-2 text-xl font-bold leading-[1.25] text-ink">Species dex</h1>
        <p className="mt-2 max-w-2xl text-body">
          Every entry carries taxonomy, a habitat, an IUCN status and a stat block. Entries
          marked <span className="text-brand">3D</span> have an approved model you can rotate.
        </p>
      </header>

      <Suspense fallback={<div className="card p-4 h-28" />}>
        <DexFilters habitats={habitats} ecosystems={ecosystems} total={result.total} />
      </Suspense>

      {result.items.length === 0 ? (
        <div className="card mt-6 p-12 text-center">
          <p className="text-lg font-semibold text-ink">No entry matches that.</p>
          <p className="mt-2 text-sm text-muted">Try a broader search, or clear the filters.</p>
          <Link href="/dex" className="btn btn-ghost mt-5">Reset the dex</Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
          {result.items.map((s, i) => (
            <DexCard key={s.id} s={s} index={i} href={entryHref(s.slug)} />
          ))}
        </div>
      )}

      {query.q && (
        <Suspense
          fallback={
            <p className="mt-10 border-t border-line pt-7 text-base text-muted">
              Checking the wider species database…
            </p>
          }
        >
          <ElsewhereResults q={query.q} localCount={result.total} />
        </Suspense>
      )}

      <Pagination page={result.page} pages={result.pages} href={pageHref} label="Dex pages" />
    </div>
  );
}
