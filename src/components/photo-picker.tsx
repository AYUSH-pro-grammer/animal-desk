"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Alert } from "./form-bits";

export type ChosenPhoto = {
  url: string;
  credit: string | null;
  creator: string | null;
  workTitle: string | null;
  licenseName: string | null;
  licenseUrl: string | null;
  sourcePage: string | null;
  provider: string;
};

type Candidate = {
  id: string;
  title: string;
  thumbUrl: string;
  fullUrl: string;
  descriptionUrl: string;
  creator: string | null;
  licenseName: string | null;
  licenseUrl: string | null;
  width: number | null;
  height: number | null;
  credit: string;
};

export function PhotoPicker({
  speciesId,
  scientificName,
  commonName,
  current,
}: {
  speciesId: string;
  scientificName: string;
  commonName: string;
  current: ChosenPhoto | null;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [term, setTerm] = useState(scientificName || commonName);
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [providerError, setProviderError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [showManual, setShowManual] = useState(false);
  const [manualBusy, setManualBusy] = useState(false);
  const [manualErrors, setManualErrors] = useState<Record<string, string>>({});

  async function search() {
    setSearching(true);
    setError(null);
    setOk(null);
    setProviderError(null);
    const res = await fetch(
      `/api/admin/species/${speciesId}/photo/search?q=${encodeURIComponent(term)}`,
    );
    const body = await res.json();
    setSearching(false);
    if (!res.ok) {
      setError(body.error ?? "The search failed.");
      setCandidates([]);
      return;
    }
    setCandidates(body.candidates);
    if (body.providerError) {
      setProviderError(body.providerError);
      setShowManual(true);
    }
  }

  async function choose(c: Candidate) {
    setSavingId(c.id);
    setError(null);
    const res = await fetch(`/api/admin/species/${speciesId}/photo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(c),
    });
    const body = await res.json();
    setSavingId(null);
    if (!res.ok) {
      setError(body.error ?? "Could not save that photo.");
      return;
    }
    setOk("Photo saved with its credit.");
    setCandidates(null);
    router.refresh();
  }

  async function uploadManual(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setManualErrors({ file: "Choose an image file." });
      return;
    }
    setManualBusy(true);
    setError(null);
    setManualErrors({});
    const fd = new FormData(e.currentTarget);
    fd.set("file", file);
    const res = await fetch(`/api/admin/species/${speciesId}/photo`, { method: "POST", body: fd });
    const body = await res.json();
    setManualBusy(false);
    if (!res.ok) {
      setError(body.error ?? "Could not save that photo.");
      if (body.details) setManualErrors(body.details);
      return;
    }
    setOk("Photo uploaded with its credit.");
    setShowManual(false);
    router.refresh();
  }

  async function removePhoto() {
    setError(null);
    const res = await fetch(`/api/admin/species/${speciesId}/photo`, { method: "DELETE" });
    if (!res.ok) {
      setError("Could not remove the photo.");
      return;
    }
    setOk("Photo removed. The illustration is shown again.");
    router.refresh();
  }

  return (
    <section className="card p-5">
      <h3 className="label">Photograph</h3>

      {current ? (
        <div className="mt-3">
          <div className="preview overflow-hidden rounded-md border border-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current.url} alt={`Current photo of ${commonName}`} className="aspect-[4/3] w-full object-contain" />
          </div>
          <p className="mt-2 text-sm text-body">{current.credit}</p>
          {current.sourcePage && (
            <a
              href={current.sourcePage}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-1 inline-block text-sm font-semibold text-brand-dark hover:underline"
            >
              File page ↗
            </a>
          )}
          <button type="button" onClick={removePhoto} className="btn btn-ghost btn-sm mt-3 w-full">
            Remove photo
          </button>
        </div>
      ) : (
        <p className="mt-2 text-base text-body">
          No photo yet — the generated illustration is shown. A photo is optional.
        </p>
      )}

      {error && <div className="mt-3"><Alert>{error}</Alert></div>}
      {ok && <div className="mt-3"><Alert kind="ok">{ok}</Alert></div>}
      {providerError && (
        <div className="mt-3">
          <Alert kind="info">{providerError} You can still upload a file below.</Alert>
        </div>
      )}

      <div className="mt-4 border-t border-line pt-4">
        <label htmlFor="commons-term" className="label mb-1.5 block">
          Find photo on Wikimedia Commons
        </label>
        <div className="flex gap-2">
          <input
            id="commons-term"
            className="field"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Scientific name"
          />
          <button type="button" onClick={search} disabled={searching || term.trim().length < 3}
            className="btn btn-ghost btn-sm shrink-0">
            {searching ? "…" : "Find"}
          </button>
        </div>
        <p className="mt-1.5 text-sm text-muted">
          Searches by scientific name. Check the photo really shows this animal before choosing it.
        </p>
      </div>

      {candidates && candidates.length === 0 && !providerError && (
        <p className="mt-3 text-base text-muted">
          No reusable images matched. Try the common name, or upload a file below.
        </p>
      )}

      {candidates && candidates.length > 0 && (
        <ul className="mt-3 space-y-2">
          {candidates.map((c) => (
            <li key={c.id} className="rounded-md border border-line p-2">
              <div className="flex gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.thumbUrl} alt="" className="h-16 w-16 shrink-0 rounded bg-player object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{c.title}</p>
                  <p className="truncate text-xs text-muted">{c.creator ?? "Unknown author"}</p>
                  <p className="text-xs text-brand-dark">{c.licenseName}</p>
                  <a href={c.descriptionUrl} target="_blank" rel="noreferrer noopener"
                    className="text-xs text-muted underline hover:text-ink">
                    File page ↗
                  </a>
                </div>
              </div>
              <button type="button" onClick={() => choose(c)} disabled={savingId !== null}
                className="btn btn-primary btn-sm mt-2 w-full">
                {savingId === c.id ? "Saving…" : "Use this photo"}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 border-t border-line pt-4">
        <button type="button" onClick={() => setShowManual((s) => !s)}
          className="text-base font-semibold text-brand-dark hover:underline">
          {showManual ? "Hide manual upload" : "Upload a file instead"}
        </button>

        {showManual && (
          <form onSubmit={uploadManual} className="mt-3 space-y-3">
            <div>
              <label htmlFor="manual-file" className="label mb-1.5 block">Image file</label>
              <input id="manual-file" ref={fileRef} name="file" type="file"
                accept="image/png,image/jpeg,image/webp,image/avif" className="field !py-2" />
              {manualErrors.file && <p className="mt-1.5 text-sm text-error">{manualErrors.file}</p>}
            </div>
            <ManualField name="creator" label="Photographer" required error={manualErrors.creator} />
            <ManualField name="workTitle" label="Title of the work" />
            <ManualField name="licenseName" label="Licence" required error={manualErrors.licenseName}
              placeholder="CC BY 4.0" />
            <ManualField name="licenseUrl" label="Licence link" placeholder="https://" />
            <ManualField name="sourcePage" label="Source page" placeholder="https://" />
            <ManualField name="modificationNote" label="Changes made" placeholder="Cropped" />
            <button className="btn btn-primary btn-sm w-full" disabled={manualBusy}>
              {manualBusy ? "Uploading…" : "Save photo and credit"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

function ManualField({
  name, label, required, placeholder, error,
}: { name: string; label: string; required?: boolean; placeholder?: string; error?: string }) {
  const id = `manual-${name}`;
  return (
    <div>
      <label htmlFor={id} className="label mb-1.5 block">
        {label}
        {required && <span className="ml-1 text-error">*</span>}
      </label>
      <input id={id} name={name} className="field" placeholder={placeholder}
        aria-invalid={error ? "true" : undefined} />
      {error && <p className="mt-1.5 text-sm text-error">{error}</p>}
    </div>
  );
}
