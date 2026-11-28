import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { StatusPill } from "@/components/dex-bits";
import { Alert } from "@/components/form-bits";
import { TeacherManager } from "@/components/teacher-manager";

export const metadata = { title: "Teachers" };

export default async function SchoolPage() {
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/dashboard/school");
  if (session.role !== "SCHOOL") {
    return (
      <div className="card p-10 text-center">
        <p className="text-lg font-semibold text-ink">School accounts only.</p>
        <p className="mt-2 text-sm text-muted">Teacher seats are managed by the school that owns them.</p>
      </div>
    );
  }

  const school = await db.school.findUnique({ where: { ownerId: session.uid } });
  if (!school) {
    return <Alert>No school record is attached to this account.</Alert>;
  }

  const teachers = await db.user.findMany({
    where: { schoolId: school.id, role: "TEACHER" },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, email: true, createdAt: true, _count: { select: { models: true } } },
  });

  return (
    <div className="grid lg:grid-cols-[1fr_340px] gap-8 items-start">
      <div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="label">{school.name}</p>
            <h2 className="mt-1 text-lg font-semibold leading-[1.3] text-ink">Teacher roster</h2>
          </div>
          <StatusPill status={school.status} />
        </div>

        {school.status !== "APPROVED" && (
          <div className="mt-4">
            <Alert kind={school.status === "PENDING" ? "info" : "error"}>
              {school.status === "PENDING"
                ? "A curator still has to approve this school. Teacher accounts cannot be created until then."
                : `This school was rejected.${school.reviewNote ? ` Note: ${school.reviewNote}` : ""}`}
            </Alert>
          </div>
        )}

        {teachers.length === 0 ? (
          <p className="card mt-5 p-8 text-center text-sm text-muted">
            No teachers yet. Create the first account from the panel on the right.
          </p>
        ) : (
          <ul className="card mt-5 divide-y divide-line">
            {teachers.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-ink">{t.name}</p>
                  <p className="text-xs text-muted">{t.email}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-body">{t._count.models}</p>
                  <p className="label">models</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <TeacherManager
        seatsUsed={teachers.length}
        seatLimit={school.teacherLimit}
        approved={school.status === "APPROVED"}
      />
    </div>
  );
}
