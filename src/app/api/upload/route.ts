import { requireRole, HttpError, jsonError } from "@/lib/guard";
import { put } from "@/lib/storage";
import { IMAGE_FORMATS, MAX_IMAGE_BYTES, MAX_MODEL_BYTES, MODEL_FORMATS } from "@/lib/constants";

/** Stage 5 of the pipeline: media. Students, teachers, mentors and admins may upload. */
export async function POST(req: Request) {
  try {
    await requireRole("STUDENT", "TEACHER", "MENTOR", "ADMIN", "SCHOOL");
    const form = await req.formData();
    const file = form.get("file");
    const kind = String(form.get("kind") ?? "model");
    if (!(file instanceof File) || file.size === 0) {
      throw new HttpError(422, "Choose a file to upload.");
    }
    try {
      const stored =
        kind === "image"
          ? await put("images", file, IMAGE_FORMATS, MAX_IMAGE_BYTES)
          : await put("models", file, MODEL_FORMATS, MAX_MODEL_BYTES);
      return Response.json({ ...stored, originalName: file.name }, { status: 201 });
    } catch (err) {
      throw new HttpError(422, err instanceof Error ? err.message : "Upload rejected.");
    }
  } catch (e) {
    return jsonError(e);
  }
}

export const runtime = "nodejs";
