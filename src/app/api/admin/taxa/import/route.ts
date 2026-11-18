import { db } from "@/lib/db";
import { requireRole, HttpError, jsonError } from "@/lib/guard";
import { createSpecies } from "@/lib/services/curator";
import { speciesFormSchema, fieldErrors } from "@/lib/validation";
import { SPECIES_TYPES } from "@/lib/constants";
import { fetchTaxonomy } from "@/lib/services/taxa";

/**
 * Turns a search hit into a draft. Everything stays editable, and the record
 * is a draft like any other new entry — a curator still reads it before it
 * goes public.
 */
export async function POST(req: Request) {
  try {
    const session = await requireRole("ADMIN");
    const body = await req.json();

    if (body.isGroup) {
      throw new HttpError(
        422,
        "That is a group of animals, not a single one. Open it and pick a species inside it.",
      );
    }

    const scientificName = String(body.scientificName ?? "").trim();
    const commonName = String(body.commonName ?? "").trim() || scientificName;
    if (!scientificName) throw new HttpError(422, "That result has no scientific name.");

    const clash = await db.species.findFirst({
      where: { scientificName },
      select: { slug: true, commonName: true },
    });
    if (clash) {
      throw new HttpError(409, `${clash.commonName} is already in the catalogue.`, {
        _: `/dex/${clash.slug}`,
      });
    }

    const highest = await db.species.findFirst({
      orderBy: { dexNumber: "desc" },
      select: { dexNumber: true },
    });

    // one GBIF call, here, rather than one per row the curator merely looked at
    const taxonomy = body.taxonomy ?? (await fetchTaxonomy(scientificName));

    const primaryType = (SPECIES_TYPES as readonly string[]).includes(body.primaryType)
      ? body.primaryType
      : "Mammal";

    const summary =
      String(body.summary ?? "").trim().slice(0, 600) ||
      `${commonName} (${scientificName}) — summary not written yet. A curator should replace this before publishing.`;

    const parsed = speciesFormSchema.safeParse({
      dexNumber: (highest?.dexNumber ?? 0) + 1,
      commonName,
      scientificName,
      primaryType,
      diet: "Carnivore",
      conservation: String(body.conservation ?? "DD"),
      summary,
      kingdom: taxonomy?.kingdom ?? "Animalia",
      phylum: taxonomy?.phylum ?? "",
      class: taxonomy?.class ?? "",
      order: taxonomy?.order ?? "",
      family: taxonomy?.family ?? "",
    });
    if (!parsed.success) {
      throw new HttpError(422, "That result is missing something we need.", fieldErrors(parsed.error));
    }

    const species = await createSpecies(parsed.data, session.uid);
    await db.auditLog.create({
      data: {
        actorId: session.uid,
        action: "SPECIES_IMPORTED_FROM_PROVIDER",
        entity: "Species",
        entityId: species.id,
        detail: `${commonName} via iNaturalist/GBIF`,
      },
    });
    return Response.json({ species }, { status: 201 });
  } catch (e) {
    return jsonError(e);
  }
}

export const runtime = "nodejs";
