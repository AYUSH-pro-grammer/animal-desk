import { db } from "@/lib/db";
import { requireUser, HttpError, jsonError } from "@/lib/guard";
import { addComment } from "@/lib/services/videos";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const session = await requireUser();
    const { slug } = await params;
    const video = await db.video.findUnique({
      where: { slug },
      select: { id: true, published: true },
    });
    if (!video?.published) throw new HttpError(404, "That video is not available.");

    const { body } = (await req.json()) as { body?: string };
    const comment = await addComment(video.id, session.uid, String(body ?? ""));
    return Response.json(comment, { status: 201 });
  } catch (e) {
    return jsonError(e);
  }
}

export const runtime = "nodejs";
