"use client";

import Link from "next/link";
import { useState } from "react";
import { ROLE_LABEL, type Role } from "@/lib/constants";

export type ModeratedComment = {
  id: string;
  body: string;
  hidden: boolean;
  createdAt: string | Date;
  user: { name: string; email: string; role: string };
  video: { slug: string; title: string };
};

/**
 * Hide and restore, in place. Nothing is deleted, so a mistaken hide costs a
 * click to undo and a pattern of abuse from one account stays visible here.
 */
export function CommentModeration({ comments }: { comments: ModeratedComment[] }) {
  const [rows, setRows] = useState(comments);
  const [filter, setFilter] = useState<"all" | "visible" | "hidden">("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(id: string, hidden: boolean) {
    setBusy(id);
    setError(null);
    const res = await fetch(`/api/videos/comments/${id}/hide`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hidden }),
    });
    setBusy(null);
    if (!res.ok) {
      setError("Could not save that. Try again.");
      return;
    }
    setRows((r) => r.map((c) => (c.id === id ? { ...c, hidden } : c)));
  }

  const shown = rows.filter((c) =>
    filter === "all" ? true : filter === "hidden" ? c.hidden : !c.hidden,
  );
  const hiddenCount = rows.filter((c) => c.hidden).length;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "visible", "hidden"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={`rounded-md border px-3 py-1.5 text-sm font-semibold capitalize transition-colors ${
              filter === f
                ? "border-transparent bg-brand-light text-brand-dark"
                : "border-line text-body hover:border-muted hover:text-ink"
            }`}
          >
            {f}
            <span className="ml-1.5 font-normal tabular-nums text-muted">
              {f === "all" ? rows.length : f === "hidden" ? hiddenCount : rows.length - hiddenCount}
            </span>
          </button>
        ))}
      </div>

      {error && <p className="mt-3 text-sm text-error">{error}</p>}

      {shown.length === 0 ? (
        <p className="card mt-5 p-6 text-sm text-muted">Nothing here.</p>
      ) : (
        <ul className="mt-5 space-y-2.5">
          {shown.map((c) => (
            <li
              key={c.id}
              className={`card p-4 ${c.hidden ? "border-dashed opacity-70" : ""}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-semibold text-ink">{c.user.name}</span>
                    <span className="text-muted">
                      {" "}
                      · {ROLE_LABEL[c.user.role as Role] ?? c.user.role} · {c.user.email}
                    </span>
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap text-base leading-[1.6] text-body">
                    {c.body}
                  </p>
                  <p className="mt-2 text-xs text-muted">
                    {new Date(c.createdAt).toLocaleString()} on{" "}
                    <Link
                      href={`/videos/${c.video.slug}`}
                      className="font-semibold text-brand-dark hover:underline"
                    >
                      {c.video.title}
                    </Link>
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {c.hidden && (
                    <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-semibold text-muted">
                      Hidden
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => toggle(c.id, !c.hidden)}
                    disabled={busy === c.id}
                    className="btn btn-ghost btn-sm disabled:opacity-50"
                  >
                    {busy === c.id ? "…" : c.hidden ? "Restore" : "Hide"}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
