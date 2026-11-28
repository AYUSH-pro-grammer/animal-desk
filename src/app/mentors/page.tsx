import Link from "next/link";
import { db } from "@/lib/db";

export const metadata = { title: "Mentors" };

export default async function MentorsPage() {
  const mentors = await db.mentorProfile.findMany({
    where: { visible: true },
    orderBy: { createdAt: "desc" },
    include: { user: { select: { name: true, createdAt: true } } },
  });

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <header className="max-w-2xl">
        <p className="label">Independent of any school</p>
        <h1 className="mt-2 text-xl font-bold leading-[1.25] text-ink">Mentors</h1>
        <p className="mt-3 text-body">
          Working scientists and educators who applied directly and were approved by a curator.
          They are not tied to a school — any class can reach them.
        </p>
        <Link href="/for-schools?as=mentor" className="btn btn-primary mt-5">Apply to mentor</Link>
      </header>

      {mentors.length === 0 ? (
        <p className="card mt-10 p-10 text-center text-muted">
          No mentors have been approved yet.
        </p>
      ) : (
        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {mentors.map((m, i) => (
            <article key={m.id} className="card p-6 rise" style={{ animationDelay: `${i * 40}ms` }}>
              <div className="flex items-center gap-3">
                <div
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-light text-base font-bold text-brand-dark"
                  aria-hidden
                >
                  {m.user.name.split(" ").filter(Boolean).slice(-2).map((p) => p[0]).join("")}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-md font-semibold text-ink">{m.user.name}</h2>
                  <p className="text-sm text-brand-dark">{m.headline}</p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-body">{m.bio}</p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {m.expertise.split(",").map((t) => (
                  <span key={t} className="rounded-full border border-line px-2 py-0.5 text-xs text-body">
                    {t.trim()}
                  </span>
                ))}
              </div>

              {(m.website || m.linkedin) && (
                <div className="mt-4 flex gap-3 border-t border-line pt-3 text-xs">
                  {m.website && (
                    <a href={m.website} target="_blank" rel="noreferrer noopener" className="text-brand hover:text-brand-dark">
                      Website ↗
                    </a>
                  )}
                  {m.linkedin && (
                    <a href={m.linkedin} target="_blank" rel="noreferrer noopener" className="text-brand hover:text-brand-dark">
                      LinkedIn ↗
                    </a>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
