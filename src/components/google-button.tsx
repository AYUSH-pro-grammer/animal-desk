"use client";

import { useState } from "react";

/** Starts the Google flow, or explains why it is unavailable. */
export function GoogleButton({ next, configured }: { next: string; configured: boolean }) {
  const [open, setOpen] = useState(false);

  if (!configured) {
    return (
      <div>
        <button
          type="button"
          className="btn btn-ghost w-full"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          <GoogleMark muted />
          Continue with Google
        </button>
        {open && (
          <p className="mt-2 rounded-lg border border-line bg-subtle px-3.5 py-2.5 text-sm leading-[1.6] text-body">
            Google sign-in is not set up on this server yet. It needs a Google Cloud OAuth
            client; the README has the three steps. Email and password work in the meantime.
          </p>
        )}
      </div>
    );
  }

  return (
    <a href={`/api/auth/google/start?next=${encodeURIComponent(next)}`} className="btn btn-ghost w-full">
      <GoogleMark />
      Continue with Google
    </a>
  );
}

function GoogleMark({ muted = false }: { muted?: boolean }) {
  if (muted) {
    return (
      <svg width="17" height="17" viewBox="0 0 18 18" aria-hidden>
        <circle cx="9" cy="9" r="8" fill="none" stroke="var(--color-muted)" strokeWidth="1.4" />
        <path d="M9 5.5v7M5.5 9h7" stroke="var(--color-muted)" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="17" height="17" viewBox="0 0 18 18" aria-hidden>
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
    </svg>
  );
}
