import Link from "next/link";
import { listVideos, formatDuration } from "@/lib/services/videos";
import { ROLE_LABEL } from "@/lib/constants";

export const metadata = {
  title: "Lessons",
  description: "Short video lessons recorded by the mentors behind Virtual Zoo.",
};

export default async function VideosPage() {
  const videos = await listVideos();
  const topics = [...new Set(videos.map((v) => v.topic).filter(Boolean))] as string[];

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <header className="max-w-3xl">
        <p className="label">Watch and ask</p>
        <h1 className="mt-2 text-xl font-bold leading-[1.25] text-ink">Lessons</h1>
        <p className="mt-3 text-md leading-[1.6] text-body">
          Short videos recorded by our mentors. Watch one, leave a like if it helped, and ask
          your question in the comments — the mentor who recorded it reads them.
        </p>
      </header>

      {topics.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="label mr-1">Topics</span>
          {topics.map((t) => (
            <span
              key={t}
              className="rounded-md border border-line px-2.5 py-1 text-sm text-body"
            >
              {t}
            </span>
          ))}
        </div>
      )}

      {videos.length === 0 ? (
        <p className="card mt-8 p-8 text-center text-base text-muted">
          No lessons have been published yet.
        </p>
      ) : (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {videos.map((v) => (
            <li key={v.slug}>
              <Link href={`/videos/${v.slug}`} className="group block">
                <div className="relative aspect-video overflow-hidden rounded-xl border border-line bg-subtle">
                  {v.posterUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={v.posterUrl}
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                  ) : (
                    <span className="flex h-full items-center justify-center text-sm text-muted">
                      No preview
                    </span>
                  )}
                  {formatDuration(v.durationSec) && (
                    <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-white">
                      {formatDuration(v.durationSec)}
                    </span>
                  )}
                </div>

                <h2 className="mt-3 text-base font-semibold leading-snug text-ink group-hover:text-brand-dark">
                  {v.title}
                </h2>
                <p className="mt-1 text-sm text-body">
                  {v.author.name}
                  <span className="text-muted"> · {ROLE_LABEL[v.author.role as keyof typeof ROLE_LABEL] ?? v.author.role}</span>
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {v.views.toLocaleString()} {v.views === 1 ? "view" : "views"} ·{" "}
                  {v.likes} {v.likes === 1 ? "like" : "likes"} · {v.comments}{" "}
                  {v.comments === 1 ? "comment" : "comments"}
                </p>
                {v.species && (
                  <p className="mt-1 text-xs text-muted">About {v.species.commonName}</p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
