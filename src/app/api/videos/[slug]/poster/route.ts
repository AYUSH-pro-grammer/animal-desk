import { db } from "@/lib/db";
import { requireUser, HttpError, jsonError } from "@/lib/guard";
import { put } from "@/lib/storage";
import { IMAGE_FORMATS, MAX_IMAGE_BYTES } from "@/lib/constants";

/**
 * Replace a lesson's thumbnail.
 *
 * The uploader captures a frame from the video, which is a reasonable default
 * and rarely the frame anyone would choose. A mentor can swap in their own
 * picture here without re-uploading the video.
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const session = await requireUser();
    const { slug } = await params;

    const video = await db.video.findUnique({
      where: { slug },
      select: { id: true, authorId: true },
    });
    if (!video) throw new HttpError(404, "That lesson no longer exists.");
    if (session.role !== "ADMIN" && video.authorId !== session.uid) {
      throw new HttpError(403, "Only a curator or the mentor who posted it can do that.");
    }

    const form = await req.formData();
    const file = form.get("poster");
    if (!(file instanceof File) || file.size === 0) {
      throw new HttpError(422, "Choose an image.");
    }

    let stored;
    try {
      stored = await put("images", file, IMAGE_FORMATS, MAX_IMAGE_BYTES);
    } catch (err) {
      throw new HttpError(422, err instanceof Error ? err.message : "Upload rejected.");
    }

    await db.video.update({ where: { id: video.id }, data: { posterUrl: stored.url } });
    return Response.json({ posterUrl: stored.url });
  } catch (e) {
    return jsonError(e);
  }
}

export const runtime = "nodejs";
