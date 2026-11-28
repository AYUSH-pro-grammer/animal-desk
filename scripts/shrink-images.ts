/**
 * Brings stored photographs down to a sensible size.
 *
 *   npx tsx scripts/shrink-images.ts --dry     # report only, touch nothing
 *   npx tsx scripts/shrink-images.ts           # resize in place
 *
 * The first import pulled iNaturalist originals, some of them 3840px wide and
 * a few PNGs over 40 MB, into pages that display them at a few hundred pixels.
 * That is fine on a laptop and painful anywhere else.
 *
 * Safety: each file is resized into a temporary copy, checked that it still
 * decodes and is genuinely smaller, and only then moved over the original. A
 * failure at any point leaves the original untouched. Nothing in the database
 * changes — the filenames and URLs stay exactly as they were.
 *
 * Uses `sips`, which ships with macOS, so there is no image library to
 * install. Images are recoverable in any case: every one records its source
 * page, and `npm run images:backfill` can fetch them again.
 */
import { execFile } from "node:child_process";
import { readdir, stat, rename, copyFile, unlink } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

/** Longest edge we keep. The largest frame on the site is a hero at ~700px. */
const MAX_EDGE = Number(process.env.SHRINK_MAX_EDGE ?? 1600);
const JPEG_QUALITY = Number(process.env.SHRINK_QUALITY ?? 80);

const DIRS = ["uploads/species", "uploads/images"];
const EXTS = new Set([".jpg", ".jpeg", ".png"]);

const dry = process.argv.includes("--dry");

function mb(bytes: number) {
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

async function dimensions(file: string) {
  const { stdout } = await run("sips", ["-g", "pixelWidth", "-g", "pixelHeight", file]);
  const w = Number(/pixelWidth:\s*(\d+)/.exec(stdout)?.[1]);
  const h = Number(/pixelHeight:\s*(\d+)/.exec(stdout)?.[1]);
  return Number.isFinite(w) && Number.isFinite(h) ? { w, h } : null;
}

async function main() {
  let scanned = 0;
  let touched = 0;
  let before = 0;
  let after = 0;
  let skipped = 0;
  let failed = 0;

  for (const dir of DIRS) {
    let names: string[];
    try {
      names = await readdir(dir);
    } catch {
      continue;
    }

    for (const name of names) {
      const ext = path.extname(name).toLowerCase();
      if (!EXTS.has(ext)) continue;

      const file = path.join(dir, name);
      const size = (await stat(file)).size;
      scanned++;

      const dim = await dimensions(file);
      if (!dim) {
        failed++;
        continue;
      }
      if (Math.max(dim.w, dim.h) <= MAX_EDGE) continue;

      before += size;

      if (dry) {
        touched++;
        console.log(
          `  would shrink ${name}  ${dim.w}x${dim.h}  ${mb(size)}`,
        );
        continue;
      }

      // resize a copy; the original is only replaced once the copy is proven
      const tmp = `${file}.resizing`;
      try {
        await copyFile(file, tmp);
        // the format is left alone: the filename is already stored in the
        // database, and writing JPEG bytes into a .png would make the file
        // route serve the wrong content type
        const args = ["--resampleHeightWidthMax", String(MAX_EDGE)];
        if (ext === ".jpg" || ext === ".jpeg") {
          args.push("-s", "formatOptions", String(JPEG_QUALITY));
        }
        await run("sips", [...args, tmp]);

        const newSize = (await stat(tmp)).size;
        const stillReadable = await dimensions(tmp);

        if (!stillReadable || newSize === 0 || newSize >= size) {
          await unlink(tmp);
          skipped++;
          after += size;
          continue;
        }

        await rename(tmp, file);
        touched++;
        after += newSize;
        console.log(
          `  ${name.padEnd(26)} ${dim.w}x${dim.h} → ${stillReadable.w}x${stillReadable.h}   ${mb(size)} → ${mb(newSize)}`,
        );
      } catch (e) {
        await unlink(tmp).catch(() => {});
        failed++;
        after += size;
        console.log(`  ${name} failed — ${(e as Error).message.split("\n")[0]}`);
      }
    }
  }

  console.log();
  if (dry) {
    console.log(`${scanned} images scanned · ${touched} over ${MAX_EDGE}px · ${mb(before)} in those files`);
    console.log("re-run without --dry to resize them");
    return;
  }
  console.log(
    `${scanned} scanned · ${touched} resized · ${skipped} left alone (no saving) · ${failed} failed`,
  );
  console.log(`${mb(before)} → ${mb(after)}  (saved ${mb(before - after)})`);
}

main();
