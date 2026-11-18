import { requireRole, HttpError, jsonError } from "@/lib/guard";
import { searchTaxa, TaxaUnavailable } from "@/lib/services/taxa";
import { db } from "@/lib/db";

/** Paged search over every animal the provider knows, for curators. */
export async function GET(req: Request) {
  try {
    await requireRole("ADMIN");
    const params = new URL(req.url).searchParams;
    const q = params.get("q")?.trim() ?? "";
    const page = Math.min(Math.max(Number(params.get("page") ?? 1) || 1, 1), 100);
    if (q.length < 2) throw new HttpError(422, "Type at least two characters.");

    try {
      const { results, hasMore, total } = await searchTaxa(q, { page });

      // mark the ones already in the catalogue so nothing is added twice
      const existing = results.length
        ? await db.species.findMany({
            where: { scientificName: { in: results.map((r) => r.scientificName) } },
            select: { scientificName: true, slug: true, published: true },
          })
        : [];
      const have = new Map(existing.map((e) => [e.scientificName.toLowerCase(), e]));

      return Response.json({
        results: results.map((r) => ({
          ...r,
          inCatalogue: have.get(r.scientificName.toLowerCase()) ?? null,
        })),
        page,
        hasMore,
        total,
      });
    } catch (e) {
      if (e instanceof TaxaUnavailable) {
        return Response.json(
          { results: [], page, hasMore: false, total: 0, providerError: e.message },
          { status: 200 },
        );
      }
      throw e;
    }
  } catch (e) {
    return jsonError(e);
  }
}

export const runtime = "nodejs";
