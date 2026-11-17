"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Field } from "./form-bits";

export function TeacherManager({
  seatsUsed, seatLimit, approved,
}: { seatsUsed: number; seatLimit: number; approved: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [ok, setOk] = useState<string | null>(null);

  const left = Math.max(0, seatLimit - seatsUsed);
  const full = left === 0;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setErrors({});
    setOk(null);
    const form = e.currentTarget;
    const res = await fetch("/api/school/teachers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not create that teacher.");
      if (data.details) setErrors(data.details);
      return;
    }
    setOk(`${data.teacher.name} can now sign in. ${data.seatsLeft} seat${data.seatsLeft === 1 ? "" : "s"} left.`);
    form.reset();
    router.refresh();
  }

  return (
    <aside className="card p-5 lg:sticky lg:top-20">
      <h2 className="label">Seats</h2>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-lg font-semibold leading-[1.3] tabular-nums text-brand">{seatsUsed}</span>
        <span className="text-muted">of {seatLimit} used</span>
      </div>
      <div className="mt-3 flex gap-1" aria-hidden>
        {Array.from({ length: seatLimit }, (_, i) => (
          <div
            key={i}
            className={`h-1.5 flex-1 rounded-sm ${i < seatsUsed ? "bg-brand" : "bg-line"}`}
          />
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">
        {full ? "Every seat is in use. A curator can raise the limit." : `${left} seat${left === 1 ? "" : "s"} available.`}
      </p>

      <hr className="my-5 border-t border-line" />

      <h3 className="label">Create a teacher account</h3>
      <form onSubmit={onSubmit} className="mt-3 space-y-3">
        {error && <Alert>{error}</Alert>}
        {ok && <Alert kind="ok">{ok}</Alert>}
        <Field label="Name" name="name" required error={errors.name} />
        <Field label="Email" name="email" type="email" required error={errors.email} />
        <Field label="Temporary password" name="password" type="password" required error={errors.password}
          hint="At least 8 characters. Share it with the teacher directly." />
        <button className="btn btn-primary w-full" disabled={busy || full || !approved}>
          {busy ? "Creating…" : full ? "No seats left" : !approved ? "Awaiting approval" : "Create teacher"}
        </button>
      </form>
    </aside>
  );
}
