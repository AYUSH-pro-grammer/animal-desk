/**
 * Bulk-loads real animals, with photographs, from iNaturalist.
 *
 *   npx tsx scripts/bulk-import.ts            # the default balanced set
 *   npx tsx scripts/bulk-import.ts 300        # roughly 300 animals
 *
 * Ordered by how often people actually observe each species, so the
 * catalogue fills with animals a classroom recognises rather than a
 * taxonomic dump. Safe to re-run: anything already present is skipped.
 *
 * Honest about what it does not know. Diet is recorded as "Unknown" rather
 * than guessed, and a species with no Wikipedia extract gets a summary that
 * says a curator has not written one yet.
 */
import { PrismaClient } from "@prisma/client";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

const db = new PrismaClient();

const UA = "VirtualZoo-Classroom-Catalogue/1.0 (educational species catalogue)";
const UPLOAD_ROOT = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(process.cwd(), "uploads");

/** iNaturalist ancestor ids, with the dex type each maps onto. */
const GROUPS: { id: number; type: string; label: string; share: number }[] = [
  { id: 40151, type: "Mammal", label: "Mammals", share: 0.26 },
  { id: 3, type: "Bird", label: "Birds", share: 0.24 },
  { id: 26036, type: "Reptile", label: "Reptiles", share: 0.13 },
  { id: 20978, type: "Amphibian", label: "Amphibians", share: 0.1 },
  { id: 47178, type: "Fish", label: "Ray-finned fish", share: 0.12 },
  { id: 47158, type: "Insect", label: "Insects", share: 0.09 },
  { id: 47119, type: "Arachnid", label: "Arachnids", share: 0.03 },
  { id: 47115, type: "Mollusc", label: "Molluscs", share: 0.03 },
];

/**
 * Licences we will store a copy of. NC is allowed because this is a
 * non-commercial classroom catalogue; ND is not, because we resize.
 * Every one of them is displayed with the image.
 */
const USABLE_LICENCES = new Set(["cc0", "cc-by", "cc-by-sa", "cc-by-nc", "cc-by-nc-sa"]);
const LICENCE_LABEL: Record<string, string> = {
  cc0: "CC0",
  "cc-by": "CC BY",
  "cc-by-sa": "CC BY-SA",
  "cc-by-nc": "CC BY-NC",
  "cc-by-nc-sa": "CC BY-NC-SA",
};

const STATUS_CODE: Record<string, string> = {
  "least concern": "LC", "near threatened": "NT", vulnerable: "VU",
  endangered: "EN", "critically endangered": "CR",
  "extinct in the wild": "EW", extinct: "EX", "data deficient": "DD",
};

const ACCENTS = ["#b45309", "#0369a1", "#15803d", "#0f766e", "#1d4ed8", "#a16207", "#7e22ce", "#be185d", "#c2410c", "#4338ca"];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson(url: string) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  return res.json();
}

/** A real description where Wikipedia has one. Never fatal. */
async function wikipediaSummary(title: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return null;
    const j = (await res.json()) as { extract?: string; type?: string };
    if (j.type === "disambiguation" || !j.extract) return null;
    const text = j.extract.trim();
    return text.length > 40 ? text : null;
  } catch {
    return null;
  }
}

async function storePhoto(url: string): Promise<{ url: string; bytes: number } | null> {
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) return null;
    const mime = (res.headers.get("content-type") ?? "").split(";")[0];
    const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length < 1000) return null;
    const dir = path.join(UPLOAD_ROOT, "species");
    await mkdir(dir, { recursive: true });
    const key = `${Date.now().toString(36)}-${randomBytes(5).toString("hex")}.${ext}`;
    await writeFile(path.join(dir, key), bytes);
    return { url: `/api/files/species/${key}`, bytes: bytes.length };
  } catch {
    return null;
  }
}

type InatTaxon = {
  id: number;
  name: string;
  rank: string;
  preferred_common_name?: string;
  observations_count?: number;
  wikipedia_url?: string;
  conservation_status?: { status_name?: string };
  default_photo?: { medium_url?: string; license_code?: string; attribution?: string };
};

/** A rating out of 100 from how often the species is observed. */
function rarityFrom(observations: number) {
  if (observations <= 0) return 70;
  const scaled = Math.log10(observations + 1) / 6; // ~1M observations -> 1
  return Math.max(5, Math.min(95, Math.round(95 - scaled * 85)));
}

async function main() {
  const target = Number(process.argv[2] ?? 400);
  console.log(`Loading about ${target} animals, balanced across groups.\n`);

  const existing = await db.species.findMany({ select: { scientificName: true, slug: true } });
  const haveName = new Set(existing.map((e) => e.scientificName.toLowerCase()));
  const haveSlug = new Set(existing.map((e) => e.slug));

  let dex = (await db.species.findFirst({ orderBy: { dexNumber: "desc" }, select: { dexNumber: true } }))?.dexNumber ?? 0;

  let created = 0;
  let photos = 0;
  let skipped = 0;

  for (const group of GROUPS) {
    const want = Math.max(1, Math.round(target * group.share));
    let added = 0;
    let page = 1;

    while (added < want && page <= 12) {
      let batch: InatTaxon[];
      try {
        const json = (await getJson(
          `https://api.inaturalist.org/v1/taxa?taxon_id=${group.id}&rank=species` +
            `&order_by=observations_count&order=desc&per_page=50&page=${page}`,
        )) as { results?: InatTaxon[] };
        batch = json.results ?? [];
      } catch (e) {
        console.log(`  ${group.label}: listing failed — ${(e as Error).message}`);
        break;
      }
      if (!batch.length) break;
      page++;

      for (const t of batch) {
        if (added >= want) break;
        if (!t.preferred_common_name) continue;            // unnamed species help nobody
        if (t.name.toLowerCase() === "homo sapiens") continue;
        if (haveName.has(t.name.toLowerCase())) { skipped++; continue; }

        let slug = t.preferred_common_name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
        if (!slug) continue;
        if (haveSlug.has(slug)) slug = `${slug}-${t.id}`;
        if (haveSlug.has(slug)) { skipped++; continue; }

        const licence = t.default_photo?.license_code ?? "";
        const canUsePhoto = USABLE_LICENCES.has(licence) && Boolean(t.default_photo?.medium_url);

        const [summary, stored] = await Promise.all([
          wikipediaSummary(t.preferred_common_name),
          canUsePhoto ? storePhoto(t.default_photo!.medium_url!) : Promise.resolve(null),
        ]);

        dex++;
        const observations = t.observations_count ?? 0;
        const species = await db.species.create({
          data: {
            dexNumber: dex,
            slug,
            commonName: t.preferred_common_name,
            scientificName: t.name,
            kingdom: "Animalia",
            phylum: "Chordata",
            primaryType: group.type,
            // not guessed: GloBI fills this in properly when the food web is pulled
            diet: "Unknown",
            conservation: STATUS_CODE[(t.conservation_status?.status_name ?? "").toLowerCase()] ?? "DD",
            summary:
              summary?.slice(0, 600) ??
              `${t.preferred_common_name} (${t.name}) is a ${group.type.toLowerCase()} recorded in ${observations.toLocaleString()} observations on iNaturalist. A curator has not written a full description yet.`,
            statRarity: rarityFrom(observations),
            accentColor: ACCENTS[dex % ACCENTS.length],
            published: true,
          },
        });

        if (stored) {
          const attribution = (t.default_photo?.attribution ?? "").replace(/\s+/g, " ").trim();
          const media = await db.speciesMedia.create({
            data: {
              speciesId: species.id,
              kind: "IMAGE",
              url: stored.url,
              status: "APPROVED",
              provider: "inaturalist",
              credit: attribution || `Photograph via iNaturalist (${LICENCE_LABEL[licence] ?? licence})`,
              licenseName: LICENCE_LABEL[licence] ?? licence,
              licenseUrl: licence.startsWith("cc")
                ? `https://creativecommons.org/licenses/${licence.replace("cc-", "").replace("cc0", "zero")}/4.0/`
                : null,
              sourcePage: `https://www.inaturalist.org/taxa/${t.id}`,
              modificationNote: "Resized for display.",
            },
          });
          await db.species.update({ where: { id: species.id }, data: { heroMediaId: media.id } });
          photos++;
        }

        haveName.add(t.name.toLowerCase());
        haveSlug.add(slug);
        added++;
        created++;
        await sleep(120); // be a good citizen
      }
    }
    console.log(`  ${group.label.padEnd(16)} +${added}`);
  }

  console.log(`\ncreated ${created} · with photographs ${photos} · already present ${skipped}`);
  console.log(`catalogue now holds ${await db.species.count()} animals`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => db.$disconnect());
