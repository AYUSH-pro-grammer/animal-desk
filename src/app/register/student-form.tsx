"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Field } from "@/components/form-bits";

export function StudentSignupForm() {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setErrors({});
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, kind: "student" }),
    });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error ?? "Could not create the account.");
      if (body.details) setErrors(body.details);
      setBusy(false);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <Field label="Full name" name="name" required error={errors.name} autoComplete="name" />
      <Field label="Email" name="email" type="email" required error={errors.email} autoComplete="email" />
      <Field label="Password" name="password" type="password" required error={errors.password}
        hint="At least 8 characters." autoComplete="new-password" />
      <button className="btn btn-primary w-full" disabled={busy}>
        {busy ? "Creating…" : "Create account"}
      </button>
    </form>
  );
}
