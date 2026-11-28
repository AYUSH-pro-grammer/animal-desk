/**
 * Moves stored media to Vercel Blob and repoints the database at it.
 *
 *   BLOB_READ_WRITE_TOKEN=... npx tsx scripts/upload-to-blob.ts --dry
 *   BLOB_READ_WRITE_TOKEN=... npx tsx scripts/upload-to-blob.ts
 *
 * Vercel's filesystem is read-only and thrown away between requests, so the
 * uploads directory cannot come along. Every file is pushed to Blob and each
 * URL in the database is rewritten to the absolute Blob URL it now lives at.
 *
 * Safe to re-run: a row already pointing at a Blob URL is skipped, so an
 * interrupted run picks up where it stopped. Local files are never deleted —
 * `main` keeps working against them.
 */
import { PrismaClient } from "@prisma/client";
import { put } from "@vercel/blob";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const db = new PrismaClient();
const dry = process.argv.includes("--dry");

/**
 * The token's name depends on the prefix chosen when the store was created:
 * the first store is BLOB_READ_WRITE_TOKEN, a second one might be
 * BLOB_02_READ_WRITE_TOKEN. Accept whichever is set rather than making the
 * name a thing to get wrong.
 */
function blobToken() {
  const key = Object.keys(process.env).find(
    (k) => k.endsWith("_READ_WRITE_TOKEN") && process.env[k],
  );
  return key ? { name: key, value: process.env[key]! } : null;
}

const UPLOAD_ROOT = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(process.cwd(), "uploads");

const TYPES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  avif: "image/avif", gif: "image/gif", mp4: "video/mp4", webm: "video/webm",
  mov: "video/quicktime", glb: "model/gltf-binary", gltf: "model/gltf+json",
};

/** Already absolute? Then it is on Blob (or elsewhere) and needs no work. */
const isLocal = (url: string | null) => Boolean(url && url.startsWith("/api/files/"));

const cache = new Map<string, string>();
let uploaded = 0;
let bytes = 0;
let missing = 0;

async function toBlob(url: string): Promise<string | null> {
  const cached = cache.get(url);
  if (cached) return cached;

  const rel = url.replace("/api/files/", "");
  const file = path.resolve(UPLOAD_ROOT, rel);
  if (!file.startsWith(path.resolve(UPLOAD_ROOT) + path.sep)) return null;

  let size: number;
  try {
    size = (await stat(file)).size;
  } catch {
    missing++;
    console.log(`  missing on disk: ${rel}`);
    return null;
  }

  if (dry) {
    uploaded++;
    bytes += size;
    cache.set(url, url);
    return url;
  }

  const ext = path.extname(file).replace(".", "").toLowerCase();
  const { url: blobUrl } = await put(rel, await readFile(file), {
    access: "public",
    contentType: TYPES[ext] ?? "application/octet-stream",
    addRandomSuffix: false,
    allowOverwrite: true,
    token: token!.value,
  });

  uploaded++;
  bytes += size;
  cache.set(url, blobUrl);
  return blobUrl;
}

let token: { name: string; value: string } | null = null;

async function main() {
  token = blobToken();

  if (!dry && !token) {
    console.error(
      "No blob read-write token found in the environment.\n\n" +
        "  1. Create a Blob store in Vercel with access set to PUBLIC\n" +
        "  2. Connect it to this project, with the read-write token ticked\n" +
        "  3. vercel blob signed-token --operation put --json\n" +
        "  4. put it in .env.deploy as <PREFIX>_READ_WRITE_TOKEN=...\n",
    );
    process.exit(1);
  }

  if (token) console.log(`using ${token.name}`);
  console.log(dry ? "dry run — nothing is uploaded\n" : "uploading…\n");

  const media = await db.speciesMedia.findMany({ select: { id: true, url: true } });
  for (const m of media) {
    if (!isLocal(m.url)) continue;
    const next = await toBlob(m.url);
    if (next && !dry) await db.speciesMedia.update({ where: { id: m.id }, data: { url: next } });
  }

  const species = await db.species.findMany({ select: { id: true, heroImageUrl: true } });
  for (const s of species) {
    if (!isLocal(s.heroImageUrl)) continue;
    const next = await toBlob(s.heroImageUrl!);
    if (next && !dry) await db.species.update({ where: { id: s.id }, data: { heroImageUrl: next } });
  }

  const models = await db.model3D.findMany({ select: { id: true, url: true } });
  for (const m of models) {
    if (!isLocal(m.url)) continue;
    const next = await toBlob(m.url);
    if (next && !dry) await db.model3D.update({ where: { id: m.id }, data: { url: next } });
  }

  const videos = await db.video.findMany({ select: { id: true, fileUrl: true, posterUrl: true } });
  for (const v of videos) {
    const fileUrl = isLocal(v.fileUrl) ? await toBlob(v.fileUrl) : null;
    const posterUrl = isLocal(v.posterUrl) ? await toBlob(v.posterUrl!) : null;
    if (!dry && (fileUrl || posterUrl)) {
      await db.video.update({
        where: { id: v.id },
        data: { ...(fileUrl && { fileUrl }), ...(posterUrl && { posterUrl }) },
      });
    }
  }

  const sightings = await db.sighting.findMany({ select: { id: true, imageUrl: true } });
  for (const s of sightings) {
    if (!isLocal(s.imageUrl)) continue;
    const next = await toBlob(s.imageUrl);
    if (next && !dry) await db.sighting.update({ where: { id: s.id }, data: { imageUrl: next } });
  }

  const messages = await db.message.findMany({ select: { id: true, imageUrl: true } });
  for (const m of messages) {
    if (!isLocal(m.imageUrl)) continue;
    const next = await toBlob(m.imageUrl!);
    if (next && !dry) await db.message.update({ where: { id: m.id }, data: { imageUrl: next } });
  }

  console.log(
    `\n${uploaded} file${uploaded === 1 ? "" : "s"} · ${(bytes / 1048576).toFixed(0)} MB` +
      (missing ? ` · ${missing} missing on disk` : ""),
  );
  if (dry) console.log("re-run without --dry to upload");
}

main().finally(() => db.$disconnect());
