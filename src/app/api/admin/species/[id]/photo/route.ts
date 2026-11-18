import { db } from "@/lib/db";
import { requireRole, HttpError, jsonError } from "@/lib/guard";
import { putBytes, put } from "@/lib/storage";
import { IMAGE_FORMATS, MAX_IMAGE_BYTES } from "@/lib/constants";
import { buildCredit, licenseIsUsable } from "@/lib/services/commons";

/** We only ever fetch bytes back from Wikimedia's own hosts. */
const ALLOWED_HOSTS = new Set([
  "upload.wikimedia.org",
  "thumb.wikimedia.org",
  "commons.wikimedia.org",
  "maps.wikimedia.org",
]);

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

async function attach(speciesId: string, media: { id: string }) {
  await db.species.update({ where: { id: speciesId }, data: { heroMediaId: media.id } });
}

/**
 * POST with JSON  -> store a chosen Wikimedia Commons candidate
 * POST with form  -> store a manual upload plus its credit fields
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRole("ADMIN");
    const { id } = await params;
    const species = await db.species.findUnique({ where: { id }, select: { id: true } });
    if (!species) throw new HttpError(404, "That species no longer exists.");

    const contentType = req.headers.get("content-type") ?? "";

    /* ---------- manual upload ---------- */
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File) || file.size === 0) throw new HttpError(422, "Choose an image to upload.");
      const creator = String(form.get("creator") ?? "").trim();
      const licenseName = String(form.get("licenseName") ?? "").trim();
      if (!creator) throw new HttpError(422, "Say who made this photograph.", { creator: "Required." });
      if (!licenseName) {
        throw new HttpError(422, "Record the licence this photograph is used under.", {
          licenseName: "Required.",
        });
      }

      let stored;
      try {
        stored = await put("species", file, IMAGE_FORMATS, MAX_IMAGE_BYTES);
      } catch (err) {
        throw new HttpError(422, err instanceof Error ? err.message : "Upload rejected.");
      }

      const workTitle = String(form.get("workTitle") ?? "").trim() || file.name;
      const media = await db.speciesMedia.create({
        data: {
          speciesId: id,
          kind: "IMAGE",
          url: stored.url,
          status: "APPROVED",
          provider: "upload",
          uploaderId: session.uid,
          creator,
          workTitle,
          licenseName,
          licenseUrl: String(form.get("licenseUrl") ?? "").trim() || null,
          sourcePage: String(form.get("sourcePage") ?? "").trim() || null,
          modificationNote: String(form.get("modificationNote") ?? "").trim() || null,
          credit: buildCredit({ workTitle, creator, licenseName }).replace(", via Wikimedia Commons", ""),
        },
      });
      await attach(id, media);
      await db.auditLog.create({
        data: { actorId: session.uid, action: "PHOTO_UPLOADED", entity: "Species", entityId: id, detail: workTitle },
      });
      return Response.json({ media }, { status: 201 });
    }

    /* ---------- chosen Commons candidate ---------- */
    const body = await req.json();
    const sourceUrl: string = String(body.fullUrl ?? body.thumbUrl ?? "");
    if (!sourceUrl) throw new HttpError(422, "That candidate has no image URL.");

    let parsed: URL;
    try {
      parsed = new URL(sourceUrl);
    } catch {
      throw new HttpError(422, "That image URL is not valid.");
    }
    if (parsed.protocol !== "https:" || !ALLOWED_HOSTS.has(parsed.hostname)) {
      throw new HttpError(422, "Images can only be fetched from Wikimedia Commons.");
    }
    if (!licenseIsUsable(body.licenseName ?? null)) {
      throw new HttpError(422, "That licence is not one this release can display terms for.");
    }

    let res: Response;
    try {
      res = await fetch(parsed, {
        headers: {
          "User-Agent":
            "VirtualZoo-Classroom-Catalogue/1.0 (educational species catalogue; Commons API client)",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new HttpError(
        502,
        "Could not download that image from Commons. Try another candidate or upload the file yourself.",
      );
    }
    if (!res.ok) throw new HttpError(502, `Commons returned ${res.status} for that image.`);

    const mime = (res.headers.get("content-type") ?? "").split(";")[0].trim();
    const ext = EXT_BY_MIME[mime];
    if (!ext) throw new HttpError(422, `Commons sent an unsupported image type (${mime || "unknown"}).`);

    const bytes = Buffer.from(await res.arrayBuffer());
    let stored;
    try {
      stored = await putBytes("species", bytes, ext, MAX_IMAGE_BYTES);
    } catch (err) {
      throw new HttpError(422, err instanceof Error ? err.message : "Could not store that image.");
    }

    const workTitle = String(body.title ?? "").trim() || null;
    const creator = String(body.creator ?? "").trim() || null;
    const licenseName = String(body.licenseName ?? "").trim() || null;

    const media = await db.speciesMedia.create({
      data: {
        speciesId: id,
        kind: "IMAGE",
        url: stored.url,
        status: "APPROVED",
        provider: "wikimedia",
        uploaderId: session.uid,
        creator,
        workTitle,
        licenseName,
        licenseUrl: String(body.licenseUrl ?? "").trim() || null,
        sourcePage: String(body.descriptionUrl ?? "").trim() || null,
        modificationNote: "Resized for display.",
        width: typeof body.width === "number" ? body.width : null,
        height: typeof body.height === "number" ? body.height : null,
        credit: buildCredit({ workTitle, creator, licenseName }),
      },
    });
    await attach(id, media);
    await db.auditLog.create({
      data: {
        actorId: session.uid,
        action: "PHOTO_SELECTED",
        entity: "Species",
        entityId: id,
        detail: `${workTitle ?? "Commons photo"} (${licenseName ?? "unknown licence"})`,
      },
    });
    return Response.json({ media }, { status: 201 });
  } catch (e) {
    return jsonError(e);
  }
}

/** Detach the hero photo. The file and its credit row are kept. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRole("ADMIN");
    const { id } = await params;
    await db.species.update({ where: { id }, data: { heroMediaId: null, heroImageUrl: null } });
    await db.auditLog.create({
      data: { actorId: session.uid, action: "PHOTO_REMOVED", entity: "Species", entityId: id, detail: null },
    });
    return Response.json({ ok: true });
  } catch (e) {
    return jsonError(e);
  }
}

export const runtime = "nodejs";
