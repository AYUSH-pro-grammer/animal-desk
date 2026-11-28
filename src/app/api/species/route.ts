import { speciesQuerySchema, fieldErrors } from "@/lib/validation";
import { searchSpecies } from "@/lib/services/species";
import { HttpError, jsonError } from "@/lib/guard";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const raw = Object.fromEntries(url.searchParams.entries());
    const cleaned = Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== "" && v !== "all"));
    const parsed = speciesQuerySchema.safeParse(cleaned);
    if (!parsed.success) throw new HttpError(422, "Bad query.", fieldErrors(parsed.error));
    return Response.json(await searchSpecies(parsed.data));
  } catch (e) {
    return jsonError(e);
  }
}
