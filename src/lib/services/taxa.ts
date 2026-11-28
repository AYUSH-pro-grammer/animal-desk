/**
 * Species lookup for the curator: search any animal by name, then pull enough
 * to start a draft.
 *
 *   iNaturalist  /v1/taxa?q=   common name, rank, iconic group, IUCN status
 *   GBIF         /v1/species/  the taxonomy backbone (kingdom .. family)
 *
 * Both are public and need no key. Neither is called on a public page load.
 */

const INAT = process.env.INAT_ENDPOINT ?? "https://api.inaturalist.org/v1";
const GBIF = process.env.GBIF_ENDPOINT ?? "https://api.gbif.org/v1";

const USER_AGENT =
  "VirtualZoo-Classroom-Catalogue/1.0 (educational species catalogue; taxonomy API client)";

const TIMEOUT_MS = Number(process.env.TAXA_TIMEOUT_MS ?? 10000);

/**
 * Search results change rarely and are read constantly, so they are cached for
 * fifteen minutes. The taxonomy backbone changes even less often.
 */
const searchCache = new TtlCache<TaxonPage>(15 * 60_000, 400);

/**
 * Public pages can trigger a lookup, so the process caps itself at 60 provider
 * calls a minute. A cache hit costs nothing against this; only a real request
 * does. Past the cap the public fall-through quietly shows nothing rather than
 * queueing traffic at a free service.
 */
const publicThrottle = new GlobalThrottle(60, 60_000);

export function tryPublicLookupSlot() {
  return publicThrottle.tryAcquire();
}

/** Cache-only read, used where a miss should not become a provider call. */
export function cachedSearch(query: string, perPage = 8): TaxonPage | undefined {
  return searchCache.peek(`${query.trim().toLowerCase()}|1|${perPage}`);
}
const taxonomyCache = new TtlCache<Taxonomy | null>(24 * 60 * 60_000, 1000);

import { GlobalThrottle, TtlCache } from "@/lib/cache";

export class TaxaUnavailable extends Error {}

export type Taxonomy = {
  kingdom: string | null;
  phylum: string | null;
  class: string | null;
  order: string | null;
  family: string | null;
};

export type TaxonPage = {
  results: TaxonResult[];
  page: number;
  hasMore: boolean;
  total: number;
};

export type TaxonResult = {
  id: number;
  scientificName: string;
  commonName: string | null;
  rank: string;
  /** our SPECIES_TYPES value, where the iconic group maps onto one */
  primaryType: string | null;
  /** IUCN code, where iNaturalist reports one */
  conservation: string | null;
  thumbUrl: string | null;
  photoAttribution: string | null;
  observations: number;
  wikipediaUrl: string | null;
  summary: string | null;
  taxonomy: Taxonomy | null;
  /** true for a family/order/class — a group of animals, not one species */
  isGroup: boolean;
};

/** iNaturalist's iconic taxon -> the dex's primary type. */
const ICONIC_TYPE: Record<string, string> = {
  Mammalia: "Mammal",
  Aves: "Bird",
  Reptilia: "Reptile",
  Amphibia: "Amphibian",
  Actinopterygii: "Fish",
  Elasmobranchii: "Fish",
  Insecta: "Insect",
  Arachnida: "Arachnid",
  Mollusca: "Mollusc",
};

/** iNaturalist status names -> IUCN codes. */
const STATUS_CODE: Record<string, string> = {
  "least concern": "LC",
  "near threatened": "NT",
  vulnerable: "VU",
  endangered: "EN",
  "critically endangered": "CR",
  "extinct in the wild": "EW",
  extinct: "EX",
  "data deficient": "DD",
};

function stripHtml(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  return t.length ? t : null;
}

async function getJson(url: string | URL, label: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
    if (res.status === 429) throw new TaxaUnavailable(`${label} is rate-limiting us.`);
    if (!res.ok) throw new TaxaUnavailable(`${label} returned ${res.status}.`);
    return await res.json();
  } catch (e) {
    if (e instanceof TaxaUnavailable) throw e;
    throw new TaxaUnavailable(
      e instanceof Error && e.name === "AbortError"
        ? `${label} did not answer in time.`
        : `Could not reach ${label}.`,
    );
  } finally {
    clearTimeout(timer);
  }
}

type InatTaxon = {
  id: number;
  name: string;
  rank: string;
  preferred_common_name?: string;
  iconic_taxon_name?: string;
  observations_count?: number;
  wikipedia_url?: string;
  wikipedia_summary?: string;
  conservation_status?: { status_name?: string };
  default_photo?: { medium_url?: string; square_url?: string; attribution?: string };
};

/** Animals only — the dex is a zoo, not a herbarium. */
/** Ranks a curator can turn into a catalogue entry. */
const ADDABLE_RANKS = new Set(["species", "subspecies", "genus"]);

const ANIMAL_ICONIC = new Set([
  "Mammalia", "Aves", "Reptilia", "Amphibia", "Actinopterygii",
  "Elasmobranchii", "Insecta", "Arachnida", "Mollusca", "Animalia",
]);

/**
 * One provider request per page. The taxonomy backbone is deliberately *not*
 * fetched here: enriching sixteen rows would mean sixteen extra calls for
 * results most of which nobody opens. It is fetched once, at import.
 */
/**
 * One provider request per page. The taxonomy backbone is deliberately *not*
 * fetched here: enriching sixteen rows would mean sixteen extra calls for
 * results most of which nobody opens. It is fetched once, at import.
 *
 * The two endpoints do different jobs and only one of them pages:
 *   /taxa/autocomplete  best name matching, but it ignores `page` entirely
 *   /taxa?q=            weaker ranking, but it pages properly
 * So the first page comes from autocomplete and deeper pages from /taxa.
 * Callers dedupe by taxon id, because the two overlap at the boundary.
 */
/**
 * One provider request per page. The taxonomy backbone is deliberately *not*
 * fetched here: enriching sixteen rows would mean sixteen extra calls for
 * results most of which nobody opens. It is fetched once, at import.
 *
 * The two endpoints do different jobs and only one of them pages:
 *   /taxa/autocomplete  best name matching, but it ignores `page` entirely
 *   /taxa?q=            weaker ranking, but it pages properly
 * So the first page comes from autocomplete and deeper pages from /taxa,
 * deduped by taxon id because the two overlap at the boundary.
 *
 * We always ask for the provider's maximum and slice afterwards, because the
 * filtering is heavy: the top eight hits for "dog" are mostly dogwood and
 * dogbane, which would otherwise leave a single animal on the page.
 */
const PROVIDER_PAGE = 30;

export async function searchTaxa(
  query: string,
  { page = 1, perPage = 16 }: { page?: number; perPage?: number } = {},
): Promise<TaxonPage> {
  const q = query.trim();
  if (q.length < 2) return { results: [], page, hasMore: false, total: 0 };

  const key = `${q.toLowerCase()}|${page}|${perPage}`;

  return searchCache.wrap(key, async () => {
    const url = page <= 1 ? new URL(`${INAT}/taxa/autocomplete`) : new URL(`${INAT}/taxa`);
    url.searchParams.set("q", q);
    url.searchParams.set("per_page", String(PROVIDER_PAGE));
    if (page > 1) url.searchParams.set("page", String(page));

    const json = (await getJson(url, "iNaturalist")) as {
      results?: InatTaxon[];
      total_results?: number;
    };
    const raw = json.results ?? [];
    const total = json.total_results ?? raw.length;

    const results = raw
      // keep every animal rank: "Bears" is a family, and it is the right
      // answer for someone searching "bear"
      .filter((t) => ANIMAL_ICONIC.has(t.iconic_taxon_name ?? ""))
      .sort(byRelevance(q))
      .map(toResult)
      .slice(0, perPage);

    return {
      results,
      page,
      // based on the provider's own count, not on how many survived filtering
      hasMore: page * PROVIDER_PAGE < total,
      total,
    };
  });
}

/** Strips a plural so "Bears" matches a search for "bear". */
function singular(value: string) {
  return value.replace(/(?:es|s)$/i, "");
}

/**
 * The provider matches on synonyms and substrings, so "dog" returns dogwood
 * beetles and "bear" returns bearded dragons. This puts the animal a person
 * actually meant first:
 *
 *   4  the name is the search term
 *   3  a word in the name begins with the term  ("Bear Spiders", "Fishes")
 *   2  the term appears somewhere in the name
 *   1  matched on something we cannot see, such as a synonym
 *
 * Ties go to the most-observed taxon, which is a good proxy for "the one
 * people mean" — it puts Domestic Dog above the Dog-day Cicada.
 */
function byRelevance(query: string) {
  const needle = query.trim().toLowerCase();
  const needleSingular = singular(needle);

  const score = (t: InatTaxon) => {
    const common = (t.preferred_common_name ?? "").toLowerCase();
    const sci = t.name.toLowerCase();
    if (common === needle || sci === needle) return 4;
    if (singular(common) === needleSingular || singular(sci) === needleSingular) return 4;
    const words = `${common} ${sci}`.split(/[\s-]+/).filter(Boolean);
    if (words.some((w) => w.startsWith(needle) || singular(w) === needleSingular)) return 3;
    if (common.includes(needle) || sci.includes(needle)) return 2;
    return 1;
  };

  // a named species edges out a group only when everything else is equal
  const rankWeight = (r: string) => (r === "species" ? 2 : r === "subspecies" ? 1 : 0);

  return (a: InatTaxon, b: InatTaxon) =>
    score(b) - score(a) ||
    (b.observations_count ?? 0) - (a.observations_count ?? 0) ||
    rankWeight(b.rank) - rankWeight(a.rank);
}

function toResult(t: InatTaxon): TaxonResult {
  return {
    id: t.id,
    scientificName: t.name,
    commonName: t.preferred_common_name ?? null,
    rank: t.rank,
    primaryType: ICONIC_TYPE[t.iconic_taxon_name ?? ""] ?? null,
    conservation: STATUS_CODE[(t.conservation_status?.status_name ?? "").toLowerCase()] ?? null,
    thumbUrl: t.default_photo?.square_url ?? t.default_photo?.medium_url ?? null,
    photoAttribution: t.default_photo?.attribution ?? null,
    observations: t.observations_count ?? 0,
    wikipediaUrl: t.wikipedia_url ?? null,
    summary: stripHtml(t.wikipedia_summary),
    taxonomy: null,
    isGroup: !ADDABLE_RANKS.has(t.rank),
  };
}

type GbifResult = {
  kingdom?: string; phylum?: string; class?: string; order?: string; family?: string;
  rank?: string; scientificName?: string;
};

/** Fills the taxonomy ranks from the GBIF backbone. Failure is not fatal. */
export async function fetchTaxonomy(scientificName: string): Promise<Taxonomy | null> {
  return taxonomyCache.wrap(scientificName.toLowerCase(), () => fetchTaxonomyUncached(scientificName));
}

async function fetchTaxonomyUncached(scientificName: string): Promise<Taxonomy | null> {
  try {
    const url = new URL(`${GBIF}/species/match`);
    url.searchParams.set("name", scientificName);
    url.searchParams.set("strict", "false");
    const r = (await getJson(url, "GBIF")) as GbifResult;
    if (!r.kingdom && !r.family) return null;
    return {
      kingdom: r.kingdom ?? null,
      phylum: r.phylum ?? null,
      class: r.class ?? null,
      order: r.order ?? null,
      family: r.family ?? null,
    };
  } catch {
    return null;
  }
}
