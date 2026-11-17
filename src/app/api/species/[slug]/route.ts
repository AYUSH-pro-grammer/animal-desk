import { getSpeciesBySlug } from "@/lib/services/species";
import { getCurrentUser } from "@/lib/current-user";
import { HttpError, jsonError } from "@/lib/guard";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    // drafts are curator-only, here exactly as on the page
    const session = await getCurrentUser();
    const includeDrafts = session?.role === "ADMIN";
    const species = await getSpeciesBySlug(slug, { includeDrafts });
    if (!species) throw new HttpError(404, "No dex entry with that name.");
    return Response.json({ species });
  } catch (e) {
    return jsonError(e);
  }
}
