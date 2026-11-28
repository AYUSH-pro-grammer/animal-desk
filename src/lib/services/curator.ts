import { db } from "@/lib/db";
import { HttpError } from "@/lib/guard";
import { slugify, uniqueSlug } from "@/lib/slug";
import type { SpeciesFormValues } from "@/lib/validation";
import type { Prisma } from "@prisma/client";

/* ------------------------------------------------------------------
   Identity and region rules, shared by the single-entry editor and the
   CSV import so both behave the same way.
   ------------------------------------------------------------------ */

export type RegionIndex = {
  habitats: { id: string; name: string; slug: string }[];
  ecosystems: { id: string; name: string; slug: string }[];
};

export async function loadRegions(): Promise<RegionIndex> {
  const [habitats, ecosystems] = await Promise.all([
    db.habitat.findMany({ select: { id: true, name: true, slug: true }, orderBy: { name: "asc" } }),
    db.ecosystem.findMany({ select: { id: true, name: true, slug: true }, orderBy: { name: "asc" } }),
  ]);
  return { habitats, ecosystems };
}

/**
 * Resolves a habitat/ecosystem reference by slug or name. Returns `undefined`
 * when nothing was supplied and `null` when the reference is unknown — the
 * caller reports that as a field error instead of silently storing nothing.
 */
export function resolveRegion(
  list: { id: string; name: string; slug: string }[],
  ref: string | undefined,
): string | undefined | null {
  if (!ref) return undefined;
  const needle = ref.trim().toLowerCase();
  const bySlug = list.find((r) => r.slug.toLowerCase() === needle);
  if (bySlug) return bySlug.id;
  const byName = list.find((r) => r.name.toLowerCase() === needle);
  if (byName) return byName.id;
  const bySlugified = list.find((r) => r.slug === slugify(ref));
  if (bySlugified) return bySlugified.id;
  return null;
}

export type FieldErrors = Record<string, string>;

/** Turns validated form values into a Prisma payload, or reports field errors. */
export async function toSpeciesData(
  values: SpeciesFormValues,
  regions: RegionIndex,
  opts: { existingId?: string } = {},
): Promise<{ data: Prisma.SpeciesUncheckedUpdateInput; errors: FieldErrors }> {
  const errors: FieldErrors = {};

  const habitatId = resolveRegion(regions.habitats, values.habitat);
  if (habitatId === null) {
    errors.habitat = `No habitat called "${values.habitat}". Pick one that exists first.`;
  }
  const ecosystemId = resolveRegion(regions.ecosystems, values.ecosystem);
  if (ecosystemId === null) {
    errors.ecosystem = `No ecosystem called "${values.ecosystem}". Pick one that exists first.`;
  }

  const clash = await db.species.findUnique({
    where: { dexNumber: values.dexNumber },
    select: { id: true, commonName: true },
  });
  if (clash && clash.id !== opts.existingId) {
    errors.dexNumber = `Dex number ${values.dexNumber} already belongs to ${clash.commonName}.`;
  }

  const data: Prisma.SpeciesUncheckedUpdateInput = {
    dexNumber: values.dexNumber,
    commonName: values.commonName,
    scientificName: values.scientificName,
    primaryType: values.primaryType,
    secondaryType: values.secondaryType ?? null,
    diet: values.diet,
    conservation: values.conservation,
    summary: values.summary,
    description: values.description ?? null,
    funFact: values.funFact ?? null,
    kingdom: values.kingdom ?? "Animalia",
    phylum: values.phylum ?? null,
    class: values.class ?? null,
    order: values.order ?? null,
    family: values.family ?? null,
    lengthCm: values.lengthCm ?? null,
    weightKg: values.weightKg ?? null,
    lifespanYears: values.lifespanYears ?? null,
    topSpeedKph: values.topSpeedKph ?? null,
    accentColor: values.accentColor ?? null,
    habitatId: habitatId ?? null,
    ecosystemId: ecosystemId ?? null,
  };

  // ratings keep their stored value when the field is left blank
  const stats = ["statSize", "statWeight", "statSpeed", "statLifespan", "statIntellect", "statRarity"] as const;
  for (const key of stats) {
    const v = values[key];
    if (v !== undefined) data[key] = v;
  }

  return { data, errors };
}

export async function createSpecies(values: SpeciesFormValues, actorId: string) {
  const regions = await loadRegions();
  const { data, errors } = await toSpeciesData(values, regions);
  if (Object.keys(errors).length) throw new HttpError(422, "Please fix the highlighted fields.", errors);

  const slug = await uniqueSlug(values.commonName, async (s) =>
    Boolean(await db.species.findUnique({ where: { slug: s } })),
  );

  const species = await db.species.create({
    data: {
      ...(data as Prisma.SpeciesUncheckedCreateInput),
      slug,
      // the editor always starts a new record as a draft
      published: false,
      authorId: actorId,
    },
  });
  await db.auditLog.create({
    data: { actorId, action: "SPECIES_CREATED", entity: "Species", entityId: species.id, detail: species.commonName },
  });
  return species;
}

export async function updateSpecies(id: string, values: SpeciesFormValues, actorId: string) {
  const existing = await db.species.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, "That species no longer exists.");

  const regions = await loadRegions();
  const { data, errors } = await toSpeciesData(values, regions, { existingId: id });
  if (Object.keys(errors).length) throw new HttpError(422, "Please fix the highlighted fields.", errors);

  // the slug — and therefore the public URL — never moves once created
  const species = await db.species.update({ where: { id }, data });
  await db.auditLog.create({
    data: { actorId, action: "SPECIES_UPDATED", entity: "Species", entityId: id, detail: species.commonName },
  });
  return species;
}

/** A complete entry can go public; an incomplete one is reported, not published. */
export function publishBlockers(s: {
  commonName: string;
  scientificName: string;
  summary: string;
  primaryType: string;
  diet: string;
  conservation: string;
}) {
  const missing: string[] = [];
  if (!s.commonName?.trim()) missing.push("common name");
  if (!s.scientificName?.trim()) missing.push("scientific name");
  if (!s.summary?.trim() || s.summary.trim().length < 10) missing.push("summary");
  if (!s.primaryType) missing.push("primary type");
  if (!s.diet) missing.push("diet");
  if (!s.conservation) missing.push("conservation status");
  return missing;
}

export async function setPublished(id: string, published: boolean, actorId: string) {
  const existing = await db.species.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, "That species no longer exists.");

  if (published) {
    const missing = publishBlockers(existing);
    if (missing.length) {
      throw new HttpError(422, `Add the ${missing.join(", ")} before publishing.`, {
        _: `Missing: ${missing.join(", ")}`,
      });
    }
  }

  const species = await db.species.update({ where: { id }, data: { published } });
  await db.auditLog.create({
    data: {
      actorId,
      action: published ? "SPECIES_PUBLISHED" : "SPECIES_UNPUBLISHED",
      entity: "Species",
      entityId: id,
      detail: species.commonName,
    },
  });
  return species;
}

export async function listCuratorSpecies({
  q = "",
  status = "all",
  page = 1,
  perPage = 20,
}: { q?: string; status?: "all" | "draft" | "published"; page?: number; perPage?: number }) {
  const where: Prisma.SpeciesWhereInput = {};
  if (status === "draft") where.published = false;
  if (status === "published") where.published = true;
  if (q) {
    where.OR = [
      { commonName: { contains: q } },
      { scientificName: { contains: q } },
      { slug: { contains: q } },
    ];
  }
  const [total, items, drafts] = await Promise.all([
    db.species.count({ where }),
    db.species.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
      skip: (page - 1) * perPage,
      take: perPage,
      select: {
        id: true,
        slug: true,
        dexNumber: true,
        commonName: true,
        scientificName: true,
        published: true,
        updatedAt: true,
        heroMediaId: true,
        heroImageUrl: true,
        habitat: { select: { name: true } },
      },
    }),
    db.species.count({ where: { published: false } }),
  ]);
  return { total, items, drafts, page, perPage, pages: Math.max(1, Math.ceil(total / perPage)) };
}

/** Loads one record for the editor, including the current photo and its credit. */
export async function getSpeciesForEdit(id: string) {
  return db.species.findUnique({
    where: { id },
    include: {
      habitat: { select: { slug: true, name: true } },
      ecosystem: { select: { slug: true, name: true } },
      heroMedia: true,
    },
  });
}
