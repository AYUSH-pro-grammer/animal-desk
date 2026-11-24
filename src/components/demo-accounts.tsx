"use client";

import { useState } from "react";

const DEMO: [string, string, string][] = [
  ["Curator", "admin@virtualzoo.org", "admin1234"],
  ["School", "principal@greenwood.edu", "school1234"],
  ["Teacher", "teacher@greenwood.edu", "teacher1234"],
  ["Student", "student@greenwood.edu", "student1234"],
  ["Mentor", "ayush@virtualzoo.org", "mentor1234"],
  ["Mentor", "samarat@virtualzoo.org", "mentor1234"],
];

/** Folded away so the sign-in page stays simple, but one click from the demo. */
export function DemoAccounts() {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-8 border-t border-line pt-5">
      <button
        type="button"
        className="text-sm font-semibold text-muted hover:text-ink"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        {open ? "Hide demo accounts" : "Show demo accounts"}
      </button>
      {open && (
        <ul className="mt-3 space-y-2">
          {DEMO.map(([role, email, password]) => (
            <li key={email} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-line pb-2 last:border-0">
              <span className="text-sm font-semibold text-ink">{role}</span>
              <span className="text-xs text-muted">{email}</span>
              <span className="text-xs text-brand-dark">{password}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
