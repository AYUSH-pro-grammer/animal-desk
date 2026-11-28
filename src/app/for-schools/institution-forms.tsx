"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Field } from "@/components/form-bits";

type Kind = "school" | "mentor";

export function InstitutionForms({ initialKind }: { initialKind: Kind }) {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>(initialKind);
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
      body: JSON.stringify({ ...data, kind }),
    });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error ?? "Could not send the application.");
      if (body.details) setErrors(body.details);
      setBusy(false);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="mt-10">
      <div role="tablist" aria-label="Application type" className="grid gap-2 sm:grid-cols-2">
        {([
          ["school", "Register a school", "For the institution. You get teacher seats once a curator approves it."],
          ["mentor", "Apply to mentor", "For an individual scientist or educator, with no school attached."],
        ] as const).map(([key, title, blurb]) => (
          <button
            key={key}
            role="tab"
            aria-selected={kind === key}
            onClick={() => setKind(key)}
            className={`card p-4 text-left transition-colors ${
              kind === key ? "!border-brand bg-brand-light" : "hover:!border-muted"
            }`}
          >
            <span className={`block text-md font-semibold ${kind === key ? "text-brand-dark" : "text-ink"}`}>
              {title}
            </span>
            <span className="mt-1 block text-base leading-[1.55] text-body">{blurb}</span>
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="card mt-5 space-y-4 p-6">
        <p className="label">{kind === "school" ? "School details" : "Mentor application"}</p>
        {error && <Alert>{error}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={kind === "school" ? "Contact name" : "Full name"} name="name" required
            error={errors.name} autoComplete="name" />
          <Field label="Email" name="email" type="email" required error={errors.email} autoComplete="email" />
        </div>
        <Field label="Password" name="password" type="password" required error={errors.password}
          hint="At least 8 characters." autoComplete="new-password" />

        {kind === "school" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="School name" name="schoolName" required error={errors.schoolName} />
              <Field label="Website" name="website" type="url" error={errors.website} placeholder="https://" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="City" name="city" error={errors.city} />
              <Field label="Country" name="country" error={errors.country} />
            </div>
            <Field label="About the school" name="about" as="textarea" rows={3} error={errors.about}
              hint="Curators read this. Mention size, board, and why you want in." />
          </>
        ) : (
          <>
            <Field label="Headline" name="headline" required error={errors.headline}
              placeholder="Marine biologist — cephalopod cognition"
              hint="One line, shown on your public profile." />
            <Field label="Bio" name="bio" as="textarea" rows={5} required error={errors.bio}
              hint="A couple of paragraphs. This is the main thing a curator reads." />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Areas of expertise" name="expertise" required error={errors.expertise}
                placeholder="Herpetology, Field methods" hint="Comma separated." />
              <Field label="Experience" name="experience" error={errors.experience}
                placeholder="8 years, Okinawa Institute" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Website" name="website" type="url" error={errors.website} placeholder="https://" />
              <Field label="LinkedIn" name="linkedin" type="url" error={errors.linkedin} placeholder="https://" />
            </div>
            <Field label="Why do you want to mentor?" name="motivation" as="textarea" rows={3}
              error={errors.motivation} />
          </>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Sending…" : "Submit application"}
          </button>
          <p className="text-sm text-muted">
            You can sign in and browse immediately; approval unlocks the rest.
          </p>
        </div>
      </form>
    </div>
  );
}
