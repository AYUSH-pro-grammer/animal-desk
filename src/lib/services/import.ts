import { db } from "@/lib/db";
import { parseCsv } from "@/lib/csv";
import { fieldErrors, speciesCsvRowSchema } from "@/lib/validation";
import { loadRegions, resolveRegion, toSpeciesData, type RegionIndex } from "./curator";
import { uniqueSlug } from "@/lib/slug";
import type { Prisma } from "@prisma/client";

export type RowIssue = { field: string; message: string };

export type PreviewRow = {
  /** 1-based line in the file, counting the header */
  line: number;
  action: "create" | "update" | "reject";
  dexNumber: number | null;
  commonName: string;
  /** for updates: which stored fields this row would change */
  changes: { field: string; from: string; to: string }[];
  issues: RowIssue[];
  publishedAfter: boolean | null;
  publishedLabel: string;
};

export type ImportPreview = {
  rows: PreviewRow[];
  creates: number;
  updates: number;
  rejects: number;
  unknownColumns: string[];
};

const SHOWN = [
  "commonName",
  "scientificName",
  "primaryType",
  "secondaryType",
  "diet",
  "conservation",
  "summary",
  "description",
  "funFact",
  "habitatId",
  "ecosystemId",
  "lengthCm",
  "weightKg",
  "lifespanYears",
  "topSpeedKph",
] as const;

const LABEL: Record<string, string> = {
  habitatId: "habitat",
  ecosystemId: "ecosystem",
};

function show(v: unknown) {
  if (v === null || v === undefined || v === "") return "—";
  return String(v);
}

/**
 * Reads the file and works out exactly what a commit would do. Writes nothing.
 * Blank or omitted optional columns keep the stored value on an update.
 */
export async function previewImport(text: string): Promise<ImportPreview> {
  const { header, rows } = parseCsv(text);
  const known = new Set([
    ...Object.keys(speciesCsvRowSchema.shape),
    "habitat",
    "ecosystem",
    "published",
  ]);
  const unknownColumns = header.filter((h) => h && !known.has(h));

  const regionIndex = await loadRegions();
  const regionNames = {
    habitats: new Map(regionIndex.habitats.map((h) => [h.id, h.name])),
    ecosystems: new Map(regionIndex.ecosystems.map((e) => [e.id, e.name])),
  };

  const seenDex = new Map<number, number>();
  const out: PreviewRow[] = [];

  for (const [index, raw] of rows.entries()) {
    const line = index + 2;
    const present = Object.fromEntries(
      Object.entries(raw).filter(([k, v]) => known.has(k) && v !== ""),
    );
    const parsed = speciesCsvRowSchema.safeParse(present);

    if (!parsed.success) {
      const errs = fieldErrors(parsed.error);
      out.push({
        line,
        action: "reject",
        dexNumber: Number(raw.dexNumber) || null,
        commonName: raw.commonName ?? "",
        changes: [],
        issues: Object.entries(errs).map(([field, message]) => ({ field, message })),
        publishedAfter: null,
        publishedLabel: "—",
      });
      continue;
    }

    const values = parsed.data;
    const issues: RowIssue[] = [];

    const firstSeen = seenDex.get(values.dexNumber);
    if (firstSeen) {
      issues.push({
        field: "dexNumber",
        message: `Dex number ${values.dexNumber} is already used on line ${firstSeen} of this file.`,
      });
    } else {
      seenDex.set(values.dexNumber, line);
    }

    if (values.habitat && resolveRegion(regionIndex.habitats, values.habitat) === null) {
      issues.push({ field: "habitat", message: `No habitat called "${values.habitat}".` });
    }
    if (values.ecosystem && resolveRegion(regionIndex.ecosystems, values.ecosystem) === null) {
      issues.push({ field: "ecosystem", message: `No ecosystem called "${values.ecosystem}".` });
    }

    const existing = await db.species.findUnique({ where: { dexNumber: values.dexNumber } });

    // a create whose name collides with a different record's slug
    if (!existing) {
      const slugClash = await db.species.findFirst({
        where: { commonName: values.commonName },
        select: { dexNumber: true },
      });
      if (slugClash) {
        issues.push({
          field: "commonName",
          message: `"${values.commonName}" already exists as dex #${slugClash.dexNumber}. Use that dex number to update it.`,
        });
      }
    }

    if (issues.length) {
      out.push({
        line,
        action: "reject",
        dexNumber: values.dexNumber,
        commonName: values.commonName,
        changes: [],
        issues,
        publishedAfter: null,
        publishedLabel: "—",
      });
      continue;
    }

    const { data } = await toSpeciesData(values, regionIndex, { existingId: existing?.id });

    if (!existing) {
      // explicit, never implied: a CSV create is a draft unless the file says otherwise
      const publishedAfter = values.published ?? false;
      out.push({
        line,
        action: "create",
        dexNumber: values.dexNumber,
        commonName: values.commonName,
        changes: [],
        issues: [],
        publishedAfter,
        publishedLabel: publishedAfter ? "Published" : "Draft",
      });
      continue;
    }

    const changes: { field: string; from: string; to: string }[] = [];
    for (const key of SHOWN) {
      // a column the file omitted or left blank must not clear a stored value
      const supplied = raw[LABEL[key] ?? key] ?? raw[key];
      const touched = key === "habitatId" || key === "ecosystemId" ? supplied !== undefined && supplied !== "" : supplied !== undefined && supplied !== "";
      if (!touched) continue;
      const before = (existing as unknown as Record<string, unknown>)[key];
      const after = (data as unknown as Record<string, unknown>)[key];
      if (show(before) === show(after)) continue;
      const label = LABEL[key] ?? key;
      const fmt = (v: unknown) =>
        key === "habitatId"
          ? show(v && regionNames.habitats.get(String(v)))
          : key === "ecosystemId"
            ? show(v && regionNames.ecosystems.get(String(v)))
            : show(v);
      changes.push({ field: label, from: fmt(before), to: fmt(after) });
    }

    const publishedAfter = values.published ?? existing.published;
    if (publishedAfter !== existing.published) {
      changes.push({
        field: "published",
        from: existing.published ? "Published" : "Draft",
        to: publishedAfter ? "Published" : "Draft",
      });
    }

    out.push({
      line,
      action: "update",
      dexNumber: values.dexNumber,
      commonName: values.commonName,
      changes,
      issues: [],
      publishedAfter,
      publishedLabel: publishedAfter ? "Published" : "Draft",
    });
  }

  return {
    rows: out,
    creates: out.filter((r) => r.action === "create").length,
    updates: out.filter((r) => r.action === "update").length,
    rejects: out.filter((r) => r.action === "reject").length,
    unknownColumns,
  };
}

/**
 * Re-validates and applies the accepted rows in one transaction, so a late
 * failure leaves the catalogue exactly as the curator last saw it.
 */
export async function commitImport(text: string, actorId: string) {
  const preview = await previewImport(text);
  const accepted = preview.rows.filter((r) => r.action !== "reject");
  if (!accepted.length) {
    return { created: 0, updated: 0, rejected: preview.rejects, preview };
  }

  const { rows } = parseCsv(text);
  const regionIndex: RegionIndex = await loadRegions();

  let created = 0;
  let updated = 0;

  await db.$transaction(async (tx) => {
    for (const row of accepted) {
      const raw = rows[row.line - 2];
      const present = Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== ""));
      const parsed = speciesCsvRowSchema.safeParse(present);
      if (!parsed.success) continue; // re-validation failed between preview and commit
      const values = parsed.data;
      const existing = await tx.species.findUnique({ where: { dexNumber: values.dexNumber } });
      const { data } = await toSpeciesData(values, regionIndex, { existingId: existing?.id });

      if (!existing) {
        const slug = await uniqueSlug(values.commonName, async (s) =>
          Boolean(await tx.species.findUnique({ where: { slug: s } })),
        );
        await tx.species.create({
          data: {
            ...(data as Prisma.SpeciesUncheckedCreateInput),
            slug,
            published: values.published ?? false,
            authorId: actorId,
          },
        });
        created++;
      } else {
        // only the columns the file actually supplied are written
        const patch: Prisma.SpeciesUncheckedUpdateInput = {};
        for (const [key, value] of Object.entries(data)) {
          const sourceKey = key === "habitatId" ? "habitat" : key === "ecosystemId" ? "ecosystem" : key;
          if (raw[sourceKey] !== undefined && raw[sourceKey] !== "") patch[key as never] = value as never;
        }
        if (values.published !== undefined) patch.published = values.published;
        if (Object.keys(patch).length) {
          await tx.species.update({ where: { id: existing.id }, data: patch });
        }
        updated++;
      }
    }
  });

  await db.auditLog.create({
    data: {
      actorId,
      action: "SPECIES_IMPORT",
      entity: "Species",
      entityId: "bulk",
      detail: `${created} created, ${updated} updated, ${preview.rejects} rejected`,
    },
  });

  return { created, updated, rejected: preview.rejects, preview };
}
