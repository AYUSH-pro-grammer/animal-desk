"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { SessionPayload } from "@/lib/session";
import { ROLE_LABEL } from "@/lib/constants";

const NAV = [
  { href: "/dex", label: "Dex" },
  { href: "/map", label: "Map" },
  { href: "/food-chain", label: "Food chain" },
  { href: "/food-web", label: "Food web" },
  { href: "/videos", label: "Lessons" },
  { href: "/habitats", label: "Habitats" },
  { href: "/mentors", label: "Mentors" },
];

/** Shown to signed-out visitors only — these are application routes. */
const JOIN_NAV = [{ href: "/for-schools", label: "For schools" }];

export function SiteHeader({ session }: { session: SessionPayload | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  async function logout() {
    setBusy(true);
    await fetch("/api/auth/logout", { method: "POST" });
    setBusy(false);
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur-md">
      <div className="mx-auto max-w-[1400px] px-6 h-16 flex items-center gap-6">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <Mark />
          <span className="text-md font-bold tracking-tight text-ink">Virtual&nbsp;Zoo</span>
        </Link>

        <nav className="hidden md:flex items-center gap-1 ml-2">
          {NAV.map((n) => {
            const active = pathname === n.href || pathname.startsWith(n.href + "/");
            return (
              <Link
                key={n.href}
                href={n.href}
                className={`rounded-md px-3 py-1.5 text-base font-medium transition-colors ${
                  active ? "bg-brand-light text-brand-dark" : "text-body hover:bg-subtle hover:text-ink"
                }`}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>

        {!session && (
          <nav className="ml-1 hidden items-center gap-1 md:flex">
            {JOIN_NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`rounded-md px-3 py-1.5 text-base font-medium transition-colors ${
                  pathname.startsWith(n.href)
                    ? "bg-brand-light text-brand-dark"
                    : "text-body hover:bg-subtle hover:text-ink"
                }`}
              >
                {n.label}
              </Link>
            ))}
          </nav>
        )}

        <div className="flex-1" />

        {session ? (
          <div className="hidden md:flex items-center gap-2">
            <Link href="/dashboard" className="mr-1 hidden flex-col items-end leading-tight lg:flex">
              <span className="text-sm font-semibold text-ink">{session.name}</span>
              <span className="label">{ROLE_LABEL[session.role]}</span>
            </Link>
            {session.role === "ADMIN" && (
              <Link href="/dashboard/admin/species" className="btn btn-ghost btn-sm">
                Species
              </Link>
            )}
            <Link href="/dashboard" className="btn btn-ghost btn-sm">
              Dashboard
            </Link>
            <button onClick={logout} disabled={busy} className="btn btn-ghost btn-sm">
              {busy ? "…" : "Sign out"}
            </button>
          </div>
        ) : (
          <div className="hidden md:flex items-center gap-2">
            <Link href="/login" className="btn btn-ghost btn-sm">
              Sign in
            </Link>
            <Link href="/register" className="btn btn-primary btn-sm">
              Join
            </Link>
          </div>
        )}

        <button
          className="btn btn-ghost btn-sm md:hidden !px-2.5"
          onClick={() => setOpen((v) => !v)}
          aria-label="Menu"
          aria-expanded={open}
          aria-controls="mobile-nav"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
            <path d="M2 5h14M2 9h14M2 13h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {open && (
        <nav id="mobile-nav" className="md:hidden border-t border-line bg-surface px-6 py-3 flex flex-col gap-1">
          {[...NAV, ...(session ? [] : JOIN_NAV)].map((n) => (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setOpen(false)}
              className="rounded-md px-3 py-2 text-base font-medium text-body hover:bg-subtle"
            >
              {n.label}
            </Link>
          ))}
          <div className="mt-2 flex gap-2 border-t border-line pt-3">
            {session ? (
              <>
                <Link href="/dashboard" onClick={() => setOpen(false)} className="btn btn-ghost btn-sm flex-1">
                  Dashboard
                </Link>
                <button onClick={logout} disabled={busy} className="btn btn-ghost btn-sm flex-1">
                  {busy ? "…" : "Sign out"}
                </button>
              </>
            ) : (
              <>
                <Link href="/login" onClick={() => setOpen(false)} className="btn btn-ghost btn-sm flex-1">
                  Sign in
                </Link>
                <Link href="/register" onClick={() => setOpen(false)} className="btn btn-primary btn-sm flex-1">
                  Join
                </Link>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

function Mark() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden className="shrink-0">
      <circle cx="13" cy="13" r="12" fill="var(--color-brand-light)" />
      <circle cx="13" cy="13" r="8.5" fill="none" stroke="var(--color-brand)" strokeWidth="1.6" />
      <circle cx="13" cy="13" r="3.2" fill="var(--color-brand)" />
    </svg>
  );
}
