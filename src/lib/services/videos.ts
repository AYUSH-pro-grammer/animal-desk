import { db } from "@/lib/db";
import { slugify } from "@/lib/slug";
import { HttpError } from "@/lib/guard";

/**
 * Lesson videos.
 *
 * A mentor records a topic, uploads it here, and anyone can watch, like and
 * comment. Deliberately small: no playlists, no channels, no recommendation
 * engine — a classroom needs a library it can trust more than a feed.
 *
 * A mentor, teacher or admin publishes on upload, because those accounts were
 * already vetted when they were created. Anyone else lands in the queue.
 */

const SELF_PUBLISHING = new Set(["MENTOR", "TEACHER", "ADMIN"]);

export type VideoCard = {
  slug: string;
  title: string;
  topic: string | null;
  posterUrl: string | null;
  durationSec: number | null;
  views: number;
  likes: number;
  comments: number;
  createdAt: Date;
  author: { name: string; role: string };
  species: { slug: string; commonName: string } | null;
};

const CARD_SELECT = {
  slug: true,
  title: true,
  topic: true,
  posterUrl: true,
  durationSec: true,
  views: true,
  createdAt: true,
  author: { select: { name: true, role: true } },
  species: { select: { slug: true, commonName: true } },
  _count: { select: { likes: true, comments: { where: { hidden: false } } } },
} as const;

type CardRow = {
  slug: string;
  title: string;
  topic: string | null;
  posterUrl: string | null;
  durationSec: number | null;
  views: number;
  createdAt: Date;
  author: { name: string; role: string };
  species: { slug: string; commonName: string } | null;
  _count: { likes: number; comments: number };
};

function toCard(v: CardRow): VideoCard {
  const { _count, ...rest } = v;
  return { ...rest, likes: _count.likes, comments: _count.comments };
}

export async function listVideos(): Promise<VideoCard[]> {
  const rows = await db.video.findMany({
    where: { published: true },
    orderBy: { createdAt: "desc" },
    select: CARD_SELECT,
  });
  return rows.map(toCard);
}

/** Everything the watch page needs, including whether the viewer has liked it. */
export async function getVideo(slug: string, viewerId: string | null) {
  const video = await db.video.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      topic: true,
      fileUrl: true,
      posterUrl: true,
      durationSec: true,
      views: true,
      published: true,
      createdAt: true,
      authorId: true,
      author: { select: { name: true, role: true, mentorProfile: { select: { headline: true } } } },
      species: { select: { slug: true, commonName: true, accentColor: true } },
      _count: { select: { likes: true } },
      comments: {
        where: { hidden: false },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          body: true,
          createdAt: true,
          user: { select: { id: true, name: true, role: true } },
        },
      },
    },
  });
  if (!video) return null;

  const likedByViewer = viewerId
    ? Boolean(
        await db.videoLike.findUnique({
          where: { videoId_userId: { videoId: video.id, userId: viewerId } },
          select: { id: true },
        }),
      )
    : false;

  const { _count, ...rest } = video;
  return { ...rest, likes: _count.likes, likedByViewer };
}

/**
 * Counted on the server when the page is served. Crude by design — a real
 * view count needs watch time, and a school project does not.
 */
export async function recordView(id: string) {
  await db.video.update({ where: { id }, data: { views: { increment: 1 } } });
}

/** Pressing like twice removes it, which is what every reader expects. */
export async function toggleLike(videoId: string, userId: string) {
  const existing = await db.videoLike.findUnique({
    where: { videoId_userId: { videoId, userId } },
    select: { id: true },
  });

  if (existing) {
    await db.videoLike.delete({ where: { id: existing.id } });
  } else {
    await db.videoLike.create({ data: { videoId, userId } });
  }

  return {
    liked: !existing,
    likes: await db.videoLike.count({ where: { videoId } }),
  };
}

export async function addComment(videoId: string, userId: string, body: string) {
  const text = body.trim();
  if (text.length < 2) throw new HttpError(422, "Write a little more than that.");
  if (text.length > 1000) throw new HttpError(422, "Comments are limited to 1000 characters.");

  return db.videoComment.create({
    data: { videoId, userId, body: text },
    select: {
      id: true,
      body: true,
      createdAt: true,
      user: { select: { id: true, name: true, role: true } },
    },
  });
}

/** Slugs stay unique without a retry loop by appending a counter. */
async function uniqueSlug(title: string) {
  const base = slugify(title) || "lesson";
  let slug = base;
  for (let n = 2; await db.video.findUnique({ where: { slug }, select: { id: true } }); n++) {
    slug = `${base}-${n}`;
  }
  return slug;
}

export async function createVideo(input: {
  title: string;
  description: string | null;
  topic: string | null;
  speciesId: string | null;
  fileUrl: string;
  posterUrl: string | null;
  durationSec: number | null;
  sizeBytes: number | null;
  authorId: string;
  authorRole: string;
}) {
  const title = input.title.trim();
  if (title.length < 3) throw new HttpError(422, "Give the lesson a title.");

  return db.video.create({
    data: {
      slug: await uniqueSlug(title),
      title,
      description: input.description?.trim() || null,
      topic: input.topic?.trim() || null,
      speciesId: input.speciesId,
      fileUrl: input.fileUrl,
      posterUrl: input.posterUrl,
      durationSec: input.durationSec,
      sizeBytes: input.sizeBytes,
      authorId: input.authorId,
      published: SELF_PUBLISHING.has(input.authorRole),
    },
    select: { slug: true, published: true },
  });
}

/** mm:ss, or h:mm:ss once a lesson runs past an hour. */
export function formatDuration(seconds: number | null) {
  if (!seconds || seconds < 0) return null;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/* ------------------------------------------------------------------
   Comment moderation.
   ------------------------------------------------------------------ */

/**
 * A comment is hidden, never deleted: the row stays so a pattern of abuse
 * from one account is still visible to a curator afterwards, and so a
 * mistaken hide can be undone.
 *
 * A curator may moderate anything. A mentor may moderate their own lesson,
 * because they are the one reading the questions underneath it.
 */
export async function setCommentHidden(
  actor: { id: string; role: string },
  commentId: string,
  hidden: boolean,
) {
  const comment = await db.videoComment.findUnique({
    where: { id: commentId },
    select: {
      id: true,
      hidden: true,
      video: { select: { slug: true, authorId: true } },
      user: { select: { name: true } },
    },
  });
  if (!comment) throw new HttpError(404, "That comment no longer exists.");

  const mayModerate = actor.role === "ADMIN" || comment.video.authorId === actor.id;
  if (!mayModerate) {
    throw new HttpError(403, "Only a curator or the mentor who posted the lesson can do that.");
  }
  if (comment.hidden === hidden) return { hidden };

  await db.videoComment.update({ where: { id: commentId }, data: { hidden } });
  await db.auditLog.create({
    data: {
      actorId: actor.id,
      action: hidden ? "VIDEO_COMMENT_HIDDEN" : "VIDEO_COMMENT_RESTORED",
      entity: "VideoComment",
      entityId: commentId,
      detail: `${comment.user.name} on /videos/${comment.video.slug}`,
    },
  });
  return { hidden };
}

/** Every comment, newest first, for the curator's moderation screen. */
export async function commentsForModeration(limit = 200) {
  return db.videoComment.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      body: true,
      hidden: true,
      createdAt: true,
      user: { select: { name: true, email: true, role: true } },
      video: { select: { slug: true, title: true, authorId: true } },
    },
  });
}
