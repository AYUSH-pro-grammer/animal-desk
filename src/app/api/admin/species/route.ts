import { requireRole, HttpError, jsonError } from "@/lib/guard";
import { speciesFormSchema, fieldErrors } from "@/lib/validation";
import { createSpecies, listCuratorSpecies } from "@/lib/services/curator";

export async function GET(req: Request) {
  try {
    await requireRole("ADMIN");
    const url = new URL(req.url);
    const status = url.searchParams.get("status");
    return Response.json(
      await listCuratorSpecies({
        q: url.searchParams.get("q") ?? "",
        status: status === "draft" || status === "published" ? status : "all",
        page: Number(url.searchParams.get("page") ?? 1) || 1,
      }),
    );
  } catch (e) {
    return jsonError(e);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireRole("ADMIN");
    const parsed = speciesFormSchema.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(422, "Please fix the highlighted fields.", fieldErrors(parsed.error));
    const species = await createSpecies(parsed.data, session.uid);
    return Response.json({ species }, { status: 201 });
  } catch (e) {
    return jsonError(e);
  }
}
