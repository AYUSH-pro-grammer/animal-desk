import { db } from "@/lib/db";
import { requireRole, HttpError, jsonError } from "@/lib/guard";
import { reviewSchema, fieldErrors } from "@/lib/validation";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRole("ADMIN");
    const { id } = await params;
    const parsed = reviewSchema.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(422, "Pick approve or reject.", fieldErrors(parsed.error));

    const existing = await db.sighting.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "That post no longer exists.");
    if (existing.status !== "PENDING") {
      throw new HttpError(409, `This post was already ${existing.status.toLowerCase()}.`);
    }

    const sighting = await db.sighting.update({
      where: { id },
      data: {
        status: parsed.data.decision,
        reviewNote: parsed.data.note || null,
        reviewedAt: new Date(),
      },
    });
    await db.auditLog.create({
      data: {
        actorId: session.uid, action: `SIGHTING_${parsed.data.decision}`,
        entity: "Sighting", entityId: id, detail: parsed.data.note || null,
      },
    });
    return Response.json({ sighting });
  } catch (e) {
    return jsonError(e);
  }
}
