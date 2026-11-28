import Link from "next/link";
import { catalogueWeb, webCoverage } from "@/lib/services/foodweb";
import { WebMap } from "@/components/web-map";
import { TypeBadge } from "@/components/dex-bits";

export const metadata = {
  title: "Food web",
  description:
    "Who eats whom across the catalogue: predators, prey and plant food, drawn from published field studies.",
};

export default async function FoodWebHub() {
  const [{ animals, edges }, coverage] = await Promise.all([catalogueWeb(), webCoverage()]);

  const withData = coverage.filter((c) => c.eats > 0 || c.eatenBy > 0);
  const withoutData = coverage.filter((c) => c.eats === 0 && c.eatenBy === 0);
  const totalLinks = coverage.reduce((n, c) => n + c.eats + c.eatenBy, 0);

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <header className="max-w-3xl">
        <p className="label">Who eats whom</p>
        <h1 className="mt-2 text-xl font-bold leading-[1.25] text-ink">Food web</h1>
        <p className="mt-3 text-md leading-[1.6] text-body">
          Every animal sits somewhere in a chain. Pick one to see what hunts it and what it
          eats, then follow a link to the next animal and keep going.
        </p>
      </header>

      <dl className="mt-8 grid max-w-2xl grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
        {[
          ["Animals covered", withData.length],
          ["Recorded links", totalLinks],
          ["Links inside the dex", edges.length],
          ["Still to pull", withoutData.length],
        ].map(([k, v]) => (
          <div key={k as string} className="border-t border-line pt-2.5">
            <dd className="text-xl font-bold tabular-nums text-ink">{v as number}</dd>
            <dt className="label mt-0.5">{k as string}</dt>
          </div>
        ))}
      </dl>

      <section className="mt-10">
        <h2 className="text-lg font-semibold leading-[1.3] text-ink">Inside the dex</h2>
        <p className="mt-1.5 max-w-2xl text-base leading-[1.6] text-body">
          These animals are recorded eating each other. Everything else each one eats lives on
          its own page — most prey and plants are not in the catalogue yet.
        </p>
        <div className="mt-5">
          <WebMap animals={animals} edges={edges} />
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-lg font-semibold leading-[1.3] text-ink">Every animal</h2>
        <p className="mt-1.5 text-base text-body">Open one to walk its web.</p>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {coverage.map((c) => {
            const has = c.eats > 0 || c.eatenBy > 0;
            return (
              <li key={c.slug}>
                <Link
                  href={`/food-web/${c.slug}`}
                  className={`card card-interactive flex h-full items-center gap-3 p-3.5 ${
                    has ? "" : "opacity-70"
                  }`}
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
                      {has ? (
                        <span className="text-xs text-muted">
                          {c.eatenBy} predators · {c.eats} foods
                        </span>
                      ) : (
                        <span className="text-xs text-muted">no links yet</span>
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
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
        database, which collects them from published field studies. An animal with no links is
        not an animal with no predators — it means nobody has published a record GloBI has
        indexed under that name.
      </p>
    </div>
  );
}
