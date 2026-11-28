import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { CONTENT_TYPES, UPLOAD_ROOT } from "@/lib/storage";
import { Readable } from "node:stream";

/**
 * Serves uploaded media. Replaced by a CDN URL once Cloudinary is wired in.
 *
 * Range requests are honoured because a <video> element needs them: without a
 * 206 the browser has to download the whole file before it can seek, and
 * Safari refuses to play at all.
 */
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await params;
  const rel = segments.join("/");
  const resolved = path.resolve(UPLOAD_ROOT, rel);

  // path traversal guard
  if (!resolved.startsWith(path.resolve(UPLOAD_ROOT) + path.sep)) {
    return new Response("Not found", { status: 404 });
  }

  let info;
  try {
    info = await stat(resolved);
    if (!info.isFile()) return new Response("Not found", { status: 404 });
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const ext = path.extname(resolved).replace(".", "").toLowerCase();
  const type = CONTENT_TYPES[ext] ?? "application/octet-stream";
  const base = {
    "Content-Type": type,
    "Cache-Control": "public, max-age=31536000, immutable",
    "Accept-Ranges": "bytes",
  };

  const range = req.headers.get("range");
  const match = range?.match(/^bytes=(\d*)-(\d*)$/);

  if (match) {
    const size = info.size;
    // an open-ended suffix range ("bytes=-500") asks for the last N bytes
    const hasStart = match[1] !== "";
    let start = hasStart ? Number(match[1]) : size - Number(match[2] || 0);
    let end = hasStart ? (match[2] ? Number(match[2]) : size - 1) : size - 1;

    start = Math.max(0, start);
    end = Math.min(end, size - 1);

    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) {
      return new Response("Range not satisfiable", {
        status: 416,
        headers: { "Content-Range": `bytes */${size}` },
      });
    }

    const stream = Readable.toWeb(
      createReadStream(resolved, { start, end }),
    ) as ReadableStream;

    return new Response(stream, {
      status: 206,
      headers: {
        ...base,
        "Content-Range": `bytes ${start}-${end}/${size}`,
        "Content-Length": String(end - start + 1),
      },
    });
  }

  const stream = Readable.toWeb(createReadStream(resolved)) as ReadableStream;
  return new Response(stream, {
    headers: { ...base, "Content-Length": String(info.size) },
  });
}

export const runtime = "nodejs";
