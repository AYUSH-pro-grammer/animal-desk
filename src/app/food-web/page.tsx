import Link from "next/link";
import { catalogueWeb, webCoverage } from "@/lib/services/foodweb";
import { WebCanvas } from "@/components/web-canvas";
import { TypeBadge } from "@/components/dex-bits";

export const metadata = {
  title: "Food web",
  description:
    "Every animal in the catalogue with its recorded predators and prey, and the links that join one to another.",
};

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

export default async function FoodWebHub() {
  const [{ animals, edges }, coverage] = await Promise.all([catalogueWeb(), webCoverage()]);

  // richest first: these are the animals worth opening, and burying them under
  // an alphabetical list of empty ones is what made this page useless
  const withData = coverage
    .filter((c) => c.eats > 0 || c.eatenBy > 0)
    .sort((a, b) => b.eats + b.eatenBy - (a.eats + a.eatenBy) || a.dexNumber - b.dexNumber);
  const pending = coverage.filter((c) => c.eats === 0 && c.eatenBy === 0);
  const totalLinks = coverage.reduce((n, c) => n + c.eats + c.eatenBy, 0);

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <header className="max-w-3xl">
        <p className="label">Who eats whom</p>
        <h1 className="mt-2 text-xl font-bold leading-[1.25] text-ink">Food web</h1>
        <p className="mt-3 text-md leading-[1.6] text-body">
          A chain follows one path. A web shows everything at once. Open any animal here and
          you get its full set of recorded predators and prey side by side — including the
          hundreds of species it eats that have no catalogue entry of their own.
        </p>
        <p className="mt-3 text-base leading-[1.6] text-muted">
          Want to follow a single path instead, from a plant upwards?{" "}
          <Link href="/food-chain" className="font-semibold text-brand-dark hover:underline">
            Start at the food chain
          </Link>
          .
        </p>
      </header>

      <dl className="mt-8 grid max-w-2xl grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
        {[
          ["Animals with a web", withData.length],
          ["Recorded links", totalLinks],
          ["Animals in the graph", animals.length],
          ["Links between them", edges.length],
        ].map(([k, v]) => (
          <div key={k as string} className="border-t border-line pt-2.5">
            <dd className="text-xl font-bold tabular-nums text-ink">{v as number}</dd>
            <dt className="label mt-0.5">{k as string}</dt>
          </div>
        ))}
      </dl>

      <section className="mt-10">
        <h2 className="text-lg font-semibold leading-[1.3] text-ink">The dex, connected</h2>
        <p className="mt-1.5 max-w-2xl text-base leading-[1.6] text-body">
          Most of what an animal eats is not in this catalogue — a lion eats dozens of species
          we hold no entry for. These are the links where{" "}
          <em className="not-italic font-semibold text-ink">both ends</em> are animals you can
          open. Drag to pan, scroll to zoom, hover for a photograph, and click through to any
          animal&rsquo;s own web.
        </p>
        <div className="mt-5">
          <WebCanvas animals={animals} edges={edges} />
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-lg font-semibold leading-[1.3] text-ink">Animals with a web</h2>
        <p className="mt-1.5 text-base text-body">
          Richest first. Open one to see its predators and prey, then follow a link to the
          next animal.
        </p>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {withData.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/food-web/${c.slug}`}
                className="card card-interactive flex h-full items-center gap-3 p-3.5"
              >
                <span
                  className="h-11 w-11 shrink-0 rounded-md"
                  style={{ background: `${c.accentColor ?? "#9ea5b4"}26` }}
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-base font-semibold text-ink">
                      {c.commonName}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-muted">
                      #{String(c.dexNumber).padStart(3, "0")}
                    </span>
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <TypeBadge type={c.primaryType} />
                    <span className="text-xs text-muted">
                      eats {c.eats} · eaten by {c.eatenBy}
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        {pending.length > 0 && (
          <details className="group mt-6">
            <summary className="cursor-pointer list-none text-sm font-semibold text-muted hover:text-ink">
              {plural(pending.length, "animal")} with nothing recorded yet
              <span className="ml-1 font-normal group-open:hidden">— show</span>
              <span className="ml-1 hidden font-normal group-open:inline">— hide</span>
            </summary>
            <p className="mt-2 max-w-3xl text-sm leading-[1.6] text-muted">
              Their links have not been pulled from GloBI yet, which a curator does per animal
              from the editor or for the whole catalogue with{" "}
              <code className="rounded bg-subtle px-1 py-0.5 text-xs">npm run foodweb:pull</code>
              . An animal with no links is not an animal with no predators.
            </p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {pending.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/dex/${c.slug}`}
                    className="inline-block rounded-md border border-line px-2 py-1 text-xs text-body hover:border-muted hover:text-ink"
                  >
                    {c.commonName}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <p className="mt-10 max-w-3xl text-sm leading-[1.6] text-muted">
        Interactions come from the{" "}
        <a
          href="https://www.globalbioticinteractions.org"
          target="_blank"
          rel="noreferrer noopener"
          className="font-semibold text-brand-dark hover:underline"
        >
          Global Biotic Interactions
        </a>{" "}
        database, which collects them from published field studies. Predation terms are used
        rather than the broader feeding ones, so a tick on a wolf never appears as the wolf&apos;s
        dinner.
      </p>
    </div>
  );
}
