import { db } from "@/lib/db";
import { requireUser, HttpError, jsonError } from "@/lib/guard";
import { put } from "@/lib/storage";
import { IMAGE_FORMATS, MAX_IMAGE_BYTES } from "@/lib/constants";

/** Post your own photo of this animal. Goes to a curator before it appears. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const session = await requireUser();
    const { slug } = await params;

    const species = await db.species.findUnique({
      where: { slug },
      select: { id: true, published: true, commonName: true },
    });
    if (!species?.published) throw new HttpError(404, "No dex entry with that name.");

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      throw new HttpError(422, "Choose a photo to share.");
    }

    const recent = await db.sighting.count({
      where: { userId: session.uid, createdAt: { gt: new Date(Date.now() - 60 * 60 * 1000) } },
    });
    if (recent >= 10) {
      throw new HttpError(429, "That is a lot of photos in one hour. Try again later.");
    }

    let stored;
    try {
      stored = await put("images", file, IMAGE_FORMATS, MAX_IMAGE_BYTES);
    } catch (err) {
      throw new HttpError(422, err instanceof Error ? err.message : "That image was rejected.");
    }

    const sighting = await db.sighting.create({
      data: {
        speciesId: species.id,
        userId: session.uid,
        imageUrl: stored.url,
        note: String(form.get("note") ?? "").trim().slice(0, 400) || null,
        place: String(form.get("place") ?? "").trim().slice(0, 120) || null,
        // a curator's own post is live immediately; everyone else waits
        status: session.role === "ADMIN" ? "APPROVED" : "PENDING",
      },
    });
    await db.auditLog.create({
      data: {
        actorId: session.uid, action: "SIGHTING_POSTED", entity: "Sighting",
        entityId: sighting.id, detail: species.commonName,
      },
    });
    return Response.json({ sighting }, { status: 201 });
  } catch (e) {
    return jsonError(e);
  }
}

export const runtime = "nodejs";
