/**
 * Pluggable media storage.
 *
 * Locally this writes into `uploads/` and serves the files back through
 * `/api/files/[...path]`. On Vercel there is no writable filesystem and
 * anything written would vanish between requests, so when a blob token is in
 * the environment the same call uploads to Vercel Blob and returns its CDN
 * URL instead. Nothing above this module changes: both paths return a
 * StoredFile, and the database stores whatever `url` comes back.
 *
 * The deployed server holds the token; a developer's laptop does not need it.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { put as blobPut } from "@vercel/blob";

/**
 * Media root. Override with UPLOADS_DIR so a sandbox run never writes into the
 * working uploads directory (and so a deploy can point at a persistent disk).
 */
export const UPLOAD_ROOT = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(process.cwd(), "uploads");

export type StoredFile = { url: string; relPath: string; size: number };

/**
 * Which blob store to write to.
 *
 * The token's variable name depends on the prefix the store was created with
 * — BLOB_READ_WRITE_TOKEN, BLOB_03_READ_WRITE_TOKEN and so on. A project with
 * more than one store has several of them, and picking whichever came first
 * is how uploads ended up aimed at a store with private access, which rejects
 * a public upload outright.
 *
 * So BLOB_TOKEN_VAR names the variable to use. It holds a variable name, not
 * a credential, and falls back to scanning when it is unset.
 */
function blobToken() {
  const named = process.env.BLOB_TOKEN_VAR;
  if (named && process.env[named]) return process.env[named]!;

  const key = Object.keys(process.env).find(
    (k) => k.endsWith("_READ_WRITE_TOKEN") && process.env[k],
  );
  return key ? process.env[key]! : null;
}

/** A unique, readable key: the folder, a timestamp and some randomness. */
function storageKey(folder: string, ext: string) {
  return `${folder}/${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.${ext}`;
}

async function writeSomewhere(
  relPath: string,
  bytes: Buffer,
  ext: string,
): Promise<StoredFile> {
  const token = blobToken();

  if (token) {
    const { url } = await blobPut(relPath, bytes, {
      access: "public",
      contentType: CONTENT_TYPES[ext] ?? "application/octet-stream",
      addRandomSuffix: false,
      allowOverwrite: true,
      token,
    });
    return { url, relPath, size: bytes.length };
  }

  const file = path.join(UPLOAD_ROOT, relPath);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes);
  return { url: `/api/files/${relPath}`, relPath, size: bytes.length };
}

function safeExt(filename: string, allowed: readonly string[]) {
  const ext = path.extname(filename).replace(".", "").toLowerCase();
  if (!allowed.includes(ext)) return null;
  return ext;
}

export async function put(
  folder: "models" | "images" | "species" | "videos",
  file: File,
  allowed: readonly string[],
  maxBytes: number,
): Promise<StoredFile> {
  const ext = safeExt(file.name, allowed);
  if (!ext) {
    throw new Error(`Unsupported file type. Allowed: ${allowed.join(", ")}.`);
  }
  if (file.size > maxBytes) {
    throw new Error(`File is too large (max ${Math.round(maxBytes / 1024 / 1024)} MB).`);
  }
  const buf = Buffer.from(await file.arrayBuffer());
  return writeSomewhere(storageKey(folder, ext), buf, ext);
}

/** Stores raw bytes we fetched ourselves (e.g. a chosen Commons photo). */
export async function putBytes(
  folder: "models" | "images" | "species" | "videos",
  bytes: Buffer,
  ext: string,
  maxBytes: number,
): Promise<StoredFile> {
  const clean = ext.replace(".", "").toLowerCase();
  if (bytes.length > maxBytes) {
    throw new Error(`File is too large (max ${Math.round(maxBytes / 1024 / 1024)} MB).`);
  }
  return writeSomewhere(storageKey(folder, clean), bytes, clean);
}

export const CONTENT_TYPES: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  avif: "image/avif",
  svg: "image/svg+xml",
};
