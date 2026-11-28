import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { requireRole, HttpError, jsonError } from "@/lib/guard";
import { createTeacherSchema, fieldErrors } from "@/lib/validation";

async function ownSchool(uid: string) {
  const school = await db.school.findUnique({
    where: { ownerId: uid },
    include: { _count: { select: { members: true } } },
  });
  if (!school) throw new HttpError(404, "No school is attached to this account.");
  return school;
}

export async function GET() {
  try {
    const session = await requireRole("SCHOOL");
    const school = await ownSchool(session.uid);
    const teachers = await db.user.findMany({
      where: { schoolId: school.id, role: "TEACHER" },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, email: true, active: true, createdAt: true, _count: { select: { models: true } } },
    });
    return Response.json({
      school: { id: school.id, name: school.name, status: school.status, teacherLimit: school.teacherLimit },
      teachers,
      seatsUsed: teachers.length,
      seatsLeft: Math.max(0, school.teacherLimit - teachers.length),
    });
  } catch (e) {
    return jsonError(e);
  }
}

/** Seat limit is enforced here, server-side, on every create. */
export async function POST(req: Request) {
  try {
    const session = await requireRole("SCHOOL");
    const school = await ownSchool(session.uid);

    if (school.status !== "APPROVED") {
      throw new HttpError(403, "Your school is still awaiting curator approval, so teacher accounts cannot be created yet.");
    }

    const parsed = createTeacherSchema.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(422, "Please check the form.", fieldErrors(parsed.error));

    const used = await db.user.count({ where: { schoolId: school.id, role: "TEACHER" } });
    if (used >= school.teacherLimit) {
      throw new HttpError(409, `All ${school.teacherLimit} teacher seats are in use. Ask a curator to raise the limit.`);
    }

    const existing = await db.user.findUnique({ where: { email: parsed.data.email } });
    if (existing) throw new HttpError(409, "An account with that email already exists.");

    const teacher = await db.user.create({
      data: {
        email: parsed.data.email,
        name: parsed.data.name,
        role: "TEACHER",
        passwordHash: await bcrypt.hash(parsed.data.password, 10),
        schoolId: school.id,
      },
      select: { id: true, name: true, email: true, createdAt: true },
    });
    await db.auditLog.create({
      data: { actorId: session.uid, action: "TEACHER_CREATED", entity: "User", entityId: teacher.id, detail: `${teacher.name} @ ${school.name}` },
    });
    return Response.json({ teacher, seatsLeft: school.teacherLimit - used - 1 }, { status: 201 });
  } catch (e) {
    return jsonError(e);
  }
}
