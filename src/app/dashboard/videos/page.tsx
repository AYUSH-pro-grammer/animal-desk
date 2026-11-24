import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { VideoUpload } from "@/components/video-upload";
import { formatDuration } from "@/lib/services/videos";

export const metadata = { title: "Upload a lesson" };

export default async function UploadVideoPage() {
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/dashboard/videos");

  if (!["MENTOR", "TEACHER", "ADMIN"].includes(session.role)) {
    return (
      <div className="card p-10 text-center">
        <p className="text-lg font-semibold text-ink">Mentors and teachers only.</p>
        <p className="mt-2 text-sm text-muted">
          Lessons are recorded by mentors and teachers. Students can watch, like and comment on
          every one.
        </p>
        <Link href="/videos" className="btn btn-ghost mt-5">
          Browse lessons
        </Link>
      </div>
    );
  }

  const [species, mine] = await Promise.all([
    db.species.findMany({
      where: { published: true },
      orderBy: { dexNumber: "asc" },
      select: { id: true, commonName: true },
    }),
    db.video.findMany({
      where: { authorId: session.uid },
      orderBy: { createdAt: "desc" },
      select: {
        slug: true,
        title: true,
        published: true,
        views: true,
        durationSec: true,
        createdAt: true,
        _count: { select: { likes: true, comments: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-10">
      <header>
        <h1 className="text-lg font-bold leading-[1.3] text-ink">Upload a lesson</h1>
        <p className="mt-1.5 max-w-2xl text-base leading-[1.6] text-body">
          Record a short video on one topic. It goes live as soon as it finishes uploading, and
          students can like it and ask questions underneath.
        </p>
      </header>

      <VideoUpload species={species} />

      <section>
        <h2 className="text-lg font-semibold leading-[1.3] text-ink">Your lessons</h2>
        {mine.length === 0 ? (
          <p className="card mt-3 p-6 text-sm text-muted">You have not uploaded one yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {mine.map((v) => (
              <li key={v.slug}>
                <Link
                  href={`/videos/${v.slug}`}
                  className="card card-interactive flex flex-wrap items-center justify-between gap-3 p-3.5"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-base font-semibold text-ink">
                      {v.title}
                    </span>
                    <span className="text-xs text-muted">
                      {new Date(v.createdAt).toLocaleDateString()}
                      {formatDuration(v.durationSec) && ` · ${formatDuration(v.durationSec)}`}
                      {" · "}
                      {v.views} {v.views === 1 ? "view" : "views"} · {v._count.likes} likes ·{" "}
                      {v._count.comments} comments
                    </span>
                  </span>
                  {!v.published && (
                    <span className="rounded-full bg-warn-light px-2 py-0.5 text-xs font-semibold text-warn">
                      Awaiting approval
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
