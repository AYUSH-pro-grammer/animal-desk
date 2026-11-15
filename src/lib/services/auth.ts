import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/guard";
import { uniqueSlug } from "@/lib/slug";
import type { z } from "zod";
import type { registerSchema } from "@/lib/validation";
import type { SessionPayload } from "@/lib/session";

type RegisterInput = z.infer<typeof registerSchema>;

export async function registerUser(input: RegisterInput): Promise<SessionPayload> {
  const existing = await db.user.findUnique({ where: { email: input.email } });
  if (existing) throw new HttpError(409, "An account with that email already exists.");

  const passwordHash = await bcrypt.hash(input.password, 10);

  if (input.kind === "student") {
    const user = await db.user.create({
      data: { email: input.email, name: input.name, role: "STUDENT", passwordHash },
    });
    return toSession(user);
  }

  if (input.kind === "school") {
    const slug = await uniqueSlug(input.schoolName, async (s) =>
      Boolean(await db.school.findUnique({ where: { slug: s } })),
    );
    const user = await db.user.create({
      data: { email: input.email, name: input.name, role: "SCHOOL", passwordHash },
    });
    const school = await db.school.create({
      data: {
        name: input.schoolName,
        slug,
        city: input.city || null,
        country: input.country || null,
        website: input.website || null,
        about: input.about || null,
        status: "PENDING",
        ownerId: user.id,
      },
    });
    const updated = await db.user.update({ where: { id: user.id }, data: { schoolId: school.id } });
    await db.auditLog.create({
      data: { actorId: user.id, action: "SCHOOL_APPLIED", entity: "School", entityId: school.id, detail: school.name },
    });
    return toSession(updated);
  }

  // mentor — no school, needs direct admin approval
  const user = await db.user.create({
    data: { email: input.email, name: input.name, role: "MENTOR", passwordHash },
  });
  await db.mentorApplication.create({
    data: {
      userId: user.id,
      headline: input.headline,
      bio: input.bio,
      expertise: input.expertise,
      experience: input.experience || null,
      website: input.website || null,
      linkedin: input.linkedin || null,
      motivation: input.motivation || null,
      status: "PENDING",
    },
  });
  await db.auditLog.create({
    data: { actorId: user.id, action: "MENTOR_APPLIED", entity: "User", entityId: user.id, detail: input.headline },
  });
  return toSession(user);
}

export async function loginUser(email: string, password: string): Promise<SessionPayload> {
  const user = await db.user.findUnique({ where: { email } });
  if (!user) throw new HttpError(401, "Email or password is incorrect.");
  if (!user.passwordHash) {
    // a Google-only account has no password to compare against
    throw new HttpError(401, "This account signs in with Google. Use the Google button instead.");
  }
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw new HttpError(401, "Email or password is incorrect.");
  if (!user.active) throw new HttpError(403, "This account has been deactivated.");
  return toSession(user);
}

function toSession(u: { id: string; email: string; name: string; role: string; schoolId: string | null }): SessionPayload {
  return { uid: u.id, email: u.email, name: u.name, role: u.role as SessionPayload["role"], schoolId: u.schoolId };
}
