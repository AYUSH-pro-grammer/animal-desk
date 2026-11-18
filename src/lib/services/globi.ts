/**
 * Global Biotic Interactions (GloBI) — who eats whom.
 *
 * https://api.globalbioticinteractions.org
 *
 * GloBI distinguishes predation from parasitism, and the distinction matters:
 *   preysOn       -> what this animal hunts and eats
 *   preyedUponBy  -> what hunts and eats this animal
 * The broader `eats`/`eatenBy` terms also return lice, worms and viruses, so a
 * classroom food web uses the predation terms only.
 *
 * Runs on the server, only when a curator asks for it.
 */

const ENDPOINT =
  process.env.GLOBI_ENDPOINT ?? "https://api.globalbioticinteractions.org";

const USER_AGENT =
  "VirtualZoo-Classroom-Catalogue/1.0 (educational species catalogue; GloBI API client)";

const TIMEOUT_MS = Number(process.env.GLOBI_TIMEOUT_MS ?? 12000);

export type TrophicDirection = "EATS" | "EATEN_BY";

export type TrophicCandidate = {
  taxonName: string;
  taxonGroup: string | null;
  sourceCount: number;
};

export class GlobiUnavailable extends Error {}

/** Lineage ranks we surface as the badge on a node. */
const GROUP_RANKS = [
  // GloBI's plant lineages vary by source dataset, so several spellings of
  // "this is a plant" have to be recognised or a zebra appears to eat nothing
  "Magnoliopsida",
  "Liliopsida",
  "Pinopsida",
  "Polypodiopsida",
  "Plantae",
  "Viridiplantae",
  "Spermatophytes",
  "Magnoliophyta",
  "Tracheophyta",
  "Streptophyta",
  "Poaceae",
  "Mammalia",
  "Aves",
  "Reptilia",
  "Amphibia",
  "Actinopterygii",
  "Chondrichthyes",
  "Insecta",
  "Arachnida",
  "Malacostraca",
  "Cephalopoda",
  "Gastropoda",
  "Bivalvia",
];

const GROUP_LABEL: Record<string, string> = {
  Magnoliopsida: "Plant",
  Liliopsida: "Plant",
  Pinopsida: "Plant",
  Polypodiopsida: "Plant",
  Plantae: "Plant",
  Viridiplantae: "Plant",
  Spermatophytes: "Plant",
  Magnoliophyta: "Plant",
  Tracheophyta: "Plant",
  Streptophyta: "Plant",
  Poaceae: "Plant",
  Mammalia: "Mammal",
  Aves: "Bird",
  Reptilia: "Reptile",
  Amphibia: "Amphibian",
  Actinopterygii: "Fish",
  Chondrichthyes: "Fish",
  Insecta: "Insect",
  Arachnida: "Arachnid",
  Malacostraca: "Crustacean",
  Cephalopoda: "Mollusc",
  Gastropoda: "Mollusc",
  Bivalvia: "Mollusc",
};

/**
 * GloBI records plenty of placeholders. A food web full of "unidentified" is
 * worse than a short one, so these never reach the graph.
 */
function isUsableName(name: string) {
  const n = name.trim();
  if (n.length < 4) return false;
  if (!/^[A-Z][a-z]/.test(n)) return false; // must look like a scientific name
  if (/undetermined|unidentified|unknown|\bsp\.?$|\bspp\.?$|incertae/i.test(n)) return false;
  if (/^(Animalia|Aves|Mammalia|Reptilia|Insecta|Rodentia|Plantae|Chordata|Magnoliopsida|Liliopsida|Arthropoda|Eukaryota|Bacteria|Detritus)$/i.test(n)) return false;
  if (/[_0-9]/.test(n)) return false;
  // a genus alone is fine, but anything with more than three words is noise
  if (n.split(/\s+/).length > 3) return false;
  return true;
}

/**
 * Parasites and pathogens. GloBI records a tick on a wolf and a wolf eating a
 * deer with overlapping terms, so these lineages are excluded by name: a
 * classroom food web should never show ticks as a wolf's dinner.
 */
const PARASITE_LINEAGES = [
  "Acanthocephala",
  "Nematoda",
  "Platyhelminthes",
  "Ixodida",
  "Phthiraptera",
  "Siphonaptera",
  "Apicomplexa",
  "Trypanosomatida",
  "Virus",
  "Viruses",
  "Bacteria",
  "Cestoda",
  "Trematoda",
];

function isParasiteLineage(path: string) {
  const parts = path.split("|").map((p) => p.trim());
  return PARASITE_LINEAGES.some((p) => parts.includes(p));
}

function groupFromPath(path: string): string | null {
  const parts = path.split("|").map((p) => p.trim());
  const hit = GROUP_RANKS.find((r) => parts.includes(r));
  return hit ? (GROUP_LABEL[hit] ?? hit) : null;
}

/** Minimal CSV reader for GloBI's quoted three-column output. */
function parseRows(csv: string): { name: string; path: string; count: number }[] {
  const out: { name: string; path: string; count: number }[] = [];
  for (const line of csv.split("\n").slice(1)) {
    if (!line.trim()) continue;
    const m = line.match(/^"((?:[^"]|"")*)","((?:[^"]|"")*)",(\d+)/);
    if (!m) continue;
    out.push({
      name: m[1].replace(/""/g, '"').trim(),
      path: m[2].replace(/""/g, '"'),
      count: Number(m[3]) || 1,
    });
  }
  return out;
}

async function queryGlobi(
  term: string,
  interaction: string,
  limit: number,
): Promise<TrophicCandidate[]> {
  const url = new URL("/interaction", ENDPOINT);
  url.searchParams.set("sourceTaxon", term);
  url.searchParams.set("interactionType", interaction);
  url.searchParams.append("field", "target_taxon_name");
  url.searchParams.append("field", "target_taxon_path");
  url.searchParams.append("field", "number_of_sources");
  url.searchParams.set("type", "csv");
  url.searchParams.set("limit", String(Math.min(limit * 6, 500)));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "text/csv" },
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (e) {
    throw new GlobiUnavailable(
      e instanceof Error && e.name === "AbortError"
        ? "GloBI did not answer in time."
        : "Could not reach GloBI.",
    );
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 429) throw new GlobiUnavailable("GloBI is rate-limiting us. Try again shortly.");
  if (!res.ok) throw new GlobiUnavailable(`GloBI returned ${res.status}.`);

  const rows = parseRows(await res.text());

  // collapse subspecies onto the species, keeping the strongest evidence
  const best = new Map<string, TrophicCandidate>();
  for (const row of rows) {
    if (!isUsableName(row.name)) continue;
    if (isParasiteLineage(row.path)) continue;
    const parts = row.name.split(/\s+/);
    const key = parts.length >= 2 ? `${parts[0]} ${parts[1]}` : parts[0];
    const existing = best.get(key);
    const candidate: TrophicCandidate = {
      taxonName: key,
      taxonGroup: groupFromPath(row.path),
      sourceCount: row.count,
    };
    if (!existing) best.set(key, candidate);
    else {
      existing.sourceCount = Math.max(existing.sourceCount, row.count);
      existing.taxonGroup ??= candidate.taxonGroup;
    }
  }
  return [...best.values()];
}

/** A named species outranks a bare family or class when evidence is equal. */
function rankCandidates(list: TrophicCandidate[], limit: number) {
  const specificity = (c: TrophicCandidate) => (c.taxonName.includes(" ") ? 1 : 0);
  return list
    .sort(
      (a, b) =>
        b.sourceCount - a.sourceCount ||
        specificity(b) - specificity(a) ||
        (b.taxonGroup ? 1 : 0) - (a.taxonGroup ? 1 : 0) ||
        a.taxonName.localeCompare(b.taxonName),
    )
    .slice(0, limit);
}

export async function fetchTrophic(
  scientificName: string,
  direction: TrophicDirection,
  limit = 60,
): Promise<TrophicCandidate[]> {
  const term = scientificName.trim();
  if (!term) return [];

  if (direction === "EATEN_BY") {
    return rankCandidates(await queryGlobi(term, "preyedUponBy", limit), limit);
  }

  // `preysOn` is the clean predation term. A herbivore has none, so fall back
  // to the broader `eats`, which is where browse and grazing records live.
  const hunted = await queryGlobi(term, "preysOn", limit);
  if (hunted.length >= 3) return rankCandidates(hunted, limit);

  const eaten = await queryGlobi(term, "eats", limit);
  const merged = new Map(eaten.map((c) => [c.taxonName, c]));
  for (const c of hunted) merged.set(c.taxonName, c);
  return rankCandidates([...merged.values()], limit);
}
