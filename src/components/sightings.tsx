"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Alert } from "./form-bits";

export type Sighting = {
  id: string;
  imageUrl: string;
  note: string | null;
  place: string | null;
  createdAt: string;
  authorName: string;
  authorRole: string;
};

/**
 * "I've seen this one too" — photographs from students and teachers, kept
 * apart from the catalogue's reference imagery and reviewed before they show.
 */
export function Sightings({
  slug,
  commonName,
  sightings,
  signedIn,
  mine,
}: {
  slug: string;
  commonName: string;
  sightings: Sighting[];
  signedIn: boolean;
  mine: number;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function share(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("Choose a photo first.");
      return;
    }
    setBusy(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    fd.set("file", file);
    const res = await fetch(`/api/species/${slug}/sightings`, { method: "POST", body: fd });
    const body = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(body.error ?? "Could not share that photo.");
      return;
    }
    setDone(
      body.sighting.status === "APPROVED"
        ? "Posted."
        : "Sent to a curator. It appears here once they approve it.",
    );
    setOpen(false);
    router.refresh();
  }

  return (
    <section id="sightings" className="scroll-mt-20">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="label">Seen by the community</h2>
        <p className="text-sm text-muted">
          {sightings.length === 0
            ? "No photos yet"
            : `${sightings.length} ${sightings.length === 1 ? "photo" : "photos"} from students and teachers`}
        </p>
      </div>

      <div className="card mt-2.5 p-5">
        {done && <div className="mb-4"><Alert kind="ok">{done}</Alert></div>}
        {error && <div className="mb-4"><Alert>{error}</Alert></div>}

        {sightings.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {sightings.map((s) => (
              <li key={s.id} className="overflow-hidden rounded-lg border border-line">
                <div className="preview aspect-square">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.imageUrl} alt={`${commonName} photographed by ${s.authorName}`}
                    loading="lazy" className="h-full w-full object-cover" />
                </div>
                <div className="px-3 py-2.5">
                  {s.note && <p className="text-sm leading-[1.5] text-body">{s.note}</p>}
                  <p className="mt-1 text-xs font-semibold text-ink">{s.authorName}</p>
                  <p className="text-xs text-muted">
                    {s.place ? `${s.place} · ` : ""}
                    {new Date(s.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}

        {sightings.length === 0 && (
          <p className="text-base leading-[1.6] text-body">
            Nobody has shared a photo of {commonName} yet. If you have seen one, yours would be
            the first.
          </p>
        )}

        <div className="mt-4 border-t border-line pt-4">
          {!signedIn ? (
            <Link href={`/login?next=/dex/${slug}`} className="btn btn-ghost btn-sm">
              Sign in to share your photo
            </Link>
          ) : open ? (
            <form onSubmit={share} className="space-y-3">
              <div>
                <label htmlFor="sighting-file" className="label mb-1.5 block">Your photo</label>
                <input id="sighting-file" ref={fileRef} name="file" type="file"
                  accept="image/png,image/jpeg,image/webp" className="field !py-2" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="sighting-note" className="label mb-1.5 block">Say something</label>
                  <input id="sighting-note" name="note" className="field"
                    placeholder="This is mine — hers is fluffier" maxLength={400} />
                </div>
                <div>
                  <label htmlFor="sighting-place" className="label mb-1.5 block">Where (optional)</label>
                  <input id="sighting-place" name="place" className="field"
                    placeholder="Our school garden" maxLength={120} />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button className="btn btn-primary btn-sm" disabled={busy}>
                  {busy ? "Sharing…" : "Share photo"}
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
                  Cancel
                </button>
                <p className="text-sm text-muted">A curator checks it before it appears.</p>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>
                I&rsquo;ve seen this one — share a photo
              </button>
              {mine > 0 && (
                <p className="text-sm text-muted">
                  You have {mine} {mine === 1 ? "photo" : "photos"} waiting for review.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
