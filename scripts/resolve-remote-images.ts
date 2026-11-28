/**
 * Finds a hotlinkable Wikimedia image for every species, with its credit.
 *
 *   npx tsx scripts/resolve-remote-images.ts
 *
 * The deployed site has no filesystem, and pushing 248 MB to Blob needs a
 * token this machine is not allowed to hold. Wikimedia already hosts these
 * photographs on a CDN and permits hotlinking as long as the credit travels
 * with the image — so the deployment points straight at upload.wikimedia.org
 * instead of keeping its own copy.
 *
 * Licence and creator are re-read from Commons for the image actually
 * chosen. Reusing the credit stored against the local file would be wrong:
 * Wikipedia may now lead with a different photograph than the one downloaded.
 *
 * Resumable — already-resolved species are skipped, so a run that stops can
 * simply be started again.
 */
import { readFile, writeFile } from "node:fs/promises";

const UA =
  "VirtualZoo-Classroom-Catalogue/1.0 (educational species catalogue; contact via repository)";
const PACE_MS = Number(process.env.BACKFILL_PACE_MS ?? 1100);
const OUT = "prisma/remote-images.json";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const plain = (v: unknown) =>
  typeof v === "string"
    ? v.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim() || null
    : null;

let throttled = 0;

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

async function leadImage(name: string): Promise<{ url: string; file: string } | null> {
  try {
    const j = (await json(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name)}`,
    )) as { type?: string; originalimage?: { source?: string }; thumbnail?: { source?: string } };
    if (j.type === "disambiguation") return null;
    const src = j.originalimage?.source ?? j.thumbnail?.source;
    if (!src) return null;
    const clean = src.split("?")[0];
    const file = decodeURIComponent(clean.split("/").pop() ?? "");
    if (!/\.(jpe?g|png|webp)$/i.test(file)) return null;
    return { url: clean, file: file.replace(/^\d+px-/, "") };
  } catch {
    return null;
  }
}

async function credit(file: string) {
  try {
    const j = (await json(
      `https://commons.wikimedia.org/w/api.php?action=query&titles=File:${encodeURIComponent(file)}` +
        `&prop=imageinfo&iiprop=extmetadata|url&format=json`,
    )) as {
      query?: {
        pages?: Record<
          string,
          { imageinfo?: { descriptionurl?: string; extmetadata?: Record<string, { value?: unknown }> }[] }
        >;
      };
    };
    const info = Object.values(j.query?.pages ?? {})[0]?.imageinfo?.[0];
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

/** A display-sized copy rather than a 4000px original. */
function sized(url: string, width = 1024) {
  const m = url.match(
    /^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/([0-9a-f])\/([0-9a-f]{2})\/(.+)$/,
  );
  return m ? `${m[1]}/thumb/${m[2]}/${m[3]}/${m[4]}/${width}px-${m[4]}` : url;
}

/** Licences that forbid derivatives are skipped, same rule as the downloader. */
const UNUSABLE = /\bND\b|no[- ]?deriv/i;

type Resolved = {
  url: string;
  creator: string | null;
  licenseName: string | null;
  licenseUrl: string | null;
  sourcePage: string | null;
  workTitle: string | null;
};

async function main() {
  const seed = JSON.parse(await readFile("prisma/seed-data.json", "utf8")) as {
    species: { id: string; commonName: string; scientificName: string }[];
  };

  let done: Record<string, Resolved> = {};
  try {
    done = JSON.parse(await readFile(OUT, "utf8"));
    console.log(`resuming — ${Object.keys(done).length} already resolved`);
  } catch {
    /* first run */
  }

  const todo = seed.species.filter((s) => !done[s.id]);
  console.log(`${seed.species.length} species · ${todo.length} to resolve · pacing ${PACE_MS}ms\n`);

  let found = 0;
  let missing = 0;
  let unusable = 0;
  let n = 0;

  for (const s of todo) {
    n++;
    // the scientific name is the reliable key; the common name is the fallback
    const hit =
      (await leadImage(s.scientificName)) ?? (await leadImage(s.commonName));

    if (!hit) {
      missing++;
    } else {
      const c = await credit(hit.file);
      if (c?.licenseName && UNUSABLE.test(c.licenseName)) {
        unusable++;
      } else {
        done[s.id] = {
          url: sized(hit.url),
          creator: c?.creator ?? null,
          licenseName: c?.licenseName ?? null,
          licenseUrl: c?.licenseUrl ?? null,
          sourcePage: c?.sourcePage ?? null,
          workTitle: c?.workTitle ?? null,
        };
        found++;
      }
    }

    if (n % 25 === 0) {
      await writeFile(OUT, JSON.stringify(done));
      console.log(`  ${n}/${todo.length} · found ${found} · none ${missing} · licence ${unusable} · backed off ${throttled}×`);
    }
    await sleep(PACE_MS);
  }

  await writeFile(OUT, JSON.stringify(done));
  console.log(
    `\nresolved ${Object.keys(done).length}/${seed.species.length}` +
      ` · added ${found} · no image ${missing} · licence unusable ${unusable} · back-offs ${throttled}`,
  );
}

main();
