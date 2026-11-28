import Link from "next/link";
import { notFound } from "next/navigation";
import { getVideo, recordView, formatDuration } from "@/lib/services/videos";
import { getCurrentUser } from "@/lib/current-user";
import { VideoActions } from "@/components/video-actions";
import { PosterSwap } from "@/components/poster-swap";
import { ROLE_LABEL, type Role } from "@/lib/constants";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const video = await getVideo(slug, null);
  if (!video?.published) return { title: "Lesson not found" };
  return {
    title: video.title,
    description: video.description ?? "A lesson from a Virtual Zoo mentor.",
  };
}

export default async function WatchPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getCurrentUser();
  const video = await getVideo(slug, session?.uid ?? null);

  // an unpublished lesson is visible to its author and to curators, nobody else
  const mayPreview =
    session && (session.role === "ADMIN" || session.uid === video?.authorId);
  if (!video || (!video.published && !mayPreview)) notFound();

  if (video.published) await recordView(video.id);

  return (
    <div className="mx-auto max-w-[1100px] px-6 py-10">
      <Link href="/videos" className="text-sm font-semibold text-brand-dark hover:underline">
        ← All lessons
      </Link>

      {!video.published && (
        <p className="mt-4 rounded-lg border border-warn bg-warn-light p-3 text-sm text-ink">
          This lesson is waiting for a curator to approve it. Only you can see this page.
        </p>
      )}

      <div className="mt-4 overflow-hidden rounded-xl border border-line bg-black">
        { }
        <video
          controls
          preload="metadata"
          poster={video.posterUrl ?? undefined}
          className="aspect-video w-full"
          src={video.fileUrl}
        />
      </div>

      <h1 className="mt-5 text-lg font-bold leading-[1.3] text-ink">{video.title}</h1>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
        <span>
          {video.views.toLocaleString()} {video.views === 1 ? "view" : "views"}
        </span>
        <span aria-hidden>·</span>
        <span>{new Date(video.createdAt).toLocaleDateString()}</span>
        {formatDuration(video.durationSec) && (
          <>
            <span aria-hidden>·</span>
            <span className="tabular-nums">{formatDuration(video.durationSec)}</span>
          </>
        )}
        {video.topic && (
          <>
            <span aria-hidden>·</span>
            <span className="rounded-md border border-line px-2 py-0.5 text-xs text-body">
              {video.topic}
            </span>
          </>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-start justify-between gap-4 border-y border-line py-4">
        <div>
          <p className="text-base font-semibold text-ink">{video.author.name}</p>
          <p className="text-sm text-muted">
            {ROLE_LABEL[video.author.role as Role] ?? video.author.role}
            {video.author.mentorProfile?.headline && ` · ${video.author.mentorProfile.headline}`}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          {video.species && (
            <Link href={`/dex/${video.species.slug}`} className="btn btn-ghost btn-sm">
              Open {video.species.commonName}
            </Link>
          )}
          {mayPreview && <PosterSwap slug={video.slug} />}
        </div>
      </div>

      {video.description && (
        <p className="mt-5 max-w-3xl whitespace-pre-wrap text-base leading-[1.7] text-body">
          {video.description}
        </p>
      )}

      <div className="mt-6">
        <VideoActions
          slug={video.slug}
          initialLikes={video.likes}
          initialLiked={video.likedByViewer}
          initialComments={video.comments}
          signedIn={Boolean(session)}
          canModerate={Boolean(mayPreview)}
        />
      </div>
    </div>
  );
}
