"use client";

import { useMemo, useState } from "react";
import { TileMap, type MapMarker, type Overlay } from "./tile-map";
import { SPECIES_TYPES, TYPE_COLOR } from "@/lib/constants";
import type { MappedSpecies } from "@/lib/services/maps";

/**
 * GBIF taxon keys for the whole group, so the density layer covers every
 * animal on Earth in that class — not just the ones in this catalogue.
 */
const GBIF_GROUP_KEY: Record<string, number> = {
  all: 1, // Animalia
  Mammal: 359,
  Bird: 212,
  Reptile: 358,
  Amphibian: 131,
  Fish: 204,
  Insect: 216,
  Arachnid: 367,
  Mollusc: 52,
};

/** Every animal in the dex on one map, filtered by group. */
export function WorldMap({ species }: { species: MappedSpecies[] }) {
  const [type, setType] = useState<string>("all");
  const [density, setDensity] = useState(true);

  const present = useMemo(
    () => SPECIES_TYPES.filter((t) => species.some((s) => s.primaryType === t)),
    [species],
  );

  const shown = useMemo(
    () => (type === "all" ? species : species.filter((s) => s.primaryType === type)),
    [species, type],
  );

  const markers: MapMarker[] = useMemo(
    () =>
      shown.map((s) => ({
        id: s.slug,
        lat: s.lat,
        lon: s.lon,
        label: s.commonName,
        sublabel: `${s.scientificName} · ${s.regionName}`,
        color: s.accentColor ?? TYPE_COLOR[s.primaryType] ?? "#5c6070",
        href: `/dex/${s.slug}`,
      })),
    [shown],
  );

  const overlays: Overlay[] = useMemo(() => {
    if (!density) return [];
    const key = GBIF_GROUP_KEY[type] ?? GBIF_GROUP_KEY.all;
    return [
      {
        url: (z, x, y) =>
          `https://api.gbif.org/v2/map/occurrence/density/${z}/${x}/${y}@1x.png` +
          `?taxonKey=${key}&style=classic.poly&bin=hex&hexPerTile=24`,
        opacity: 0.5,
      },
    ];
  }, [density, type]);

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <p className="label" role="status" aria-live="polite">
            {shown.length} {shown.length === 1 ? "animal" : "animals"} placed
          </p>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-body">
            <input
              type="checkbox"
              checked={density}
              onChange={(e) => setDensity(e.target.checked)}
              className="accent-[var(--color-brand)]"
            />
            Global records
          </label>
        </div>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filter by group">
          <button
            type="button"
            onClick={() => setType("all")}
            aria-pressed={type === "all"}
            className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
              type === "all" ? "border-brand bg-brand-light text-brand-dark" : "border-line text-muted hover:text-ink"
            }`}
          >
            All
          </button>
          {present.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              aria-pressed={type === t}
              className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                type === t ? "border-brand bg-brand-light text-brand-dark" : "border-line text-muted hover:text-ink"
              }`}
            >
              <span
                className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle"
                style={{ backgroundColor: TYPE_COLOR[t] ?? "#5c6070" }}
              />
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="p-3">
        <TileMap
          center={{ lat: 15, lon: 10 }}
          zoom={2}
          minZoom={1}
          maxZoom={8}
          height="32rem"
          markers={markers}
          overlays={overlays}
          description={`World map with ${markers.length} animals from the dex placed by region${
            density ? ", over global occurrence density from GBIF" : ""
          }`}
        />
      </div>

      <p className="border-t border-line px-4 py-2.5 text-xs leading-[1.6] text-muted">
        <strong className="font-semibold text-body">Dots</strong> sit at the centre of the
        region an animal is filed under, spread out so none hides another — they mark a
        habitat, not a sighting.{" "}
        <strong className="font-semibold text-body">The shading</strong> is real occurrence
        density for the whole group from{" "}
        <a href="https://www.gbif.org" target="_blank" rel="noreferrer noopener"
          className="font-semibold text-brand-dark hover:underline">GBIF</a>
        , covering every species in that class worldwide, not only the ones catalogued here.
        Darker means more records — which also reflects where people survey.
      </p>
    </div>
  );
}
