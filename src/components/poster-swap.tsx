"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

/**
 * Lets the mentor who posted a lesson replace its thumbnail, shown only to
 * them and to curators.
 */
export function PosterSwap({ slug }: { slug: string }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function send(file: File) {
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.set("poster", file);
    const res = await fetch(`/api/videos/${slug}/poster`, { method: "POST", body: form });
    setBusy(false);
    if (!res.ok) {
      const b = await res.json().catch(() => ({ error: "Could not save that." }));
      setError(b.error ?? "Could not save that.");
      return;
    }
    setDone(true);
    router.refresh();
  }

  return (
    <div className="mt-3">
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) send(f);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={busy}
        className="btn btn-ghost btn-sm disabled:opacity-50"
      >
        {busy ? "Uploading…" : done ? "Thumbnail updated" : "Change thumbnail"}
      </button>
      {error && <p className="mt-1.5 text-xs text-error">{error}</p>}
    </div>
  );
}
