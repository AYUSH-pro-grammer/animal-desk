import { db } from "@/lib/db";
import { requireUser, jsonError, HttpError } from "@/lib/guard";

export async function POST(req: Request) {
  try {
    const session = await requireUser();
    const { speciesId } = await req.json();
    if (typeof speciesId !== "string") throw new HttpError(422, "Missing species.");
    const existing = await db.favorite.findUnique({
      where: { userId_speciesId: { userId: session.uid, speciesId } },
    });
    if (existing) {
      await db.favorite.delete({ where: { id: existing.id } });
      return Response.json({ favorited: false });
    }
    await db.favorite.create({ data: { userId: session.uid, speciesId } });
    return Response.json({ favorited: true });
  } catch (e) {
    return jsonError(e);
  }
}
