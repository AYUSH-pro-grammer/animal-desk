import { db } from "@/lib/db";
import { requireUser, HttpError, jsonError } from "@/lib/guard";
import { toggleLike } from "@/lib/services/videos";

/** Like, or unlike if it was already liked. */
export async function POST(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const session = await requireUser();
    const { slug } = await params;
    const video = await db.video.findUnique({
      where: { slug },
      select: { id: true, published: true },
    });
    if (!video?.published) throw new HttpError(404, "That video is not available.");
    return Response.json(await toggleLike(video.id, session.uid));
  } catch (e) {
    return jsonError(e);
  }
}

export const runtime = "nodejs";
