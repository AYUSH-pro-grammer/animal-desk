import { requireRole, HttpError, jsonError } from "@/lib/guard";
import { put } from "@/lib/storage";
import { createVideo } from "@/lib/services/videos";
import {
  IMAGE_FORMATS,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  VIDEO_FORMATS,
} from "@/lib/constants";

/** Upload a lesson. The poster frame is optional; the browser can send one. */
export async function POST(req: Request) {
  try {
    const session = await requireRole("MENTOR", "TEACHER", "ADMIN");
    const form = await req.formData();

    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      throw new HttpError(422, "Choose a video file to upload.");
    }

    let stored;
    try {
      stored = await put("videos", file, VIDEO_FORMATS, MAX_VIDEO_BYTES);
    } catch (err) {
      throw new HttpError(422, err instanceof Error ? err.message : "Upload rejected.");
    }

    // a poster is nice to have; a failure here must not lose the video
    let posterUrl: string | null = null;
    const poster = form.get("poster");
    if (poster instanceof File && poster.size > 0) {
      try {
        posterUrl = (await put("images", poster, IMAGE_FORMATS, MAX_IMAGE_BYTES)).url;
      } catch {
        posterUrl = null;
      }
    }

    const duration = Number(form.get("durationSec"));

    const video = await createVideo({
      title: String(form.get("title") ?? ""),
      description: (form.get("description") as string) ?? null,
      topic: (form.get("topic") as string) ?? null,
      speciesId: (form.get("speciesId") as string) || null,
      fileUrl: stored.url,
      posterUrl,
      durationSec: Number.isFinite(duration) && duration > 0 ? Math.round(duration) : null,
      sizeBytes: stored.size,
      authorId: session.uid,
      authorRole: session.role,
    });

    return Response.json(video, { status: 201 });
  } catch (e) {
    return jsonError(e);
  }
}

export const runtime = "nodejs";
