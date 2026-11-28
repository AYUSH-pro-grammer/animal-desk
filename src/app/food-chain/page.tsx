import Link from "next/link";
import { chainStep } from "@/lib/services/chain";
import { ChainExplorer, type Producer } from "@/components/chain-explorer";

export const metadata = {
  title: "Food chain",
  description:
    "Start at a plant and follow the energy upwards: grass to zebra to lion, one recorded feeding link at a time.",
};

/**
 * Plants the chain can start from.
 *
 * Each one was checked against the catalogue before it earned a tab — a
 * producer whose grazers we hold no entries for gives a reader a column of
 * dead ends, which is worse than offering fewer choices. Grasses lead because
 * they feed the most animals in the dex by a wide margin.
 */
const PRODUCERS: Producer[] = [
  {
    taxon: "Poaceae",
    label: "Grasses",
    sub: "Poaceae",
    blurb:
      "Grasses carpet the savannah, the steppe and your lawn, and they feed more of the animals in this catalogue than any other plant. Follow one upwards and you arrive at a lion in two steps.",
  },
  {
    taxon: "Bacillariophyta",
    label: "Diatoms",
    sub: "Bacillariophyta",
    blurb:
      "Single-celled algae in glass shells, drifting in every ocean, lake and river. They are the base of nearly every water-borne chain on the planet — start here for fish, and for everything that eats fish.",
  },
  {
    taxon: "Fabaceae",
    label: "Legumes",
    sub: "Fabaceae",
    blurb:
      "Peas, beans, clover, acacia. Legumes fix their own nitrogen, which makes them unusually nourishing, and the browsers that seek them out range from a deer to an elephant.",
  },
];

export default async function FoodChainPage() {
  const start = PRODUCERS[0];
  const first = await chainStep(start.taxon);

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <header className="max-w-3xl">
        <p className="label">Follow the energy</p>
        <h1 className="mt-2 text-xl font-bold leading-[1.25] text-ink">Food chain</h1>
        <p className="mt-3 text-md leading-[1.6] text-body">
          Every chain begins with a plant, because a plant is the only thing here that makes
          its own food. Open a card to ask what eats it, and keep going until nothing does —
          that animal sits at the top of its chain.
        </p>
      </header>

      <div className="mt-8">
        <ChainExplorer
          producers={PRODUCERS}
          initialProducer={start}
          initialNodes={first.eatenBy}
          initialError={
            first.error ?? (first.eatenBy.length === 0 ? "Nothing recorded here yet." : null)
          }
        />
      </div>

      <section className="mt-12 max-w-3xl border-t border-line pt-8">
        <h2 className="text-lg font-semibold leading-[1.3] text-ink">
          Looking for one animal in particular?
        </h2>
        <p className="mt-1.5 text-base leading-[1.6] text-body">
          A chain runs in one direction. To see everything around a single animal at once —
          what it hunts as well as what hunts it — open its page in the food web.
        </p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <Link href="/food-web" className="btn btn-primary">
            Browse the food web
          </Link>
          <Link href="/dex" className="btn btn-ghost">
            All animals
          </Link>
        </div>
      </section>
    </div>
  );
}
