import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { CONTENT_TYPES, UPLOAD_ROOT } from "@/lib/storage";
import { Readable } from "node:stream";

/** Serves uploaded media. Replaced by a CDN URL once Cloudinary is wired in. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await params;
  const rel = segments.join("/");
  const resolved = path.resolve(UPLOAD_ROOT, rel);

  // path traversal guard
  if (!resolved.startsWith(path.resolve(UPLOAD_ROOT) + path.sep)) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const info = await stat(resolved);
    if (!info.isFile()) return new Response("Not found", { status: 404 });
    const ext = path.extname(resolved).replace(".", "").toLowerCase();
    const stream = Readable.toWeb(createReadStream(resolved)) as ReadableStream;
    return new Response(stream, {
      headers: {
        "Content-Type": CONTENT_TYPES[ext] ?? "application/octet-stream",
        "Content-Length": String(info.size),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
