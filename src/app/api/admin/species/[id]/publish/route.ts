import { requireRole, HttpError, jsonError } from "@/lib/guard";
import { setPublished } from "@/lib/services/curator";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRole("ADMIN");
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    if (typeof body.published !== "boolean") {
      throw new HttpError(422, "Say whether this should be published.");
    }
    const species = await setPublished(id, body.published, session.uid);
    return Response.json({ species });
  } catch (e) {
    return jsonError(e);
  }
}
