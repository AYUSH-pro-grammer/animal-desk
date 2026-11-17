import { requireRole, jsonError } from "@/lib/guard";
import { moderationQueue } from "@/lib/services/moderation";

export async function GET() {
  try {
    await requireRole("ADMIN");
    return Response.json(await moderationQueue());
  } catch (e) {
    return jsonError(e);
  }
}
