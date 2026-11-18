"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "./form-bits";
import { PhotoPicker, type ChosenPhoto } from "./photo-picker";
import { FoodWebAdmin } from "./food-web-admin";
import { CONSERVATION, DIETS, SPECIES_TYPES } from "@/lib/constants";

export type EditorRegion = { slug: string; name: string };

export type EditorValues = {
  dexNumber: string;
  commonName: string;
  scientificName: string;
  primaryType: string;
  secondaryType: string;
  diet: string;
  conservation: string;
  summary: string;
  description: string;
  funFact: string;
  habitat: string;
  ecosystem: string;
  kingdom: string;
  phylum: string;
  class: string;
  order: string;
  family: string;
  lengthCm: string;
  weightKg: string;
  lifespanYears: string;
  topSpeedKph: string;
  statSize: string;
  statWeight: string;
  statSpeed: string;
  statLifespan: string;
  statIntellect: string;
  statRarity: string;
  accentColor: string;
};

export const EMPTY_EDITOR: EditorValues = {
  dexNumber: "",
  commonName: "",
  scientificName: "",
  primaryType: "Mammal",
  secondaryType: "",
  diet: "Carnivore",
  conservation: "DD",
  summary: "",
  description: "",
  funFact: "",
  habitat: "",
  ecosystem: "",
  kingdom: "Animalia",
  phylum: "",
  class: "",
  order: "",
  family: "",
  lengthCm: "",
  weightKg: "",
  lifespanYears: "",
  topSpeedKph: "",
  statSize: "50",
  statWeight: "50",
  statSpeed: "50",
  statLifespan: "50",
  statIntellect: "50",
  statRarity: "50",
  accentColor: "",
};

type Props = {
  mode: "create" | "edit";
  initial: EditorValues;
  habitats: EditorRegion[];
  ecosystems: EditorRegion[];
  speciesId?: string;
  slug?: string;
  published?: boolean;
  currentPhoto?: ChosenPhoto | null;
  webCounts?: { eats: number; eatenBy: number };
};

export function SpeciesEditor({
  mode,
  initial,
  habitats,
  ecosystems,
  speciesId,
  slug,
  published = false,
  currentPhoto = null,
  webCounts = { eats: 0, eatenBy: 0 },
}: Props) {
  const router = useRouter();
  const [v, setV] = useState<EditorValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [isPublished, setIsPublished] = useState(published);

  function set<K extends keyof EditorValues>(key: K, value: EditorValues[K]) {
    setV((prev) => ({ ...prev, [key]: value }));
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setErrors({});
    setOk(null);

    const endpoint = mode === "create" ? "/api/admin/species" : `/api/admin/species/${speciesId}`;
    const res = await fetch(endpoint, {
      method: mode === "create" ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(v),
    });
    const body = await res.json();
    setBusy(false);

    if (!res.ok) {
      setError(body.error ?? "Could not save this record.");
      if (body.details) setErrors(body.details);
      // values stay exactly as typed — nothing is reset here
      return;
    }
    if (mode === "create") {
      router.push(`/dashboard/admin/species/${body.species.id}/edit?created=1`);
      router.refresh();
      return;
    }
    setOk("Saved.");
    router.refresh();
  }

  async function togglePublish() {
    if (!speciesId) return;
    setBusy(true);
    setError(null);
    setOk(null);
    const res = await fetch(`/api/admin/species/${speciesId}/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: !isPublished }),
    });
    const body = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(body.error ?? "Could not change the publication status.");
      return;
    }
    setIsPublished(body.species.published);
    setOk(body.species.published ? "Published. This animal is now public." : "Unpublished. It is a draft again.");
    router.refresh();
  }

  const title = mode === "create" ? "Add an animal" : v.commonName || "Edit animal";

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <form onSubmit={save} className="space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Link href="/dashboard/admin/species" className="text-base text-muted hover:text-ink">
              ← All species
            </Link>
            <h2 className="mt-1 text-lg font-semibold text-ink">{title}</h2>
          </div>
        </header>

        {error && <Alert>{error}</Alert>}
        {ok && <Alert kind="ok">{ok}</Alert>}

        <Group title="Identity" hint="Required for every record.">
          <Row>
            <Text label="Dex number" required value={v.dexNumber} onChange={(x) => set("dexNumber", x)}
              error={errors.dexNumber} inputMode="numeric" placeholder="25" />
            <Text label="Common name" required value={v.commonName} onChange={(x) => set("commonName", x)}
              error={errors.commonName} placeholder="Axolotl" />
          </Row>
          <Text label="Scientific name" required value={v.scientificName} onChange={(x) => set("scientificName", x)}
            error={errors.scientificName} placeholder="Ambystoma mexicanum"
            hint="Used first when searching Wikimedia Commons for a photo." />
          <Area label="Summary" required rows={3} value={v.summary} onChange={(x) => set("summary", x)}
            error={errors.summary} hint="One or two sentences. Shown on the card and at the top of the profile." />
        </Group>

        <Group title="Classification">
          <Row>
            <Select label="Primary type" required value={v.primaryType} onChange={(x) => set("primaryType", x)}
              error={errors.primaryType} options={SPECIES_TYPES.map((t) => [t, t])} />
            <Select label="Secondary type" value={v.secondaryType} onChange={(x) => set("secondaryType", x)}
              error={errors.secondaryType} options={[["", "None"], ...SPECIES_TYPES.map((t) => [t, t] as [string, string])]} />
          </Row>
          <Row>
            <Select label="Diet" required value={v.diet} onChange={(x) => set("diet", x)}
              error={errors.diet} options={DIETS.map((d) => [d, d])} />
            <Select label="Conservation status" required value={v.conservation} onChange={(x) => set("conservation", x)}
              error={errors.conservation}
              options={Object.entries(CONSERVATION).map(([k, c]) => [k, `${k} — ${c.label}`])} />
          </Row>
        </Group>

        <Group title="Where it lives" hint="Pick from the regions that already exist.">
          <Row>
            <Select label="Habitat" value={v.habitat} onChange={(x) => set("habitat", x)} error={errors.habitat}
              options={[["", "Not recorded"], ...habitats.map((h) => [h.slug, h.name] as [string, string])]} />
            <Select label="Ecosystem" value={v.ecosystem} onChange={(x) => set("ecosystem", x)} error={errors.ecosystem}
              options={[["", "Not recorded"], ...ecosystems.map((e) => [e.slug, e.name] as [string, string])]} />
          </Row>
        </Group>

        <Group title="Taxonomy" collapsible>
          <Row>
            <Text label="Kingdom" value={v.kingdom} onChange={(x) => set("kingdom", x)} error={errors.kingdom} />
            <Text label="Phylum" value={v.phylum} onChange={(x) => set("phylum", x)} error={errors.phylum} />
          </Row>
          <Row>
            <Text label="Class" value={v.class} onChange={(x) => set("class", x)} error={errors.class} />
            <Text label="Order" value={v.order} onChange={(x) => set("order", x)} error={errors.order} />
          </Row>
          <Text label="Family" value={v.family} onChange={(x) => set("family", x)} error={errors.family} />
        </Group>

        <Group title="Measurements" hint="Real-world figures. Leave blank if unknown — the profile says so honestly." collapsible>
          <Row>
            <Text label="Length" unit="cm" value={v.lengthCm} onChange={(x) => set("lengthCm", x)}
              error={errors.lengthCm} inputMode="decimal" />
            <Text label="Weight" unit="kg" value={v.weightKg} onChange={(x) => set("weightKg", x)}
              error={errors.weightKg} inputMode="decimal" />
          </Row>
          <Row>
            <Text label="Lifespan" unit="years" value={v.lifespanYears} onChange={(x) => set("lifespanYears", x)}
              error={errors.lifespanYears} inputMode="decimal" />
            <Text label="Top speed" unit="km/h" value={v.topSpeedKph} onChange={(x) => set("topSpeedKph", x)}
              error={errors.topSpeedKph} inputMode="decimal" />
          </Row>
        </Group>

        <Group
          title="Dex ratings"
          hint="Game-style scores from 0 to 100 for the stat bars. These are not measurements."
          collapsible
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {([
              ["statSize", "Size"],
              ["statWeight", "Mass"],
              ["statSpeed", "Speed"],
              ["statLifespan", "Longevity"],
              ["statIntellect", "Cognition"],
              ["statRarity", "Rarity"],
            ] as const).map(([key, label]) => (
              <Text key={key} label={label} value={v[key]} onChange={(x) => set(key, x)}
                error={errors[key]} inputMode="numeric" unit="/ 100" />
            ))}
          </div>
        </Group>

        <Group title="Facts and appearance" collapsible>
          <Area label="Description" rows={6} value={v.description} onChange={(x) => set("description", x)}
            error={errors.description} hint="The longer field-notes paragraph on the profile." />
          <Area label="One thing to remember" rows={2} value={v.funFact} onChange={(x) => set("funFact", x)}
            error={errors.funFact} />
          <Text label="Accent colour" value={v.accentColor} onChange={(x) => set("accentColor", x)}
            error={errors.accentColor} placeholder="#00c2a8"
            hint="Hex colour used for the illustration and stat bars. Leave blank for the default." />
        </Group>

        <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center gap-3 border-t border-line bg-surface/95 px-1 py-3 backdrop-blur">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Saving…" : mode === "create" ? "Create draft" : "Save changes"}
          </button>
          {mode === "edit" && slug && (
            <Link href={`/dex/${slug}${isPublished ? "" : "?preview=1"}`} className="btn btn-ghost btn-sm">
              Preview
            </Link>
          )}
          <Link href="/dashboard/admin/species" className="btn btn-ghost btn-sm">
            Cancel
          </Link>
          {mode === "create" && (
            <p className="text-sm text-muted">New records start as drafts and stay private until you publish.</p>
          )}
        </div>
      </form>

      <aside className="space-y-5 lg:sticky lg:top-20">
        {mode === "edit" && speciesId ? (
          <>
            <div className="card p-5">
              <h3 className="label">Publication</h3>
              <p className="mt-2 text-base text-body">
                {isPublished
                  ? "This animal is public. Edits keep the same URL."
                  : "This is a draft. Only curators can open it."}
              </p>
              <button type="button" onClick={togglePublish} disabled={busy}
                className={`btn mt-4 w-full ${isPublished ? "btn-ghost" : "btn-approve"}`}>
                {busy ? "…" : isPublished ? "Unpublish" : "Publish"}
              </button>
              {slug && (
                <p className="mt-2 break-all text-sm text-muted">
                  Public URL: <span className="text-body">/dex/{slug}</span>
                </p>
              )}
            </div>

            <PhotoPicker
              speciesId={speciesId}
              scientificName={v.scientificName}
              commonName={v.commonName}
              current={currentPhoto}
            />

            <FoodWebAdmin
              speciesId={speciesId}
              scientificName={v.scientificName}
              counts={webCounts}
            />
          </>
        ) : (
          <div className="card p-5">
            <h3 className="label">Photograph</h3>
            <p className="mt-2 text-base text-body">
              Save this draft first. The photo finder and manual upload appear once the record exists.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}

/* ---------- small field primitives, kept local to the editor ---------- */

function Group({
  title, hint, children, collapsible = false,
}: { title: string; hint?: string; children: React.ReactNode; collapsible?: boolean }) {
  const body = (
    <div className="space-y-3.5 pt-3.5">
      {hint && <p className="text-sm text-muted">{hint}</p>}
      {children}
    </div>
  );
  if (!collapsible) {
    return (
      <fieldset className="card p-5">
        <legend className="label px-1">{title}</legend>
        {body}
      </fieldset>
    );
  }
  return (
    <details className="card p-5" open>
      <summary className="label cursor-pointer select-none">{title}</summary>
      {body}
    </details>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-3.5 sm:grid-cols-2">{children}</div>;
}

let idSeq = 0;
function useFieldId(label: string) {
  const [id] = useState(() => `f-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${++idSeq}`);
  return id;
}

function Text({
  label, value, onChange, error, hint, required, placeholder, unit, inputMode,
}: {
  label: string; value: string; onChange: (v: string) => void;
  error?: string; hint?: string; required?: boolean; placeholder?: string; unit?: string;
  inputMode?: "numeric" | "decimal" | "text";
}) {
  const id = useFieldId(label);
  return (
    <div>
      <label htmlFor={id} className="label mb-1.5 block">
        {label}
        {required && <span className="ml-1 text-error">*</span>}
        {unit && <span className="ml-1 normal-case tracking-normal text-muted">({unit})</span>}
      </label>
      <input
        id={id}
        className="field"
        value={value}
        required={required}
        placeholder={placeholder}
        inputMode={inputMode}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 text-sm text-error">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

function Area({
  label, value, onChange, error, hint, required, rows = 4,
}: {
  label: string; value: string; onChange: (v: string) => void;
  error?: string; hint?: string; required?: boolean; rows?: number;
}) {
  const id = useFieldId(label);
  return (
    <div>
      <label htmlFor={id} className="label mb-1.5 block">
        {label}
        {required && <span className="ml-1 text-error">*</span>}
      </label>
      <textarea
        id={id}
        rows={rows}
        className="field resize-y"
        value={value}
        required={required}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 text-sm text-error">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

function Select({
  label, value, onChange, options, error, required,
}: {
  label: string; value: string; onChange: (v: string) => void;
  options: [string, string][]; error?: string; required?: boolean;
}) {
  const id = useFieldId(label);
  return (
    <div>
      <label htmlFor={id} className="label mb-1.5 block">
        {label}
        {required && <span className="ml-1 text-error">*</span>}
      </label>
      <select
        id={id}
        className="field"
        value={value}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map(([val, labelText]) => (
          <option key={val} value={val}>{labelText}</option>
        ))}
      </select>
      {error && <p id={`${id}-err`} className="mt-1.5 text-sm text-error">{error}</p>}
    </div>
  );
}
