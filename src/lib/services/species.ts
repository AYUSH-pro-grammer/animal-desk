import { db } from "@/lib/db";
import type { z } from "zod";
import type { speciesQuerySchema } from "@/lib/validation";
import type { Prisma } from "@prisma/client";
import { HERO_MEDIA_INCLUDE } from "@/lib/species-image";

export type SpeciesQuery = z.infer<typeof speciesQuerySchema>;

const ORDER: Record<SpeciesQuery["sort"], Prisma.SpeciesOrderByWithRelationInput[]> = {
  dex: [{ dexNumber: "asc" }],
  name: [{ commonName: "asc" }],
  rarity: [{ statRarity: "desc" }, { dexNumber: "asc" }],
  newest: [{ createdAt: "desc" }],
};

/**
 * The single visibility rule for public reads. Only a curator may see drafts,
 * and then only where the call opts in explicitly.
 */
export const PUBLISHED_ONLY: Prisma.SpeciesWhereInput = { published: true };

export function visibilityWhere(includeDrafts = false): Prisma.SpeciesWhereInput {
  return includeDrafts ? {} : PUBLISHED_ONLY;
}

export async function searchSpecies(q: SpeciesQuery, { includeDrafts = false } = {}) {
  const where: Prisma.SpeciesWhereInput = { ...visibilityWhere(includeDrafts) };
  if (q.q) {
    where.OR = [
      { commonName: { contains: q.q } },
      { scientificName: { contains: q.q } },
      { summary: { contains: q.q } },
      { family: { contains: q.q } },
    ];
  }
  if (q.type) where.primaryType = q.type;
  if (q.diet) where.diet = q.diet;
  if (q.conservation) where.conservation = q.conservation;
  if (q.habitat) where.habitat = { slug: q.habitat };
  if (q.ecosystem) where.ecosystem = { slug: q.ecosystem };

  const [total, items] = await Promise.all([
    db.species.count({ where }),
    db.species.findMany({
      where,
      orderBy: ORDER[q.sort],
      skip: (q.page - 1) * q.perPage,
      take: q.perPage,
      include: {
        habitat: { select: { name: true, slug: true } },
        heroMedia: HERO_MEDIA_INCLUDE,
        _count: { select: { models: { where: { status: "APPROVED" } } } },
      },
    }),
  ]);

  return {
    total,
    page: q.page,
    perPage: q.perPage,
    pages: Math.max(1, Math.ceil(total / q.perPage)),
    items,
  };
}

/**
 * `includeDrafts` must only be passed after an ADMIN check. Everything public —
 * the page, its metadata, the JSON API and saved cards — leaves it false.
 */
export async function getSpeciesBySlug(slug: string, { includeDrafts = false } = {}) {
  const species = await db.species.findUnique({
    where: { slug },
    include: {
      habitat: true,
      ecosystem: true,
      heroMedia: HERO_MEDIA_INCLUDE,
      media: { where: { status: "APPROVED" }, orderBy: { createdAt: "desc" } },
      models: {
        where: { status: "APPROVED" },
        orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
        include: { uploader: { select: { name: true, role: true } } },
      },
      _count: { select: { favorites: true } },
    },
  });
  if (!species) return null;
  if (!species.published && !includeDrafts) return null;
  return species;
}

export async function neighbours(dexNumber: number) {
  const [prev, next] = await Promise.all([
    db.species.findFirst({
      where: { dexNumber: { lt: dexNumber }, ...PUBLISHED_ONLY },
      orderBy: { dexNumber: "desc" },
      select: { slug: true, commonName: true, dexNumber: true },
    }),
    db.species.findFirst({
      where: { dexNumber: { gt: dexNumber }, ...PUBLISHED_ONLY },
      orderBy: { dexNumber: "asc" },
      select: { slug: true, commonName: true, dexNumber: true },
    }),
  ]);
  return { prev, next };
}

/** Habitats and ecosystems, counting published entries only. */
export async function regions() {
  const [habitats, ecosystems] = await Promise.all([
    db.habitat.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { species: { where: PUBLISHED_ONLY } } } },
    }),
    db.ecosystem.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { species: { where: PUBLISHED_ONLY } } } },
    }),
  ]);
  return { habitats, ecosystems };
}

export async function dexStats() {
  const [species, habitats, ecosystems, models, mentors, schools] = await Promise.all([
    db.species.count({ where: PUBLISHED_ONLY }),
    db.habitat.count(),
    db.ecosystem.count(),
    db.model3D.count({ where: { status: "APPROVED", species: PUBLISHED_ONLY } }),
    db.mentorProfile.count({ where: { visible: true } }),
    db.school.count({ where: { status: "APPROVED" } }),
  ]);
  return { species, habitats, ecosystems, models, mentors, schools };
}

/** The featured animal on the home page: a published entry, photo preferred. */
/**
 * The animal on the home page.
 *
 * Ordering by `updatedAt` put whichever record the last import touched in the
 * hero — which, after a photo backfill, was an oyster with no description.
 * A hero needs a written entry and a photograph, so it is chosen from the
 * hand-curated animals that have both, rotating by the day so the page is not
 * identical every morning but is stable while someone is demoing it.
 */
export async function featuredSpecies() {
  const include = { habitat: true, heroMedia: HERO_MEDIA_INCLUDE };

  const curated = await db.species.findMany({
    where: {
      ...PUBLISHED_ONLY,
      NOT: [{ heroMediaId: null }, { description: null }, { description: "" }],
    },
    orderBy: { dexNumber: "asc" },
    take: 24,
    include,
  });

  if (curated.length > 0) {
    const dayOfYear = Math.floor(
      (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86_400_000,
    );
    return curated[dayOfYear % curated.length];
  }

  // nothing written up yet: fall back to any photographed animal, then to any
  return (
    (await db.species.findFirst({
      where: { ...PUBLISHED_ONLY, NOT: { heroMediaId: null } },
      orderBy: { dexNumber: "asc" },
      include,
    })) ??
    (await db.species.findFirst({
      where: PUBLISHED_ONLY,
      orderBy: { statRarity: "desc" },
      include,
    }))
  );
}
