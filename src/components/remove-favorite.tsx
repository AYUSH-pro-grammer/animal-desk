"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function RemoveFavorite({ speciesId, name }: { speciesId: string; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function remove() {
    setBusy(true);
    setError(false);
    const res = await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ speciesId }),
    });
    setBusy(false);
    if (!res.ok) {
      setError(true);
      return;
    }
    router.refresh();
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={remove}
        disabled={busy}
        className="btn btn-ghost btn-sm w-full"
      >
        {busy ? "Removing…" : `Remove${error ? " — try again" : ""}`}
      </button>
      {error && (
        <p role="alert" className="mt-1 text-xs text-error">
          Could not remove {name}. Check your connection and try again.
        </p>
      )}
    </div>
  );
}
