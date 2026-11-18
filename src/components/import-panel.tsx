"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Alert } from "./form-bits";
import { CSV_TEMPLATE } from "@/lib/csv";

type Issue = { field: string; message: string };
type Change = { field: string; from: string; to: string };
type Row = {
  line: number;
  action: "create" | "update" | "reject";
  dexNumber: number | null;
  commonName: string;
  changes: Change[];
  issues: Issue[];
  publishedLabel: string;
};
type Preview = {
  rows: Row[];
  creates: number;
  updates: number;
  rejects: number;
  unknownColumns: string[];
};
type Committed = { created: number; updated: number; rejected: number };

export function ImportPanel() {
  const ref = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [committed, setCommitted] = useState<Committed | null>(null);
  const [busy, setBusy] = useState<"preview" | "commit" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(mode: "preview" | "commit", f: File) {
    setBusy(mode);
    setError(null);
    const fd = new FormData();
    fd.append("file", f);
    fd.append("mode", mode);
    const res = await fetch("/api/import/species", { method: "POST", body: fd });
    const data = await res.json();
    setBusy(null);
    if (!res.ok) {
      setError(data.error ?? "The import failed.");
      return null;
    }
    return data;
  }

  async function onPick(f: File) {
    setCommitted(null);
    setPreview(null);
    setFile(f);
    const data = await send("preview", f);
    if (data) setPreview(data);
  }

  async function confirm() {
    if (!file) return;
    const data = await send("commit", file);
    if (data) {
      setCommitted(data);
      setPreview(null);
      setFile(null);
      if (ref.current) ref.current.value = "";
    }
  }

  function cancel() {
    setPreview(null);
    setFile(null);
    setError(null);
    if (ref.current) ref.current.value = "";
  }

  function downloadTemplate() {
    const blob = new Blob([CSV_TEMPLATE], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "species-template.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const willChange = preview ? preview.creates + preview.updates : 0;

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Bulk species import</h2>
          <p className="mt-1.5 text-base leading-[1.6] text-body">
            Choosing a file only previews it. Nothing is written until you confirm.
          </p>
        </div>
        <Link href="/dashboard/admin/species" className="btn btn-ghost btn-sm">
          Back to species
        </Link>
      </div>

      <div className="card mt-5 p-6">
        {error && <div className="mb-4"><Alert>{error}</Alert></div>}

        <div className="flex flex-wrap gap-3">
          <input
            ref={ref}
            id="csv-file"
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onPick(f);
            }}
          />
          <button className="btn btn-primary" disabled={busy !== null} onClick={() => ref.current?.click()}>
            {busy === "preview" ? "Reading…" : "Choose a CSV"}
          </button>
          <button className="btn btn-ghost" onClick={downloadTemplate}>
            Download template
          </button>
        </div>

        {committed && (
          <div className="mt-5">
            <Alert kind="ok">
              Imported: {committed.created} created, {committed.updated} updated,{" "}
              {committed.rejected} rejected.
            </Alert>
            <Link href="/dashboard/admin/species" className="btn btn-ghost btn-sm mt-3">
              Review the catalogue
            </Link>
          </div>
        )}

        {preview && (
          <div className="mt-6">
            <div className="grid grid-cols-3 gap-3">
              {[
                ["Will create", preview.creates, "text-success"],
                ["Will update", preview.updates, "text-brand-dark"],
                ["Rejected", preview.rejects, preview.rejects ? "text-error" : "text-muted"],
              ].map(([l, n, c]) => (
                <div key={l as string} className="border-t border-line pt-2.5">
                  <p className="label">{l as string}</p>
                  <p className={`text-xl font-bold tabular-nums ${c as string}`}>{n as number}</p>
                </div>
              ))}
            </div>

            {preview.unknownColumns.length > 0 && (
              <div className="mt-4">
                <Alert kind="info">
                  Ignoring unrecognised {preview.unknownColumns.length === 1 ? "column" : "columns"}:{" "}
                  {preview.unknownColumns.join(", ")}.
                </Alert>
              </div>
            )}

            <ul className="mt-4 divide-y divide-line border-y border-line">
              {preview.rows.map((r) => (
                <li key={r.line} className="py-3">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="label">Line {r.line}</span>
                    <span
                      className={`badge ${
                        r.action === "create"
                          ? "bg-success/12 text-success"
                          : r.action === "update"
                            ? "badge--model"
                            : "bg-error/10 text-error"
                      }`}
                    >
                      {r.action}
                    </span>
                    <span className="text-base font-semibold text-ink">
                      {r.commonName || "(no name)"}
                    </span>
                    {r.dexNumber !== null && (
                      <span className="text-sm tabular-nums text-muted">
                        #{String(r.dexNumber).padStart(3, "0")}
                      </span>
                    )}
                    {r.action !== "reject" && (
                      <span className="text-sm text-muted">→ {r.publishedLabel}</span>
                    )}
                  </div>

                  {r.issues.length > 0 && (
                    <ul className="mt-1.5 space-y-0.5">
                      {r.issues.map((i, k) => (
                        <li key={k} className="text-sm text-error">
                          <span className="font-semibold">{i.field}</span>: {i.message}
                        </li>
                      ))}
                    </ul>
                  )}

                  {r.action === "update" && (
                    <div className="mt-1.5 text-sm text-body">
                      {r.changes.length === 0 ? (
                        <span className="text-muted">No field changes — stored values are kept.</span>
                      ) : (
                        <ul className="space-y-0.5">
                          {r.changes.map((c, k) => (
                            <li key={k}>
                              <span className="font-semibold text-ink">{c.field}</span>:{" "}
                              <span className="text-muted line-through">{c.from}</span> → {c.to}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button className="btn btn-primary" disabled={busy !== null || willChange === 0} onClick={confirm}>
                {busy === "commit"
                  ? "Importing…"
                  : willChange === 0
                    ? "Nothing to import"
                    : `Import ${willChange} ${willChange === 1 ? "record" : "records"}`}
              </button>
              <button className="btn btn-ghost" onClick={cancel} disabled={busy !== null}>
                Cancel
              </button>
              <p className="text-sm text-muted">
                Cancelling writes nothing. Rejected rows are never imported.
              </p>
            </div>
          </div>
        )}
      </div>

      <details className="card mt-5 p-5">
        <summary className="cursor-pointer text-base font-semibold text-ink">Expected columns</summary>
        <pre className="scroll-thin mt-3 overflow-x-auto rounded-lg bg-subtle p-3 text-xs leading-relaxed text-body">
{CSV_TEMPLATE}
        </pre>
        <p className="mt-2 text-sm text-muted">
          Required: dexNumber, commonName, scientificName, primaryType, diet, conservation, summary.
          Rows are matched on dexNumber. Blank optional columns keep the stored value on an update;
          clear a value in the single-entry editor instead. `published` accepts draft or published.
        </p>
      </details>
    </div>
  );
}
