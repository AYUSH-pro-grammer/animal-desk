"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Alert, Field } from "./form-bits";
import { ModelViewer } from "./model-viewer";
import { archetypeFor } from "./dex-card";
import { MAX_MODEL_BYTES, MODEL_FORMATS } from "@/lib/constants";

type Sp = {
  id: string; dexNumber: number; commonName: string; slug: string;
  primaryType: string; accentColor: string | null;
};

export function UploadStudio({ species, autoApprove }: { species: Sp[]; autoApprove: boolean }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [speciesId, setSpeciesId] = useState(species[0]?.id ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<string | null>(null);

  const selected = useMemo(() => species.find((s) => s.id === speciesId) ?? species[0], [species, speciesId]);

  function accept(f: File | null | undefined) {
    setError(null);
    setDone(null);
    if (!f) return;
    const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
    if (!(MODEL_FORMATS as readonly string[]).includes(ext)) {
      setError(`Only ${MODEL_FORMATS.join(" and ").toUpperCase()} files are supported — the viewer cannot read "${ext || "that"}".`);
      return;
    }
    if (f.size > MAX_MODEL_BYTES) {
      setError(`That file is ${(f.size / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_MODEL_BYTES / 1024 / 1024} MB.`);
      return;
    }
    if (localUrl) URL.revokeObjectURL(localUrl);
    setFile(f);
    setLocalUrl(URL.createObjectURL(f));
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) {
      setError("Choose a GLB file first.");
      return;
    }
    setError(null);
    setErrors({});
    setUploading(true);

    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", "model");
    const up = await fetch("/api/upload", { method: "POST", body: fd });
    const stored = await up.json();
    setUploading(false);
    if (!up.ok) {
      setError(stored.error ?? "Upload failed.");
      return;
    }

    setSubmitting(true);
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const res = await fetch("/api/models", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...data,
        speciesId,
        scale,
        url: stored.url,
        format: file.name.split(".").pop()!.toLowerCase(),
        fileSize: stored.size,
      }),
    });
    const body = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      setError(body.error ?? "Could not submit the model.");
      if (body.details) setErrors(body.details);
      return;
    }
    setDone(
      autoApprove
        ? "Published. Your model is live on the dex entry."
        : "Submitted. A curator will review it before it appears on the dex entry.",
    );
    setFile(null);
    if (localUrl) URL.revokeObjectURL(localUrl);
    setLocalUrl(null);
    form.reset();
    router.refresh();
  }

  const busy = uploading || submitting;

  return (
    <div className="grid lg:grid-cols-[1fr_1.1fr] gap-8 items-start">
      <form onSubmit={onSubmit} className="card p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold leading-[1.3] text-ink">Contribute a 3D model</h2>
          <p className="mt-1.5 text-sm text-muted">
            Drop a GLB and it renders immediately, right here, before anything is sent.
            {autoApprove ? " Curator uploads publish straight away." : " Curators review it before it goes live."}
          </p>
        </div>

        {error && <Alert>{error}</Alert>}
        {done && <Alert kind="ok">{done}</Alert>}

        {/* dropzone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); accept(e.dataTransfer.files?.[0]); }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") inputRef.current?.click(); }}
          className={`cursor-pointer rounded-xl border-2 border-dashed px-5 py-8 text-center transition-colors ${
            dragging ? "border-brand bg-brand-light" : "border-line hover:border-muted"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
            className="sr-only"
            onChange={(e) => accept(e.target.files?.[0])}
          />
          {file ? (
            <>
              <p className="text-sm text-brand">{file.name}</p>
              <p className="mt-1 text-xs text-muted">
                {(file.size / 1024 / 1024).toFixed(2)} MB · previewing now · click to replace
              </p>
            </>
          ) : (
            <>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" className="mx-auto text-muted" aria-hidden>
                <path d="M12 3v11M8 7l4-4 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <p className="mt-2.5 text-sm text-body">Drop a GLB here, or click to choose</p>
              <p className="mt-1 text-xs text-muted">
                {MODEL_FORMATS.join(", ").toUpperCase()} only · up to {MAX_MODEL_BYTES / 1024 / 1024} MB
              </p>
            </>
          )}
        </div>

        <div>
          <label htmlFor="speciesId" className="label block mb-1.5">Species</label>
          <select
            id="speciesId"
            className="field"
            value={speciesId}
            onChange={(e) => setSpeciesId(e.target.value)}
          >
            {species.map((s) => (
              <option key={s.id} value={s.id}>
                #{String(s.dexNumber).padStart(3, "0")} — {s.commonName}
              </option>
            ))}
          </select>
        </div>

        <Field label="Model title" name="title" required error={errors.title}
          placeholder="Snow leopard — static pose, 12k tris" />

        <div>
          <label htmlFor="scale" className="label block mb-1.5">
            Display scale — <span className="text-brand">{scale.toFixed(2)}×</span>
          </label>
          <input
            id="scale" type="range" min={0.05} max={5} step={0.05} value={scale}
            onChange={(e) => setScale(Number(e.target.value))}
            className="w-full accent-[var(--color-brand)]"
          />
          <p className="mt-1 text-xs text-muted">Adjust until the model fills the frame sensibly in the preview.</p>
        </div>

        <Field label="Credit" name="credit" error={errors.credit} placeholder="Who modelled it, and from what source" />
        <Field label="Notes for the curator" name="notes" as="textarea" rows={3} error={errors.notes}
          placeholder="Anything the reviewer should know — poly count, rigging, source references." />

        <button className="btn btn-primary w-full" disabled={busy || !file}>
          {uploading ? "Uploading…" : submitting ? "Submitting…" : autoApprove ? "Publish model" : "Submit for review"}
        </button>
      </form>

      <div className="card overflow-hidden lg:sticky lg:top-20">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <h3 className="label !text-xs">Live preview</h3>
          <p className="text-xs text-muted">
            {selected ? `#${String(selected.dexNumber).padStart(3, "0")} ${selected.commonName}` : ""}
          </p>
        </div>
        <div className="h-[clamp(22rem,56vh,34rem)]">
          <ModelViewer
            url={localUrl}
            scale={scale}
            archetype={selected ? archetypeFor(selected) : "bigcat"}
            accent={selected?.accentColor ?? "#c99a3c"}
            caption={file ? file.name : "Reference form — drop a GLB to replace it"}
          />
        </div>
      </div>
    </div>
  );
}
