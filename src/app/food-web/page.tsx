import Link from "next/link";
import { catalogueWeb, webCoverage } from "@/lib/services/foodweb";
import { WebCanvas } from "@/components/web-canvas";
import { WebLeaderboard } from "@/components/web-leaderboard";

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

  const leaderboard = withData.map((c) => ({
    slug: c.slug,
    commonName: c.commonName,
    scientificName: c.scientificName,
    primaryType: c.primaryType,
    accentColor: c.accentColor,
    photoUrl: c.photoUrl,
    eats: c.eats,
    eatenBy: c.eatenBy,
  }));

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
        <h2 className="text-lg font-semibold leading-[1.3] text-ink">Best connected</h2>
        <p className="mt-1.5 max-w-2xl text-base leading-[1.6] text-body">
          The animals sitting in the middle of the most recorded relationships. Open one to
          see its predators and prey, or search for any of the {withData.length} animals that
          have a web.
        </p>
        <div className="mt-5">
          <WebLeaderboard rows={leaderboard} />
        </div>
        {pending.length > 0 && (
          <p className="mt-4 max-w-2xl text-sm leading-[1.6] text-muted">
            {plural(pending.length, "animal")} still {pending.length === 1 ? "has" : "have"} no
            links pulled from GloBI. A curator does that per animal from the editor, or for the
            whole catalogue with{" "}
            <code className="rounded bg-subtle px-1 py-0.5 text-xs">npm run foodweb:pull</code>.
          </p>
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
