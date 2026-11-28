import { db } from "@/lib/db";
import { fetchTrophic, type TrophicDirection } from "./globi";
import { PUBLISHED_ONLY } from "./species";

export type WebNode = {
  id: string;
  taxonName: string;
  commonName: string | null;
  group: string | null;
  sourceCount: number;
  /** set when the counterpart is in the catalogue and published */
  slug: string | null;
  accentColor: string | null;
};

export type FoodWeb = {
  eats: WebNode[];
  eatenBy: WebNode[];
  totalEats: number;
  totalEatenBy: number;
  fetchedAt: Date | null;
};

/**
 * Resolves stored links into graph nodes. A counterpart that is also in the
 * catalogue becomes a link the reader can follow; everything else is shown
 * as a plain taxon so the web still tells the truth about what is out there.
 */
export async function getFoodWeb(speciesId: string, perSide = 8): Promise<FoodWeb> {
  const links = await db.trophicLink.findMany({
    where: { speciesId },
    orderBy: [{ sourceCount: "desc" }, { taxonName: "asc" }],
    include: {
      relatedSpecies: { select: { slug: true, commonName: true, accentColor: true, published: true } },
    },
  });

  const toNode = (l: (typeof links)[number]): WebNode => ({
    id: l.id,
    taxonName: l.taxonName,
    commonName: l.relatedSpecies?.commonName ?? l.taxonCommonName,
    group: l.taxonGroup,
    sourceCount: l.sourceCount,
    slug: l.relatedSpecies?.published ? l.relatedSpecies.slug : null,
    accentColor: l.relatedSpecies?.accentColor ?? null,
  });

  // a catalogue animal is always worth showing, so it sorts above a bare taxon
  const rank = (n: WebNode) => (n.slug ? 1000 : 0) + n.sourceCount;

  /**
   * GloBI often records both "Papio" and "Papio ursinus". Showing both reads
   * as two different foods, so a bare genus is dropped when a species from
   * that genus is already on the same side.
   */
  const dropRedundantGenus = (nodes: WebNode[]) => {
    const genera = new Set(
      nodes
        .filter((n) => n.taxonName.includes(" "))
        .map((n) => n.taxonName.split(" ")[0]),
    );
    return nodes.filter((n) => n.taxonName.includes(" ") || !genera.has(n.taxonName));
  };

  const eats = dropRedundantGenus(
    links.filter((l) => l.direction === "EATS").map(toNode),
  ).sort((a, b) => rank(b) - rank(a));
  const eatenBy = dropRedundantGenus(
    links.filter((l) => l.direction === "EATEN_BY").map(toNode),
  ).sort((a, b) => rank(b) - rank(a));

  return {
    eats: eats.slice(0, perSide),
    eatenBy: eatenBy.slice(0, perSide),
    totalEats: eats.length,
    totalEatenBy: eatenBy.length,
    fetchedAt: links.length ? links.reduce((a, l) => (l.createdAt > a ? l.createdAt : a), links[0].createdAt) : null,
  };
}

/**
 * Pulls both directions from GloBI and replaces this animal's stored links.
 * Counterparts already in the catalogue are wired up by scientific name.
 */
export async function refreshFoodWeb(speciesId: string) {
  const species = await db.species.findUnique({
    where: { id: speciesId },
    select: { id: true, scientificName: true },
  });
  if (!species) throw new Error("Species not found.");

  const [prey, predators] = await Promise.all([
    fetchTrophic(species.scientificName, "EATS"),
    fetchTrophic(species.scientificName, "EATEN_BY"),
  ]);

  // one lookup table instead of a query per counterpart
  const catalogue = await db.species.findMany({
    select: { id: true, scientificName: true, commonName: true },
  });
  const byName = new Map(catalogue.map((s) => [s.scientificName.toLowerCase(), s]));
  const byGenusSpecies = new Map(
    catalogue.map((s) => [s.scientificName.split(/\s+/).slice(0, 2).join(" ").toLowerCase(), s]),
  );

  const resolve = (name: string) => {
    const key = name.toLowerCase();
    return byName.get(key) ?? byGenusSpecies.get(key) ?? null;
  };

  const rows = [
    ...prey.map((c) => ({ ...c, direction: "EATS" as TrophicDirection })),
    ...predators.map((c) => ({ ...c, direction: "EATEN_BY" as TrophicDirection })),
  ];

  await db.$transaction(async (tx) => {
    await tx.trophicLink.deleteMany({ where: { speciesId } });
    for (const row of rows) {
      if (row.taxonName.toLowerCase() === species.scientificName.toLowerCase()) continue;
      const match = resolve(row.taxonName);
      await tx.trophicLink.create({
        data: {
          speciesId,
          direction: row.direction,
          taxonName: row.taxonName,
          taxonCommonName: match?.commonName ?? null,
          taxonGroup: row.taxonGroup,
          relatedSpeciesId: match?.id ?? null,
          sourceCount: row.sourceCount,
          provider: "globi",
        },
      });
    }
  });

  return { eats: prey.length, eatenBy: predators.length };
}

/** Links pointing at this animal from elsewhere in the catalogue. */
export async function incomingCatalogueLinks(speciesId: string) {
  return db.trophicLink.findMany({
    where: { relatedSpeciesId: speciesId, species: PUBLISHED_ONLY },
    include: { species: { select: { slug: true, commonName: true, accentColor: true } } },
  });
}


/* ------------------------------------------------------------------
   Catalogue-wide view: the links that join two animals in the dex.
   ------------------------------------------------------------------ */

export type WebEdge = {
  id: string;
  predatorSlug: string;
  preySlug: string;
  sourceCount: number;
};

export type WebAnimal = {
  slug: string;
  commonName: string;
  scientificName: string;
  accentColor: string | null;
  primaryType: string;
  dexNumber: number;
  /** hero photograph, shown when a node is hovered on the graph */
  photoUrl: string | null;
  /** 0 = nothing in the dex eats it, higher = closer to the top */
  tier: number;
  eatsCount: number;
  eatenByCount: number;
};

export type CatalogueWeb = {
  animals: WebAnimal[];
  edges: WebEdge[];
};

/**
 * Every pair is stored twice — once as the predator's EATS and once as the
 * prey's EATEN_BY — so the same relationship must only be drawn once.
 */
export async function catalogueWeb(): Promise<CatalogueWeb> {
  const links = await db.trophicLink.findMany({
    where: { NOT: { relatedSpeciesId: null }, species: PUBLISHED_ONLY },
    include: {
      species: {
        select: {
          slug: true, commonName: true, scientificName: true, accentColor: true,
          primaryType: true, dexNumber: true, heroImageUrl: true,
          heroMedia: { select: { url: true } },
        },
      },
      relatedSpecies: {
        select: {
          slug: true, commonName: true, scientificName: true, accentColor: true,
          primaryType: true, dexNumber: true, published: true, heroImageUrl: true,
          heroMedia: { select: { url: true } },
        },
      },
    },
  });

  const edges = new Map<string, WebEdge>();
  const nodes = new Map<string, Omit<WebAnimal, "tier" | "eatsCount" | "eatenByCount">>();

  for (const l of links) {
    const other = l.relatedSpecies;
    if (!other?.published) continue;

    const predator = l.direction === "EATS" ? l.species : other;
    const prey = l.direction === "EATS" ? other : l.species;
    if (predator.slug === prey.slug) continue;

    const key = `${predator.slug}->${prey.slug}`;
    const existing = edges.get(key);
    if (existing) {
      existing.sourceCount = Math.max(existing.sourceCount, l.sourceCount);
    } else {
      edges.set(key, {
        id: key,
        predatorSlug: predator.slug,
        preySlug: prey.slug,
        sourceCount: l.sourceCount,
      });
    }

    for (const n of [predator, prey]) {
      nodes.set(n.slug, {
        slug: n.slug,
        commonName: n.commonName,
        scientificName: n.scientificName,
        accentColor: n.accentColor,
        primaryType: n.primaryType,
        dexNumber: n.dexNumber,
        photoUrl: n.heroMedia?.url ?? n.heroImageUrl ?? null,
      });
    }
  }

  const edgeList = [...edges.values()];

  /**
   * Tier by longest path from the bottom, so a predator always sits above
   * everything it eats even in a three-step chain.
   */
  const preyOf = new Map<string, string[]>();
  for (const e of edgeList) {
    preyOf.set(e.predatorSlug, [...(preyOf.get(e.predatorSlug) ?? []), e.preySlug]);
  }
  const depth = new Map<string, number>();
  const resolveTier = (slug: string, seen = new Set<string>()): number => {
    if (depth.has(slug)) return depth.get(slug)!;
    if (seen.has(slug)) return 0; // a cycle: stop rather than loop
    seen.add(slug);
    const below = preyOf.get(slug) ?? [];
    const t = below.length ? Math.max(...below.map((p) => resolveTier(p, seen))) + 1 : 0;
    depth.set(slug, t);
    return t;
  };

  const animals: WebAnimal[] = [...nodes.values()].map((n) => ({
    ...n,
    tier: resolveTier(n.slug),
    eatsCount: edgeList.filter((e) => e.predatorSlug === n.slug).length,
    eatenByCount: edgeList.filter((e) => e.preySlug === n.slug).length,
  }));

  animals.sort((a, b) => b.tier - a.tier || a.commonName.localeCompare(b.commonName));
  return { animals, edges: edgeList };
}

/** Every published animal with how much food-web data it carries. */
export async function webCoverage() {
  const rows = await db.species.findMany({
    where: PUBLISHED_ONLY,
    orderBy: { dexNumber: "asc" },
    select: {
      slug: true, commonName: true, scientificName: true, dexNumber: true,
      primaryType: true, accentColor: true, heroImageUrl: true,
      heroMedia: { select: { url: true } },
      trophicLinks: { select: { direction: true } },
    },
  });
  return rows.map((r) => ({
    slug: r.slug,
    commonName: r.commonName,
    scientificName: r.scientificName,
    dexNumber: r.dexNumber,
    primaryType: r.primaryType,
    accentColor: r.accentColor,
    photoUrl: r.heroMedia?.url ?? r.heroImageUrl,
    eats: r.trophicLinks.filter((l) => l.direction === "EATS").length,
    eatenBy: r.trophicLinks.filter((l) => l.direction === "EATEN_BY").length,
  }));
}
