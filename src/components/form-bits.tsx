"use client";

import type { ReactNode } from "react";

export function Field({
  label, name, type = "text", required, placeholder, error, hint, defaultValue, autoComplete, as = "input", rows = 4, options,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  error?: string;
  hint?: string;
  defaultValue?: string;
  autoComplete?: string;
  as?: "input" | "textarea" | "select";
  rows?: number;
  options?: [string, string][];
}) {
  const id = `f-${name}`;
  return (
    <div>
      <label htmlFor={id} className="label block mb-1.5">
        {label}
        {required && <span className="text-error ml-1">*</span>}
      </label>
      {as === "textarea" ? (
        <textarea id={id} name={name} rows={rows} required={required} placeholder={placeholder} defaultValue={defaultValue}
          aria-invalid={error ? "true" : undefined} className="field resize-y" />
      ) : as === "select" ? (
        <select id={id} name={name} required={required} defaultValue={defaultValue} className="field">
          {options?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      ) : (
        <input id={id} name={name} type={type} required={required} placeholder={placeholder} defaultValue={defaultValue}
          autoComplete={autoComplete} aria-invalid={error ? "true" : undefined} className="field" />
      )}
      {error ? (
        <p className="mt-1.5 text-xs text-error">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function Alert({ kind = "error", children }: { kind?: "error" | "ok" | "info"; children: ReactNode }) {
  const styles = {
    error: "border-error/40 bg-error/10 text-error",
    ok: "border-success/40 bg-success/10 text-success",
    info: "border-brand bg-brand-light text-brand",
  }[kind];
  return <div className={`rounded-lg border px-3.5 py-2.5 text-sm ${styles}`}>{children}</div>;
}
