/**
 * Pluggable media storage.
 *
 * The deck specifies Cloudinary; for the MVP we write to a local `uploads/`* directory served by `/api/files/[...path]`. Swapping to Cloudinary (or
 * Supabase Storage) means replacing `put()` here and nothing else.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

/**
 * Media root. Override with UPLOADS_DIR so a sandbox run never writes into the
 * working uploads directory (and so a deploy can point at a persistent disk).
 */
export const UPLOAD_ROOT = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(process.cwd(), "uploads");

export type StoredFile = { url: string; relPath: string; size: number };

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
  const dir = path.join(UPLOAD_ROOT, folder);
  await mkdir(dir, { recursive: true });
  const key = `${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.${ext}`;
  const buf = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(dir, key), buf);
  const relPath = `${folder}/${key}`;
  return { url: `/api/files/${relPath}`, relPath, size: buf.length };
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
  const dir = path.join(UPLOAD_ROOT, folder);
  await mkdir(dir, { recursive: true });
  const key = `${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.${clean}`;
  await writeFile(path.join(dir, key), bytes);
  const relPath = `${folder}/${key}`;
  return { url: `/api/files/${relPath}`, relPath, size: bytes.length };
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
