import { requireRole, HttpError, jsonError } from "@/lib/guard";
import { getFoodWeb, refreshFoodWeb } from "@/lib/services/foodweb";
import { GlobiUnavailable } from "@/lib/services/globi";
import { db } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireRole("ADMIN");
    const { id } = await params;
    return Response.json(await getFoodWeb(id, 40));
  } catch (e) {
    return jsonError(e);
  }
}

/** Curator-triggered pull from GloBI. Never runs on a public page load. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRole("ADMIN");
    const { id } = await params;
    try {
      const counts = await refreshFoodWeb(id);
      await db.auditLog.create({
        data: {
          actorId: session.uid,
          action: "FOODWEB_REFRESHED",
          entity: "Species",
          entityId: id,
          detail: `${counts.eats} prey, ${counts.eatenBy} predators`,
        },
      });
      return Response.json({ ...counts, web: await getFoodWeb(id, 40) });
    } catch (e) {
      if (e instanceof GlobiUnavailable) throw new HttpError(503, e.message);
      throw e;
    }
  } catch (e) {
    return jsonError(e);
  }
}

export const runtime = "nodejs";
