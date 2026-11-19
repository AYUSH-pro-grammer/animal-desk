/**
 * Gives every animal a photograph, using Wikipedia to find it and Wikimedia
 * Commons to establish who took it and under what licence.
 *
 *   npx tsx scripts/backfill-images.ts          # only animals with no photo
 *   npx tsx scripts/backfill-images.ts --upgrade # also replace non-commercial ones
 *
 * Why this route rather than iNaturalist: Wikipedia resolves a scientific name
 * to the right article ("Panthera leo" -> Lion) and its lead image is a
 * curated, representative photograph. Commons then gives the real credit.
 * Coverage is far better, and the licences are usually commercially reusable.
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

/** Licences whose terms we can state, and which allow a resized copy. */
const OK = [/^cc0/i, /^cc[- ]?by(?![a-z])/i, /^cc[- ]?by[- ]?sa/i, /^public[\s-]?domain/i, /^pd[- ]/i];
const isReusable = (l: string | null) => {
  if (!l) return false;
  if (/no[nt][- ]?commercial|\bnc\b/i.test(l)) return false;
  if (/no[- ]?deriv|\bnd\b/i.test(l)) return false;
  return OK.some((re) => re.test(l.trim()));
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Wikipedia rate-limits anonymous clients hard, and a 429 looks exactly like
 * a missing article unless you check for it. One request a second, and back
 * off when asked.
 */
const PACE_MS = Number(process.env.BACKFILL_PACE_MS ?? 1100);
let throttled = 0;
const plain = (v: unknown) =>
  typeof v === "string"
    ? v.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim() || null
    : null;

async function json(url: string, timeout = 12000) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: AbortSignal.timeout(timeout),
    });
    if (res.status === 429) {
      throttled++;
      const after = Number(res.headers.get("retry-after")) || 0;
      await sleep(after > 0 ? after * 1000 : 2000 * (attempt + 1));
      continue;
    }
    if (!res.ok) throw new Error(String(res.status));
    return res.json();
  }
  throw new Error("429");
}

/** Wikipedia's lead image for a name, following redirects. */
async function leadImage(name: string): Promise<{ url: string; file: string } | null> {
  try {
    const j = (await json(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name)}`,
    )) as {
      type?: string;
      originalimage?: { source?: string };
      thumbnail?: { source?: string };
    };
    if (j.type === "disambiguation") return null;
    const src = j.originalimage?.source ?? j.thumbnail?.source;
    if (!src) return null;
    // strip tracking params before reading the filename off the path
    const clean = src.split("?")[0];
    const file = decodeURIComponent(clean.split("/").pop() ?? "");
    if (!/\.(jpe?g|png|webp)$/i.test(file)) return null;
    return { url: clean, file: file.replace(/^\d+px-/, "") };
  } catch {
    return null;
  }
}

/** Who made it and under what terms. */
async function credit(file: string) {
  try {
    const j = (await json(
      `https://commons.wikimedia.org/w/api.php?action=query&titles=File:${encodeURIComponent(file)}` +
        `&prop=imageinfo&iiprop=extmetadata|url&format=json`,
    )) as { query?: { pages?: Record<string, { imageinfo?: { descriptionurl?: string; extmetadata?: Record<string, { value?: unknown }> }[] }> } };
    const page = Object.values(j.query?.pages ?? {})[0];
    const info = page?.imageinfo?.[0];
    if (!info) return null;
    const m = info.extmetadata ?? {};
    return {
      licenseName: plain(m.LicenseShortName?.value) ?? plain(m.License?.value),
      licenseUrl: plain(m.LicenseUrl?.value),
      creator: plain(m.Artist?.value),
      workTitle: plain(m.ObjectName?.value) ?? file.replace(/\.[a-z]+$/i, "").replace(/_/g, " "),
      sourcePage: info.descriptionurl ?? null,
    };
  } catch {
    return null;
  }
}

/** Ask Wikimedia for a display-sized copy rather than a 4000px original. */
function sized(url: string, width = 960) {
  const m = url.match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/([0-9a-f])\/([0-9a-f]{2})\/(.+)$/);
  if (!m) return url;
  return `${m[1]}/thumb/${m[2]}/${m[3]}/${m[4]}/${width}px-${m[4]}`;
}

async function store(url: string) {
  for (const candidate of [sized(url), url]) {
    try {
      const res = await fetch(candidate, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(25000) });
      if (!res.ok) continue;
      const mime = (res.headers.get("content-type") ?? "").split(";")[0];
      const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
      if (!/^image\/(jpeg|png|webp)$/.test(mime)) continue;
      const bytes = Buffer.from(await res.arrayBuffer());
      if (bytes.length < 2000) continue;
      const dir = path.join(UPLOAD_ROOT, "species");
      await mkdir(dir, { recursive: true });
      const key = `${Date.now().toString(36)}-${randomBytes(5).toString("hex")}.${ext}`;
      await writeFile(path.join(dir, key), bytes);
      return { url: `/api/files/species/${key}`, bytes: bytes.length };
    } catch {
      /* try the next candidate */
    }
  }
  return null;
}

async function main() {
  const upgrade = process.argv.includes("--upgrade");

  const all = await db.species.findMany({
    select: {
      id: true, commonName: true, scientificName: true, heroMediaId: true,
      heroMedia: { select: { licenseName: true, provider: true } },
    },
    orderBy: { dexNumber: "asc" },
  });

  const todo = all.filter((s) => {
    if (!s.heroMediaId) return true;
    if (!upgrade) return false;
    // a non-commercial photo is worth replacing with a freely reusable one
    return !isReusable(s.heroMedia?.licenseName ?? null);
  });

  console.log(`${all.length} animals · ${todo.length} to work on${upgrade ? " (including non-commercial upgrades)" : ""}`);
  console.log(`pacing at ${PACE_MS}ms between animals — Wikipedia throttles anything faster\n`);

  const progress = (n: number) =>
    console.log(
      `  ${n}/${todo.length} · added ${added} · licence unusable ${skipped} · no image ${failed}` +
        (throttled ? ` · backed off ${throttled}×` : ""),
    );

  let added = 0, skipped = 0, failed = 0;

  for (const [i, s] of todo.entries()) {
    // the scientific name is unambiguous; the common name is the fallback
    const found =
      (await leadImage(s.scientificName)) ?? (await leadImage(s.commonName));
    if (!found) {
      failed++;
      if ((i + 1) % 25 === 0) progress(i + 1);
      await sleep(PACE_MS);
      continue;
    }

    const c = await credit(found.file);
    if (!isReusable(c?.licenseName ?? null)) {
      skipped++;
      if ((i + 1) % 25 === 0) progress(i + 1);
      await sleep(PACE_MS);
      continue;
    }

    const saved = await store(found.url);
    if (!saved) {
      failed++;
      if ((i + 1) % 25 === 0) progress(i + 1);
      await sleep(PACE_MS);
      continue;
    }

    const media = await db.speciesMedia.create({
      data: {
        speciesId: s.id,
        kind: "IMAGE",
        url: saved.url,
        status: "APPROVED",
        provider: "wikimedia",
        creator: c!.creator,
        workTitle: c!.workTitle,
        licenseName: c!.licenseName,
        licenseUrl: c!.licenseUrl,
        sourcePage: c!.sourcePage,
        modificationNote: "Resized for display.",
        credit: `${c!.workTitle ? `"${c!.workTitle}"` : "Photograph"} by ${c!.creator ?? "Unknown author"}, ${c!.licenseName}, via Wikimedia Commons`,
      },
    });
    await db.species.update({ where: { id: s.id }, data: { heroMediaId: media.id } });
    added++;

    await sleep(PACE_MS);
  }

  const withPhoto = await db.species.count({ where: { NOT: { heroMediaId: null } } });
  const total = await db.species.count();
  console.log(`\nadded ${added} · licence unusable ${skipped} · no image found ${failed} · rate-limit back-offs ${throttled}`);
  console.log(`coverage: ${withPhoto}/${total} (${Math.round((withPhoto / total) * 100)}%)`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => db.$disconnect());
