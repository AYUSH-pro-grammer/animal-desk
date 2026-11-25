"use client";

import Link from "next/link";
import { useState } from "react";
import { ROLE_LABEL, type Role } from "@/lib/constants";

/**
 * Like and comment, for one video.
 *
 * Both are optimistic: the count moves the moment you press it, and rolls back
 * if the request fails. A reader pressing like should never wait on a round
 * trip to find out whether it worked.
 */

export type VideoComment = {
  id: string;
  body: string;
  createdAt: string | Date;
  user: { id: string; name: string; role: string };
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function when(d: string | Date) {
  const date = typeof d === "string" ? new Date(d) : d;
  const mins = Math.round((Date.now() - date.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  if (mins < 10080) return `${Math.round(mins / 1440)}d ago`;
  return date.toLocaleDateString();
}

export function VideoActions({
  slug,
  initialLikes,
  initialLiked,
  initialComments,
  signedIn,
  canModerate = false,
}: {
  slug: string;
  initialLikes: number;
  initialLiked: boolean;
  initialComments: VideoComment[];
  signedIn: boolean;
  /** a curator, or the mentor whose lesson this is */
  canModerate?: boolean;
}) {
  const [likes, setLikes] = useState(initialLikes);
  const [liked, setLiked] = useState(initialLiked);
  const [comments, setComments] = useState(initialComments);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function like() {
    if (!signedIn) return;
    const before = { liked, likes };
    setLiked(!liked);
    setLikes(likes + (liked ? -1 : 1));
    setError(null);

    const res = await fetch(`/api/videos/${slug}/like`, { method: "POST" });
    if (!res.ok) {
      setLiked(before.liked);
      setLikes(before.likes);
      setError("Could not save that. Try again.");
      return;
    }
    const body = (await res.json()) as { liked: boolean; likes: number };
    setLiked(body.liked);
    setLikes(body.likes);
  }

  async function comment(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || busy) return;
    setBusy(true);
    setError(null);

    const res = await fetch(`/api/videos/${slug}/comment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: draft }),
    });
    setBusy(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: "Could not post that." }));
      setError(body.error ?? "Could not post that.");
      return;
    }
    setComments([(await res.json()) as VideoComment, ...comments]);
    setDraft("");
  }

  /** Hiding is reversible, but not from here — the curator screen restores. */
  async function hide(id: string) {
    const before = comments;
    setComments(comments.filter((c) => c.id !== id));
    setError(null);

    const res = await fetch(`/api/videos/comments/${id}/hide`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hidden: true }),
    });
    if (!res.ok) {
      setComments(before);
      setError("Could not hide that comment.");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={like}
          disabled={!signedIn}
          aria-pressed={liked}
          title={signedIn ? undefined : "Sign in to like this lesson"}
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
            liked
              ? "border-like/40 bg-like/10 text-like"
              : "border-line text-body hover:border-muted hover:text-ink"
          } ${signedIn ? "" : "cursor-not-allowed opacity-60"}`}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden
            fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6">
            <path d="M8 13.5S2 10 2 6.2A3.2 3.2 0 0 1 8 4.6a3.2 3.2 0 0 1 6 1.6C14 10 8 13.5 8 13.5Z" />
          </svg>
          {likes} {likes === 1 ? "like" : "likes"}
        </button>

        <span className="text-sm text-muted">
          {comments.length} {comments.length === 1 ? "comment" : "comments"}
        </span>
      </div>

      {error && <p className="mt-3 text-sm text-error">{error}</p>}

      <h2 className="mt-8 text-lg font-semibold leading-[1.3] text-ink">Comments</h2>

      {signedIn ? (
        <form onSubmit={comment} className="mt-3">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Ask a question, or tell the mentor what helped."
            className="w-full rounded-lg border border-line bg-surface p-3 text-base text-ink placeholder:text-muted focus:border-brand focus:outline-none"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="text-xs text-muted">{draft.length}/1000</span>
            <button
              type="submit"
              disabled={busy || draft.trim().length < 2}
              className="btn btn-primary btn-sm disabled:opacity-50"
            >
              {busy ? "Posting…" : "Post comment"}
            </button>
          </div>
        </form>
      ) : (
        <p className="card mt-3 p-4 text-sm text-body">
          <Link href={`/login?next=/videos/${slug}`} className="font-semibold text-brand-dark hover:underline">
            Sign in
          </Link>{" "}
          to like this lesson or leave a comment.
        </p>
      )}

      <ul className="mt-6 space-y-5">
        {comments.map((c) => (
          <li key={c.id} className="flex gap-3">
            <span
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-light text-xs font-bold text-brand-dark"
              aria-hidden
            >
              {initials(c.user.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span>
                  <span className="font-semibold text-ink">{c.user.name}</span>
                  <span className="text-muted">
                    {" "}
                    · {ROLE_LABEL[c.user.role as Role] ?? c.user.role} · {when(c.createdAt)}
                  </span>
                </span>
                {canModerate && (
                  <button
                    type="button"
                    onClick={() => hide(c.id)}
                    className="text-xs font-semibold text-muted hover:text-error"
                  >
                    Hide
                  </button>
                )}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-base leading-[1.6] text-body">
                {c.body}
              </p>
            </div>
          </li>
        ))}
        {comments.length === 0 && (
          <li className="text-sm text-muted">No comments yet. Be the first to ask something.</li>
        )}
      </ul>
    </div>
  );
}
