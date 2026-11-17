import { db } from "@/lib/db";
import { HttpError } from "@/lib/guard";

type Decision = "APPROVED" | "REJECTED";

export async function reviewSchool(actorId: string, schoolId: string, decision: Decision, note?: string) {
  const school = await db.school.findUnique({ where: { id: schoolId } });
  if (!school) throw new HttpError(404, "School not found.");
  if (school.status !== "PENDING") throw new HttpError(409, `This application was already ${school.status.toLowerCase()}.`);

  const updated = await db.school.update({
    where: { id: schoolId },
    data: { status: decision, reviewNote: note || null, reviewedAt: new Date() },
  });
  await db.user.update({ where: { id: school.ownerId }, data: { active: decision === "APPROVED" } });
  await db.auditLog.create({
    data: { actorId, action: `SCHOOL_${decision}`, entity: "School", entityId: schoolId, detail: note || school.name },
  });
  return updated;
}

export async function reviewMentor(actorId: string, applicationId: string, decision: Decision, note?: string) {
  const app = await db.mentorApplication.findUnique({ where: { id: applicationId }, include: { user: true } });
  if (!app) throw new HttpError(404, "Application not found.");
  if (app.status !== "PENDING") throw new HttpError(409, `This application was already ${app.status.toLowerCase()}.`);

  const updated = await db.mentorApplication.update({
    where: { id: applicationId },
    data: { status: decision, reviewNote: note || null, reviewedAt: new Date() },
  });

  if (decision === "APPROVED") {
    await db.mentorProfile.upsert({
      where: { userId: app.userId },
      create: {
        userId: app.userId,
        headline: app.headline,
        bio: app.bio,
        expertise: app.expertise,
        website: app.website,
        linkedin: app.linkedin,
      },
      update: { headline: app.headline, bio: app.bio, expertise: app.expertise, visible: true },
    });
  } else {
    await db.mentorProfile.deleteMany({ where: { userId: app.userId } });
  }

  await db.auditLog.create({
    data: { actorId, action: `MENTOR_${decision}`, entity: "MentorApplication", entityId: applicationId, detail: note || app.user.name },
  });
  return updated;
}

export async function reviewModel(actorId: string, modelId: string, decision: Decision, note?: string) {
  const model = await db.model3D.findUnique({ where: { id: modelId } });
  if (!model) throw new HttpError(404, "Model not found.");
  if (model.status !== "PENDING") throw new HttpError(409, `This upload was already ${model.status.toLowerCase()}.`);

  const updated = await db.model3D.update({
    where: { id: modelId },
    data: { status: decision, reviewNote: note || null, reviewedAt: new Date() },
  });
  await db.auditLog.create({
    data: { actorId, action: `MODEL_${decision}`, entity: "Model3D", entityId: modelId, detail: note || model.title },
  });
  return updated;
}

export async function moderationQueue() {
  const [schools, mentors, models, sightings, recent] = await Promise.all([
    db.school.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: { owner: { select: { name: true, email: true } } },
    }),
    db.mentorApplication.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: { user: { select: { name: true, email: true } } },
    }),
    db.model3D.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: {
        uploader: { select: { name: true, role: true, email: true } },
        species: { select: { commonName: true, slug: true, dexNumber: true } },
      },
    }),
    db.sighting.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: {
        user: { select: { name: true, role: true } },
        species: { select: { commonName: true, slug: true, dexNumber: true } },
      },
    }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 12, include: { actor: { select: { name: true } } } }),
  ]);
  return { schools, mentors, models, sightings, recent };
}
