"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

/**
 * Upload a lesson.
 *
 * Duration and the poster frame are read in the browser rather than on the
 * server: the file is already in memory here, and it saves standing up ffmpeg
 * on the host just to learn how long a video is.
 */
export function VideoUpload({
  species,
}: {
  species: { id: string; commonName: string }[];
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [poster, setPoster] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function pick(f: File | null) {
    setError(null);
    setPoster(null);
    setDuration(null);
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  /** Read length, then grab a frame a second in as the thumbnail. */
  function onLoaded(e: React.SyntheticEvent<HTMLVideoElement>) {
    const el = e.currentTarget;
    setDuration(el.duration);
    el.currentTime = Math.min(1, el.duration / 2);
  }

  function onSeeked(e: React.SyntheticEvent<HTMLVideoElement>) {
    if (poster) return;
    const el = e.currentTarget;
    const canvas = document.createElement("canvas");
    canvas.width = el.videoWidth;
    canvas.height = el.videoHeight;
    canvas.getContext("2d")?.drawImage(el, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((b) => b && setPoster(b), "image/jpeg", 0.8);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file || busy) return;
    setBusy(true);
    setError(null);

    const form = new FormData(e.currentTarget);
    form.set("file", file);
    if (duration) form.set("durationSec", String(Math.round(duration)));
    if (poster) form.set("poster", new File([poster], "poster.jpg", { type: "image/jpeg" }));

    const res = await fetch("/api/videos", { method: "POST", body: form });
    setBusy(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: "Upload failed." }));
      setError(body.error ?? "Upload failed.");
      return;
    }
    const { slug } = (await res.json()) as { slug: string };
    router.push(`/videos/${slug}`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="card max-w-2xl space-y-5 p-6">
      <div>
        <label htmlFor="video-file" className="label">
          Video file
        </label>
        <input
          id="video-file"
          ref={fileRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          onChange={(e) => pick(e.target.files?.[0] ?? null)}
          className="mt-1.5 block w-full text-sm text-body file:mr-3 file:rounded-md file:border-0 file:bg-brand-light file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-dark"
          required
        />
        <p className="mt-1.5 text-xs text-muted">
          MP4, WebM or MOV, up to 400 MB. A thumbnail is captured automatically.
        </p>
      </div>

      {preview && (
        <div className="overflow-hidden rounded-lg border border-line bg-black">
          { }
          <video
            src={preview}
            onLoadedMetadata={onLoaded}
            onSeeked={onSeeked}
            muted
            playsInline
            preload="metadata"
            className="aspect-video w-full"
          />
        </div>
      )}

      <div>
        <label htmlFor="video-title" className="label">
          Title
        </label>
        <input
          id="video-title"
          name="title"
          required
          minLength={3}
          maxLength={140}
          placeholder="How we survey amphibian populations"
          className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2 text-base text-ink placeholder:text-muted focus:border-brand focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="video-topic" className="label">
          Topic <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id="video-topic"
          name="topic"
          maxLength={60}
          placeholder="Field methods"
          className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2 text-base text-ink placeholder:text-muted focus:border-brand focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="video-species" className="label">
          About an animal <span className="font-normal text-muted">(optional)</span>
        </label>
        <select
          id="video-species"
          name="speciesId"
          defaultValue=""
          className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2 text-base text-ink focus:border-brand focus:outline-none"
        >
          <option value="">Not about one animal</option>
          {species.map((s) => (
            <option key={s.id} value={s.id}>
              {s.commonName}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="video-description" className="label">
          Description <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="video-description"
          name="description"
          rows={4}
          maxLength={2000}
          placeholder="What this lesson covers, and anything a student should watch for."
          className="mt-1.5 w-full rounded-lg border border-line bg-surface p-3 text-base text-ink placeholder:text-muted focus:border-brand focus:outline-none"
        />
      </div>

      {error && <p className="text-sm text-error">{error}</p>}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={!file || busy} className="btn btn-primary disabled:opacity-50">
          {busy ? "Uploading…" : "Publish lesson"}
        </button>
        {duration !== null && (
          <span className="text-xs text-muted tabular-nums">
            {Math.floor(duration / 60)}m {Math.round(duration % 60)}s
            {poster ? " · thumbnail ready" : " · reading thumbnail…"}
          </span>
        )}
      </div>
    </form>
  );
}
