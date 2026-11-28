import { requireUser, jsonError } from "@/lib/guard";
import { setCommentHidden } from "@/lib/services/videos";

/** Hide a comment, or restore one. Curators, and a mentor on their own lesson. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireUser();
    const { id } = await params;
    const { hidden } = (await req.json()) as { hidden?: boolean };
    return Response.json(
      await setCommentHidden({ id: session.uid, role: session.role }, id, hidden !== false),
    );
  } catch (e) {
    return jsonError(e);
  }
}

export const runtime = "nodejs";
