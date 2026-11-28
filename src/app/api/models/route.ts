import { db } from "@/lib/db";
import { requireRole, HttpError, jsonError } from "@/lib/guard";
import { modelSubmitSchema, fieldErrors } from "@/lib/validation";

/** Submit an uploaded 3D asset against a species. Lands in the moderation queue. */
export async function POST(req: Request) {
  try {
    const session = await requireRole("STUDENT", "TEACHER", "MENTOR", "ADMIN");
    const parsed = modelSubmitSchema.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(422, "Please check the form.", fieldErrors(parsed.error));
    const d = parsed.data;

    const species = await db.species.findUnique({ where: { id: d.speciesId } });
    if (!species) throw new HttpError(404, "That species is not in the dex.");

    const model = await db.model3D.create({
      data: {
        speciesId: d.speciesId,
        title: d.title,
        url: d.url,
        format: d.format,
        fileSize: d.fileSize,
        scale: d.scale,
        credit: d.credit || null,
        notes: d.notes || null,
        uploaderId: session.uid,
        // a curator's own upload is live immediately; everyone else waits for review
        status: session.role === "ADMIN" ? "APPROVED" : "PENDING",
      },
    });
    await db.auditLog.create({
      data: { actorId: session.uid, action: "MODEL_SUBMITTED", entity: "Model3D", entityId: model.id, detail: d.title },
    });
    return Response.json({ model }, { status: 201 });
  } catch (e) {
    return jsonError(e);
  }
}

export async function GET() {
  try {
    const session = await requireRole("STUDENT", "TEACHER", "MENTOR", "ADMIN", "SCHOOL");
    const where = session.role === "ADMIN" ? {} : { uploaderId: session.uid };
    const models = await db.model3D.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { species: { select: { commonName: true, slug: true, dexNumber: true } } },
    });
    return Response.json({ models });
  } catch (e) {
    return jsonError(e);
  }
}
