"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "./form-bits";

export function ReviewCard({
  endpoint, title, subtitle, meta, body, footer, link, imageUrl,
}: {
  endpoint: string;
  title: string;
  subtitle?: string;
  meta?: [string, string][];
  body?: string | null;
  footer?: string;
  link?: { href: string; label: string };
  imageUrl?: string;
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"APPROVED" | "REJECTED" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function decide(decision: "APPROVED" | "REJECTED") {
    setBusy(decision);
    setError(null);
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, note }),
    });
    const data = await res.json();
    setBusy(null);
    if (!res.ok) {
      setError(data.error ?? "Could not record that decision.");
      return;
    }
    setDone(decision);
    router.refresh();
  }

  if (done) {
    return (
      <div className="card p-4">
        <Alert kind={done === "APPROVED" ? "ok" : "error"}>
          {title} — {done === "APPROVED" ? "approved" : "rejected"}.
        </Alert>
      </div>
    );
  }

  return (
    <article className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-md font-semibold text-ink">{title}</h3>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
        {link && (
          <Link href={link.href} className="text-xs text-brand hover:text-brand-dark shrink-0">
            {link.label} →
          </Link>
        )}
      </div>

      {imageUrl && (
        <div className="preview mt-3.5 max-w-xs overflow-hidden rounded-md border border-line">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt={`Submitted photo: ${title}`} className="aspect-[4/3] w-full object-contain" />
        </div>
      )}

      {meta && meta.length > 0 && (
        <dl className="mt-3.5 grid sm:grid-cols-3 gap-x-5 gap-y-2">
          {meta.map(([k, v]) => (
            <div key={k} className="border-t border-line pt-2">
              <dt className="label">{k}</dt>
              <dd className="mt-0.5 text-sm text-body break-words">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      {body && <p className="mt-3.5 text-sm leading-relaxed text-body">{body}</p>}
      {footer && <p className="mt-2 text-xs italic text-muted">{footer}</p>}

      {error && <div className="mt-3"><Alert>{error}</Alert></div>}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input
          className="field flex-1 min-w-[12rem] !py-2 !text-sm"
          placeholder="Note for the applicant (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-label="Review note"
        />
        <button className="btn btn-approve" disabled={busy !== null} onClick={() => decide("APPROVED")}>
          {busy === "APPROVED" ? "…" : "Approve"}
        </button>
        <button className="btn btn-reject" disabled={busy !== null} onClick={() => decide("REJECTED")}>
          {busy === "REJECTED" ? "…" : "Reject"}
        </button>
      </div>
    </article>
  );
}
