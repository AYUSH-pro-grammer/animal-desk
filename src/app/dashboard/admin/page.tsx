import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/current-user";
import { moderationQueue } from "@/lib/services/moderation";
import { ReviewCard } from "@/components/review-card";
import { formatBytes } from "@/lib/slug";

export const metadata = { title: "Approvals" };

export default async function AdminPage() {
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/dashboard/admin");
  if (session.role !== "ADMIN") {
    return (
      <div className="card p-10 text-center">
        <p className="text-lg font-semibold text-ink">Curators only.</p>
        <p className="mt-2 text-sm text-muted">This queue is limited to admin accounts.</p>
      </div>
    );
  }

  const { schools, mentors, models, sightings, recent } = await moderationQueue();

  return (
    <div className="grid lg:grid-cols-[1fr_300px] gap-8 items-start">
      <div className="space-y-10">
        <Section title="School applications" count={schools.length} empty="No schools waiting.">
          {schools.map((s) => (
            <ReviewCard
              key={s.id}
              endpoint={`/api/admin/schools/${s.id}/review`}
              title={s.name}
              subtitle={`${[s.city, s.country].filter(Boolean).join(", ") || "Location not given"} · applied by ${s.owner.name}`}
              meta={[
                ["Contact", s.owner.email],
                ["Website", s.website ?? "—"],
                ["Seat limit", String(s.teacherLimit)],
              ]}
              body={s.about}
            />
          ))}
        </Section>

        <Section title="Mentor applications" count={mentors.length} empty="No mentor applications waiting.">
          {mentors.map((m) => (
            <ReviewCard
              key={m.id}
              endpoint={`/api/admin/mentors/${m.id}/review`}
              title={m.user.name}
              subtitle={m.expertise}
              meta={[
                ["Email", m.user.email],
                ["Experience", m.experience ?? "—"],
                ["Links", [m.website, m.linkedin].filter(Boolean).join(" · ") || "—"],
              ]}
              body={m.bio}
              footer={m.motivation ? `Motivation: ${m.motivation}` : undefined}
            />
          ))}
        </Section>

        <Section title="3D model submissions" count={models.length} empty="Nothing in the media queue.">
          {models.map((m) => (
            <ReviewCard
              key={m.id}
              endpoint={`/api/admin/models/${m.id}/review`}
              title={m.title}
              subtitle={`#${String(m.species.dexNumber).padStart(3, "0")} ${m.species.commonName} · ${m.uploader.name} (${m.uploader.role})`}
              meta={[
                ["Format", m.format.toUpperCase()],
                ["Size", formatBytes(m.fileSize)],
                ["Credit", m.credit ?? "—"],
              ]}
              body={m.notes}
              link={{ href: `/dex/${m.species.slug}`, label: "Open dex entry" }}
            />
          ))}
        </Section>

        <Section title="Community photos" count={sightings.length} empty="No community photos waiting.">
          {sightings.map((s) => (
            <ReviewCard
              key={s.id}
              endpoint={`/api/admin/sightings/${s.id}/review`}
              title={`${s.user.name} on ${s.species.commonName}`}
              subtitle={s.note ?? "No caption"}
              meta={[
                ["Posted by", `${s.user.name} (${s.user.role})`],
                ["Where", s.place ?? "—"],
                ["When", new Date(s.createdAt).toLocaleDateString()],
              ]}
              imageUrl={s.imageUrl}
              link={{ href: `/dex/${s.species.slug}`, label: "Open dex entry" }}
            />
          ))}
        </Section>
      </div>

      <aside className="card p-5 lg:sticky lg:top-20">
        <h2 className="label">Audit trail</h2>
        <ul className="mt-3 space-y-3">
          {recent.map((r) => (
            <li key={r.id} className="border-t border-line pt-2.5">
              <p className="text-xs text-brand-dark">{r.action}</p>
              <p className="mt-0.5 text-xs text-body">{r.detail}</p>
              <p className="mt-0.5 text-xs text-muted">
                {r.actor?.name ?? "system"} · {new Date(r.createdAt).toLocaleString()}
              </p>
            </li>
          ))}
          {recent.length === 0 && <li className="text-xs text-muted">Nothing logged yet.</li>}
        </ul>
        <Link href="/dashboard/admin/comments" className="btn btn-ghost w-full mt-5">Lesson comments</Link>
        <Link href="/dashboard/admin/import" className="btn btn-ghost w-full mt-2">Bulk CSV import</Link>
      </aside>
    </div>
  );
}

function Section({
  title, count, empty, children,
}: {
  title: string; count: number; empty: string; children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-center gap-3">
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        <span className={`text-xs rounded-full px-2 py-0.5 ${count > 0 ? "bg-brand-light text-brand" : "bg-line text-muted"}`}>
          {count}
        </span>
      </div>
      {count === 0 ? (
        <p className="card mt-3 p-6 text-sm text-muted">{empty}</p>
      ) : (
        <div className="mt-3 space-y-3">{children}</div>
      )}
    </section>
  );
}
