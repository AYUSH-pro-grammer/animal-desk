import { db } from "@/lib/db";
import { fetchTrophic, GlobiUnavailable } from "@/lib/services/globi";
import { GlobalThrottle, TtlCache } from "@/lib/cache";

/**
 * One step of the food chain, for any taxon — not just the ones in the dex.
 *
 * This is what makes the chain expandable: open a zebra and we can ask what
 * eats a zebra, even though GloBI knows thousands of taxa we hold no entry
 * for. Answers are cached for an hour and the process caps its own call rate,
 * because GloBI is run by volunteers.
 *
 * Ordering is what makes it readable. GloBI records grass as food for 128
 * different taxa, most of them thrips and leafhoppers nobody can picture.
 * Anything with a catalogue entry is promoted to the top, so the chain a
 * reader can actually click through comes first; the rest follow, clearly
 * separated, because they are still true.
 */
export type ChainStep = {
  taxonName: string;
  commonName: string | null;
  group: string | null;
  sourceCount: number;
  slug: string | null;
  /** the species accent colour, so a card in the chain matches its dex entry */
  accentColor: string | null;
  /** true when this taxon has a published dex entry, i.e. an openable profile */
  inDex: boolean;
};

export type ChainPayload = { eats: ChainStep[]; eatenBy: ChainStep[]; error?: string };

const cache = new TtlCache<ChainPayload>(60 * 60_000, 600);
const throttle = new GlobalThrottle(40, 60_000);

/** How wide a column gets. Enough to show a real choice, not a phone book. */
const IN_DEX_SHOWN = 8;
const OTHERS_SHOWN = 6;

/** Pull generously from GloBI, because the catalogue matches are rarely on top. */
const FETCH_LIMIT = 150;

export async function chainStep(taxon: string): Promise<ChainPayload> {
  const term = taxon.trim();
  if (term.length < 3) return { eats: [], eatenBy: [], error: "Name too short." };

  const key = term.toLowerCase();
  const hit = cache.get(key);
  if (hit) return hit;

  if (!throttle.tryAcquire()) {
    return {
      eats: [],
      eatenBy: [],
      error: "Too many lookups right now. Try again in a moment.",
    };
  }

  try {
    const [prey, predators] = await Promise.all([
      fetchTrophic(term, "EATS", FETCH_LIMIT),
      fetchTrophic(term, "EATEN_BY", FETCH_LIMIT),
    ]);

    const names = [...prey, ...predators].map((c) => c.taxonName);
    const known = names.length
      ? await db.species.findMany({
          where: { scientificName: { in: names }, published: true },
          select: {
            scientificName: true,
            slug: true,
            commonName: true,
            dexNumber: true,
            accentColor: true,
          },
        })
      : [];
    const bySci = new Map(known.map((k) => [k.scientificName.toLowerCase(), k]));

    const payload: ChainPayload = {
      eats: order(prey, term, bySci),
      eatenBy: order(predators, term, bySci),
    };
    cache.set(key, payload);
    return payload;
  } catch (e) {
    return {
      eats: [],
      eatenBy: [],
      error:
        e instanceof GlobiUnavailable
          ? e.message
          : "Could not reach the interaction database.",
    };
  }
}

type Known = {
  scientificName: string;
  slug: string;
  commonName: string;
  dexNumber: number;
  accentColor: string | null;
};

function order(
  list: { taxonName: string; taxonGroup: string | null; sourceCount: number }[],
  parent: string,
  bySci: Map<string, Known>,
): ChainStep[] {
  const self = parent.toLowerCase();

  // dexNumber rides alongside the step purely for sorting, so it never has to
  // be stripped back out of the payload
  const steps: { step: ChainStep; dexNumber: number }[] = [];
  for (const c of list) {
    // GloBI holds a few records of a species eating itself, usually a mis-keyed
    // row. Cannibalism is real, but it is not a step along a chain.
    if (c.taxonName.toLowerCase() === self) continue;
    const match = bySci.get(c.taxonName.toLowerCase());
    steps.push({
      step: {
        taxonName: c.taxonName,
        commonName: match?.commonName ?? null,
        group: c.taxonGroup,
        sourceCount: c.sourceCount,
        slug: match?.slug ?? null,
        accentColor: match?.accentColor ?? null,
        inDex: Boolean(match),
      },
      // the hand-curated animals hold the low dex numbers, so this quietly
      // floats a zebra above a bulk-imported orbweaver when evidence ties
      dexNumber: match?.dexNumber ?? Number.MAX_SAFE_INTEGER,
    });
  }

  const byEvidence = (a: (typeof steps)[number], b: (typeof steps)[number]) =>
    b.step.sourceCount - a.step.sourceCount ||
    a.dexNumber - b.dexNumber ||
    a.step.taxonName.localeCompare(b.step.taxonName);

  const inDex = steps.filter((s) => s.step.inDex).sort(byEvidence).slice(0, IN_DEX_SHOWN);
  const others = steps.filter((s) => !s.step.inDex).sort(byEvidence).slice(0, OTHERS_SHOWN);

  return [...inDex, ...others].map((s) => s.step);
}
