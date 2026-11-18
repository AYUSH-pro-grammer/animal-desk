import { requireRole, jsonError, HttpError } from "@/lib/guard";
import { CommonsUnavailable, searchCommons } from "@/lib/services/commons";

/** Curator-triggered lookup. Never runs on a public page load. */
export async function GET(req: Request) {
  try {
    await requireRole("ADMIN");
    const term = new URL(req.url).searchParams.get("q")?.trim() ?? "";
    if (term.length < 3) throw new HttpError(422, "Enter at least three characters to search.");
    try {
      const candidates = await searchCommons(term, 5);
      return Response.json({ candidates, term });
    } catch (e) {
      if (e instanceof CommonsUnavailable) {
        // a provider failure must never block the curator — manual upload stays open
        return Response.json({ candidates: [], term, providerError: e.message }, { status: 200 });
      }
      throw e;
    }
  } catch (e) {
    return jsonError(e);
  }
}

export const runtime = "nodejs";
