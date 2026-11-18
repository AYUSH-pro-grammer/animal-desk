/**
 * Where an animal has been seen.
 *
 * Two free, key-free tile services, used as raster layers over OpenStreetMap:
 *   GBIF   occurrence density — museum and survey records, global and historic
 *   iNat   observation heatmap — citizen-science sightings, dense and recent
 *
 * Tiles are requested by the viewer's browser straight from the provider, so
 * this server only ever resolves the id each service needs.
 */
import { db } from "@/lib/db";
import { TtlCache } from "@/lib/cache";

const GBIF = process.env.GBIF_ENDPOINT ?? "https://api.gbif.org/v1";
const UA = "VirtualZoo-Classroom-Catalogue/1.0 (educational species catalogue)";

const keyCache = new TtlCache<MapKeys>(24 * 60 * 60_000, 2000);

export type MapKeys = {
  /** GBIF usage key for the occurrence density layer */
  gbifKey: number | null;
  /** iNaturalist taxon id for the observation heatmap */
  inatId: number | null;
};

async function fetchJson(url: string) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(9000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/**
 * Resolves the two provider ids for a scientific name. Cached for a day:
 * a taxon key does not change, and a map should never wait on a lookup twice.
 */
export async function resolveMapKeys(scientificName: string): Promise<MapKeys> {
  const name = scientificName.trim();
  if (!name) return { gbifKey: null, inatId: null };

  return keyCache.wrap(name.toLowerCase(), async () => {
    const [gbif, inat] = await Promise.allSettled([
      fetchJson(`${GBIF}/species/match?name=${encodeURIComponent(name)}&strict=false`),
      fetchJson(
        `https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(name)}&rank=species&per_page=1`,
      ),
    ]);

    const gbifKey =
      gbif.status === "fulfilled"
        ? ((gbif.value as { speciesKey?: number; usageKey?: number }).speciesKey ??
           (gbif.value as { usageKey?: number }).usageKey ??
           null)
        : null;

    const inatId =
      inat.status === "fulfilled"
        ? ((inat.value as { results?: { id: number; name: string }[] }).results?.[0]?.id ?? null)
        : null;

    return { gbifKey, inatId };
  });
}

/** Habitat centres, so the dex-wide map has somewhere to put each animal. */
const HABITAT_POINTS: Record<string, { lat: number; lon: number }> = {
  savanna: { lat: -2.3, lon: 34.8 },
  rainforest: { lat: -3.4, lon: -62.2 },
  "open-ocean": { lat: -20, lon: -140 },
  "coral-reef": { lat: -18.3, lon: 147.7 },
  "arctic-tundra": { lat: 71, lon: -42 },
  "temperate-forest": { lat: 48, lon: 11 },
  wetland: { lat: 26.3, lon: -80.8 },
  mountain: { lat: 29.6, lon: 85.3 },
  desert: { lat: 23.4, lon: 12.5 },
  grassland: { lat: 43.5, lon: -100.3 },
};

const ECOSYSTEM_POINTS: Record<string, { lat: number; lon: number }> = {
  "east-african-savanna": { lat: -2.3, lon: 34.8 },
  "amazon-basin": { lat: -3.4, lon: -62.2 },
  "great-barrier-reef": { lat: -18.3, lon: 147.7 },
  "southern-ocean": { lat: -60, lon: 20 },
  "boreal-arctic": { lat: 66, lon: 25 },
  "southeast-asian-forests": { lat: 0.9, lon: 114.5 },
  "himalayan-highlands": { lat: 28.4, lon: 84.1 },
  "north-american-plains": { lat: 43.5, lon: -100.3 },
};

export type MappedSpecies = {
  slug: string;
  commonName: string;
  scientificName: string;
  primaryType: string;
  conservation: string;
  accentColor: string | null;
  lat: number;
  lon: number;
  regionName: string;
};

/**
 * Every published animal placed on the world map by the region it is filed
 * under. These are region markers, not sighting records — the per-species
 * page shows the real observation data.
 */
export async function mappedSpecies(): Promise<MappedSpecies[]> {
  const rows = await db.species.findMany({
    where: { published: true },
    select: {
      slug: true, commonName: true, scientificName: true, primaryType: true,
      conservation: true, accentColor: true,
      habitat: { select: { slug: true, name: true } },
      ecosystem: { select: { slug: true, name: true } },
    },
    orderBy: { dexNumber: "asc" },
  });

  const placed: MappedSpecies[] = [];
  const seenAt = new Map<string, number>();

  for (const r of rows) {
    const point =
      (r.ecosystem && ECOSYSTEM_POINTS[r.ecosystem.slug]) ||
      (r.habitat && HABITAT_POINTS[r.habitat.slug]);
    if (!point) continue;

    const regionName = r.ecosystem?.name ?? r.habitat?.name ?? "";
    // fan overlapping markers out in a small spiral so none hides another
    const key = `${point.lat},${point.lon}`;
    const n = seenAt.get(key) ?? 0;
    seenAt.set(key, n + 1);
    const angle = n * 2.399; // golden angle keeps the spread even
    const radius = n === 0 ? 0 : 1.6 * Math.sqrt(n);

    placed.push({
      slug: r.slug,
      commonName: r.commonName,
      scientificName: r.scientificName,
      primaryType: r.primaryType,
      conservation: r.conservation,
      accentColor: r.accentColor,
      lat: point.lat + radius * Math.sin(angle),
      lon: point.lon + radius * Math.cos(angle),
      regionName,
    });
  }

  return placed;
}
