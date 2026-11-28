import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { formatBytes } from "@/lib/slug";
import { getCurrentUser } from "@/lib/current-user";
import { StatusPill } from "@/components/dex-bits";
import { Alert } from "@/components/form-bits";
import { DexCard } from "@/components/dex-card";
import { HERO_MEDIA_INCLUDE } from "@/lib/species-image";
import { PUBLISHED_ONLY } from "@/lib/services/species";

export const metadata = { title: "Dashboard" };

export default async function DashboardHome() {
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/dashboard");

  const [school, application, myModels, favorites, pending] = await Promise.all([
    session.role === "SCHOOL"
      ? db.school.findUnique({ where: { ownerId: session.uid }, include: { _count: { select: { members: true } } } })
      : session.schoolId
        ? db.school.findUnique({ where: { id: session.schoolId } })
        : null,
    session.role === "MENTOR" ? db.mentorApplication.findUnique({ where: { userId: session.uid } }) : null,
    db.model3D.findMany({
      where: { uploaderId: session.uid },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { species: { select: { commonName: true, slug: true, dexNumber: true } } },
    }),
    db.favorite.findMany({
      where: { userId: session.uid, species: PUBLISHED_ONLY },
      take: 4,
      orderBy: { createdAt: "desc" },
      include: {
        species: {
          include: { habitat: { select: { name: true } }, heroMedia: HERO_MEDIA_INCLUDE },
        },
      },
    }),
    session.role === "ADMIN"
      ? Promise.all([
          db.school.count({ where: { status: "PENDING" } }),
          db.mentorApplication.count({ where: { status: "PENDING" } }),
          db.model3D.count({ where: { status: "PENDING" } }),
        ])
      : null,
  ]);

  return (
    <div className="space-y-8">
      {/* status banners */}
      {session.role === "SCHOOL" && school && school.status !== "APPROVED" && (
        <Alert kind={school.status === "PENDING" ? "info" : "error"}>
          {school.status === "PENDING"
            ? `${school.name} is in the curator queue. Teacher seats unlock as soon as it is approved.`: `${school.name} was not approved.${school.reviewNote ? ` Note: ${school.reviewNote}` : ""}`}
        </Alert>
      )}
      {session.role === "MENTOR" && application && application.status !== "APPROVED" && (
        <Alert kind={application.status === "PENDING" ? "info" : "error"}>
          {application.status === "PENDING"
            ? "Your mentor application is with a curator. You can browse everything in the meantime."
            : `Your application was declined.${application.reviewNote ? ` Note: ${application.reviewNote}` : ""}`}
        </Alert>
      )}

      {/* admin queue summary */}
      {pending && (
        <section className="grid sm:grid-cols-3 gap-4">
          {[
            ["Schools waiting", pending[0]],
            ["Mentors waiting", pending[1]],
            ["Models to review", pending[2]],
          ].map(([label, n]) => (
            <Link key={label as string} href="/dashboard/admin" className="card p-5 hover:border-brand transition-colors">
              <p className="label">{label as string}</p>
              <p className={`mt-1 text-xl font-bold leading-[1.25] tabular-nums ${(n as number) > 0 ? "text-brand" : "text-muted"}`}>
                {n as number}
              </p>
            </Link>
          ))}
        </section>
      )}

      {/* school seats */}
      {session.role === "SCHOOL" && school && (
        <section className="card p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="label">{school.name}</p>
              <h2 className="mt-1 text-lg font-semibold leading-[1.3] text-ink">Teacher seats</h2>
            </div>
            <StatusPill status={school.status} />
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-xl font-bold leading-[1.25] text-brand tabular-nums">
              {Math.max(0, (school as { _count?: { members: number } })._count?.members ?? 0)}
            </span>
            <span className="text-muted">/ {school.teacherLimit} seats used</span>
          </div>
          <Link href="/dashboard/school" className="btn btn-ghost mt-5">Manage teachers</Link>
        </section>
      )}

      {/* my submissions */}
      {session.role !== "SCHOOL" && (
        <section>
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-lg font-semibold text-ink">Recent submissions</h2>
            <Link href="/dashboard/upload" className="btn btn-primary">Contribute a 3D model</Link>
          </div>
          {myModels.length === 0 ? (
            <div className="card mt-4 p-8 text-center">
              <p className="text-body">You have not submitted anything yet.</p>
              <p className="mt-1 text-sm text-muted">
                Upload a GLB against any species and a curator will review it.
              </p>
            </div>
          ) : (
            <ul className="card mt-4 divide-y divide-line">
              {myModels.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="text-ink">{m.title}</p>
                    <p className="text-xs text-muted">
                      <Link href={`/dex/${m.species.slug}`} className="hover:text-brand">
                        #{String(m.species.dexNumber).padStart(3, "0")} {m.species.commonName}
                      </Link>
                      {" · "}
                      {m.format.toUpperCase()} · {formatBytes(m.fileSize)}
                    </p>
                    {m.reviewNote && <p className="mt-1 text-xs text-muted">Curator: {m.reviewNote}</p>}
                  </div>
                  <StatusPill status={m.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* collection — a preview; the whole set lives on /dashboard/collection */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Your collection</h2>
          <Link
            href="/dashboard/collection"
            className="text-base font-semibold text-brand-dark hover:underline"
          >
            {favorites.length > 0 ? "See the whole collection →" : "Open your collection →"}
          </Link>
        </div>
        {favorites.length === 0 ? (
          <div className="card mt-4 p-8 text-center">
            <p className="text-base text-body">Nothing saved yet.</p>
            <Link href="/dex" className="btn btn-primary btn-sm mt-3">
              Explore the Dex
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {favorites.map((f, i) => (
              <DexCard key={f.id} s={f.species} index={i} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
