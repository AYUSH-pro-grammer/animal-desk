import { requireRole, HttpError, jsonError } from "@/lib/guard";
import { commitImport, previewImport } from "@/lib/services/import";

/**
 * Bulk CSV import.
 *
 *   mode=preview (default)  parse -> validate -> map, writing nothing
 *   mode=commit             re-validate the accepted rows and apply them together
 *
 * Older callers that POST a file with no mode still get the previous
 * `{ created, updated, rejected, errors }` shape, but must now pass
 * mode=commit to write. Preview-by-default is the safe side of that change.
 */
export async function POST(req: Request) {
  try {
    const session = await requireRole("ADMIN");
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(422, "Attach a CSV file.");

    const text = await file.text();
    if (!text.trim()) throw new HttpError(422, "That file is empty.");

    const mode = String(form.get("mode") ?? "preview");
    if (mode !== "preview" && mode !== "commit") {
      throw new HttpError(422, "mode must be 'preview' or 'commit'.");
    }

    if (mode === "preview") {
      const preview = await previewImport(text);
      if (!preview.rows.length) throw new HttpError(422, "That CSV has no data rows.");
      return Response.json({ mode, ...preview });
    }

    const result = await commitImport(text, session.uid);
    return Response.json({
      mode,
      created: result.created,
      updated: result.updated,
      rejected: result.rejected,
      errors: result.preview.rows
        .filter((r) => r.action === "reject")
        .slice(0, 25)
        .map((r) => ({
          row: r.line,
          issues: Object.fromEntries(r.issues.map((i) => [i.field, i.message])),
        })),
    });
  } catch (e) {
    return jsonError(e);
  }
}

export const runtime = "nodejs";
