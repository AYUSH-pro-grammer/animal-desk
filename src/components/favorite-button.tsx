"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function FavoriteButton({
  speciesId,
  initial,
  signedIn,
  count,
}: {
  speciesId: string;
  initial: boolean;
  signedIn: boolean;
  count: number;
}) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [n, setN] = useState(count);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!signedIn) {
      router.push("/login?next=" + encodeURIComponent(location.pathname + location.search));
      return;
    }
    setBusy(true);
    const res = await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ speciesId }),
    });
    if (res.ok) {
      const data = await res.json();
      setOn(data.favorited);
      setN((v) => v + (data.favorited ? 1 : -1));
    }
    setBusy(false);
  }

  return (
    <button
      onClick={toggle}
      disabled={busy}
      className={`btn-favorite ${on ? "btn-favorite--active" : ""}`}
      aria-pressed={on}
    >
      <svg width="15" height="15" viewBox="0 0 16 16" fill={on ? "currentColor" : "none"} aria-hidden>
        <path
          d="M8 13.5S2 10 2 6.2A3.2 3.2 0 0 1 8 4.6a3.2 3.2 0 0 1 6 1.6C14 10 8 13.5 8 13.5Z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
      {on ? "Saved" : "Save"}
      <span className="tabular-nums opacity-60">{n}</span>
    </button>
  );
}
