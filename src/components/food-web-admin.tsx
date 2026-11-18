"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "./form-bits";

/** Curator control: pull this animal's predators and prey from GloBI. */
export function FoodWebAdmin({
  speciesId,
  scientificName,
  counts,
}: {
  speciesId: string;
  scientificName: string;
  counts: { eats: number; eatenBy: number };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [current, setCurrent] = useState(counts);

  async function refresh() {
    setBusy(true);
    setError(null);
    setOk(null);
    const res = await fetch(`/api/admin/species/${speciesId}/foodweb`, { method: "POST" });
    const body = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(body.error ?? "Could not reach the interaction database.");
      return;
    }
    setCurrent({ eats: body.eats, eatenBy: body.eatenBy });
    setOk(
      body.eats === 0 && body.eatenBy === 0
        ? `No interactions are recorded for ${scientificName}. The web stays empty, which is honest.`
        : `Found ${body.eats} prey and ${body.eatenBy} predators.`,
    );
    router.refresh();
  }

  return (
    <section className="card p-5">
      <h3 className="label">Food web</h3>
      <p className="mt-2 text-base text-body">
        {current.eats === 0 && current.eatenBy === 0
          ? "Nothing stored yet."
          : `${current.eats} prey · ${current.eatenBy} predators on file.`}
      </p>
      {error && <div className="mt-3"><Alert>{error}</Alert></div>}
      {ok && <div className="mt-3"><Alert kind="ok">{ok}</Alert></div>}
      <button type="button" onClick={refresh} disabled={busy} className="btn btn-ghost btn-sm mt-3 w-full">
        {busy ? "Asking GloBI…" : current.eats || current.eatenBy ? "Refresh from GloBI" : "Fetch from GloBI"}
      </button>
      <p className="mt-2 text-sm text-muted">
        Looks up <span className="italic">{scientificName}</span> in the Global Biotic
        Interactions database. Replaces what is stored for this animal.
      </p>
    </section>
  );
}
