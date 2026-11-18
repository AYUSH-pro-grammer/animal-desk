import { requireRole, HttpError, jsonError } from "@/lib/guard";
import { speciesFormSchema, fieldErrors } from "@/lib/validation";
import { updateSpecies } from "@/lib/services/curator";
import { getSpeciesForEdit } from "@/lib/services/curator";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireRole("ADMIN");
    const { id } = await params;
    const species = await getSpeciesForEdit(id);
    if (!species) throw new HttpError(404, "That species no longer exists.");
    return Response.json({ species });
  } catch (e) {
    return jsonError(e);
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRole("ADMIN");
    const { id } = await params;
    const parsed = speciesFormSchema.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(422, "Please fix the highlighted fields.", fieldErrors(parsed.error));
    const species = await updateSpecies(id, parsed.data, session.uid);
    return Response.json({ species });
  } catch (e) {
    return jsonError(e);
  }
}
