"use client";

import { useState } from "react";
import { TileMap, type Overlay } from "./tile-map";

/**
 * Where this animal has actually been recorded. Two independent sources, so a
 * reader can see the difference between museum records and what people are
 * photographing today.
 */
export function SpeciesMap({
  commonName,
  gbifKey,
  inatId,
}: {
  commonName: string;
  gbifKey: number | null;
  inatId: number | null;
}) {
  const sources = [
    gbifKey ? ("gbif" as const) : null,
    inatId ? ("inat" as const) : null,
  ].filter(Boolean) as ("gbif" | "inat")[];

  const [source, setSource] = useState<"gbif" | "inat">(sources[0] ?? "gbif");

  if (sources.length === 0) {
    return (
      <div className="card p-8 text-center">
        <p className="text-md font-semibold text-ink">No range data for this animal.</p>
        <p className="mx-auto mt-2 max-w-md text-base leading-[1.6] text-body">
          Neither GBIF nor iNaturalist has records filed under this scientific name, so there is
          nothing honest to draw on a map.
        </p>
      </div>
    );
  }

  const overlays: Overlay[] =
    source === "gbif" && gbifKey
      ? [
          {
            url: (z, x, y) =>
              `https://api.gbif.org/v2/map/occurrence/density/${z}/${x}/${y}@1x.png` +
              `?taxonKey=${gbifKey}&style=classic.poly&bin=hex&hexPerTile=32`,
            opacity: 0.85,
          },
        ]
      : inatId
        ? [
            {
              url: (z, x, y) => `https://api.inaturalist.org/v1/heatmap/${z}/${x}/${y}.png?taxon_id=${inatId}`,
              opacity: 0.8,
            },
          ]
        : [];

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <p className="label">Recorded sightings</p>
        {sources.length > 1 && (
          <div className="flex gap-1" role="group" aria-label="Map data source">
            {sources.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSource(s)}
                aria-pressed={source === s}
                className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  source === s
                    ? "border-brand bg-brand-light text-brand-dark"
                    : "border-line text-muted hover:text-ink"
                }`}
              >
                {s === "gbif" ? "Museum records" : "Citizen sightings"}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="p-3">
        <TileMap
          center={{ lat: 15, lon: 10 }}
          zoom={1}
          minZoom={1}
          maxZoom={10}
          height="24rem"
          overlays={overlays}
          description={`World map showing where ${commonName} has been recorded`}
        />
      </div>

      <p className="border-t border-line px-4 py-2.5 text-xs leading-[1.6] text-muted">
        {source === "gbif" ? (
          <>
            Occurrence density from{" "}
            <a href="https://www.gbif.org" target="_blank" rel="noreferrer noopener"
              className="font-semibold text-brand-dark hover:underline">GBIF</a>
            : specimens and surveys published by museums and research institutions.
          </>
        ) : (
          <>
            Observation heatmap from{" "}
            <a href="https://www.inaturalist.org" target="_blank" rel="noreferrer noopener"
              className="font-semibold text-brand-dark hover:underline">iNaturalist</a>
            : sightings uploaded and identified by people. Denser where more people look.
          </>
        )}{" "}
        An empty map means nobody has published records under this name, not that the animal is
        absent.
      </p>
    </div>
  );
}
