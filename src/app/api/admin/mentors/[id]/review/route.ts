import { requireRole, HttpError, jsonError } from "@/lib/guard";
import { reviewSchema, fieldErrors } from "@/lib/validation";
import { reviewMentor } from "@/lib/services/moderation";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRole("ADMIN");
    const { id } = await params;
    const parsed = reviewSchema.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(422, "Pick approve or reject.", fieldErrors(parsed.error));
    const result = await reviewMentor(session.uid, id, parsed.data.decision, parsed.data.note || undefined);
    return Response.json({ result });
  } catch (e) {
    return jsonError(e);
  }
}
