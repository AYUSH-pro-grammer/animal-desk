import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/current-user";
import { commentsForModeration } from "@/lib/services/videos";
import { CommentModeration } from "@/components/comment-moderation";

export const metadata = { title: "Lesson comments" };

export default async function CommentsPage() {
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/dashboard/admin/comments");
  if (session.role !== "ADMIN") {
    return (
      <div className="card p-10 text-center">
        <p className="text-lg font-semibold text-ink">Curators only.</p>
        <p className="mt-2 text-sm text-muted">
          A mentor can hide a comment on their own lesson from the lesson page itself.
        </p>
      </div>
    );
  }

  const comments = await commentsForModeration();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-lg font-bold leading-[1.3] text-ink">Lesson comments</h1>
        <p className="mt-1.5 max-w-2xl text-base leading-[1.6] text-body">
          Everything posted under a lesson, newest first. Hiding takes a comment off the page
          without deleting it, so it can be restored and a pattern from one account stays
          visible here. Every hide and restore is written to the audit trail.
        </p>
        <Link href="/dashboard/admin" className="mt-3 inline-block text-sm font-semibold text-brand-dark hover:underline">
          ← Back to approvals
        </Link>
      </header>

      <CommentModeration comments={comments} />
    </div>
  );
}
