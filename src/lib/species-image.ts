import { plateDataUri } from "@/lib/dex-art";

/**
 * One place that decides what picture a species shows, so the home feature,
 * dex cards, the profile and the saved collection never disagree.
 *
 * Order of preference:
 *   1. the curator's chosen photo (heroMedia) — carries a credit
 *   2. a legacy bare hero URL — no credit available
 *   3. the generated specimen illustration — always available
 */

const TYPE_ARCHETYPE: Record<string, string> = {
  Mammal: "bigcat",
  Bird: "birdPerch",
  Reptile: "croc",
  Amphibian: "frog",
  Fish: "fish",
  Insect: "butterfly",
  Mollusc: "octopus",
  Arachnid: "butterfly",
  Crustacean: "croc",
};

const SLUG_ARCHETYPE: Record<string, string> = {
  "african-bush-elephant": "elephant",
  "giant-panda": "bear",
  "polar-bear": "bear",
  "grey-wolf": "canine",
  "western-lowland-gorilla": "primate",
  "bornean-orangutan": "primate",
  "brown-throated-sloth": "primate",
  "blue-whale": "whale",
  "emperor-penguin": "penguin",
  "greater-flamingo": "birdWade",
  "green-sea-turtle": "turtle",
  "king-cobra": "snake",
  "reticulated-giraffe": "longneck",
  "red-kangaroo": "bulky",
};

export function archetypeFor(s: { slug: string; primaryType: string }) {
  return SLUG_ARCHETYPE[s.slug] ?? TYPE_ARCHETYPE[s.primaryType] ?? "bigcat";
}

export type HeroMedia = {
  url: string;
  credit: string | null;
  creator: string | null;
  workTitle: string | null;
  licenseName: string | null;
  licenseUrl: string | null;
  sourcePage: string | null;
  modificationNote: string | null;
} | null;

export type SpeciesImageInput = {
  slug: string;
  dexNumber: number;
  commonName: string;
  primaryType: string;
  accentColor: string | null;
  heroImageUrl: string | null;
  heroMedia?: HeroMedia;
};

export type SpeciesImage = {
  /** what to put in src */
  src: string;
  /** the illustration to fall back to if `src` fails to load */
  fallbackSrc: string;
  /** true when this is a real photograph rather than the generated plate */
  isPhoto: boolean;
  alt: string;
  accent: string;
  archetype: string;
  credit: {
    line: string;
    creator: string | null;
    workTitle: string | null;
    licenseName: string | null;
    licenseUrl: string | null;
    sourcePage: string | null;
    modificationNote: string | null;
  } | null;
};

/** Builds the one-line credit shown under a photograph. */
export function creditLine(m: NonNullable<HeroMedia>) {
  if (m.credit && m.credit.trim()) return m.credit.trim();
  const parts = [m.workTitle, m.creator].filter(Boolean);
  const who = parts.length ? parts.join(" — ") : "Unknown author";
  return m.licenseName ? `${who} (${m.licenseName})` : who;
}

export function resolveSpeciesImage(s: SpeciesImageInput): SpeciesImage {
  const accent = s.accentColor ?? "#5c6070";
  const archetype = archetypeFor(s);
  const plate = plateDataUri({ slug: s.slug, archetype, accent, dexNumber: s.dexNumber });

  const photoUrl = s.heroMedia?.url ?? s.heroImageUrl ?? null;
  const isPhoto = Boolean(photoUrl);

  return {
    src: photoUrl ?? plate,
    fallbackSrc: plate,
    isPhoto,
    alt: isPhoto ? `Photograph of ${s.commonName}` : `${s.commonName} specimen illustration`,
    accent,
    archetype,
    credit: s.heroMedia
      ? {
          line: creditLine(s.heroMedia),
          creator: s.heroMedia.creator,
          workTitle: s.heroMedia.workTitle,
          licenseName: s.heroMedia.licenseName,
          licenseUrl: s.heroMedia.licenseUrl,
          sourcePage: s.heroMedia.sourcePage,
          modificationNote: s.heroMedia.modificationNote,
        }
      : null,
  };
}

/** The select shape every surface should use so hero resolution always works. */
export const SPECIES_IMAGE_SELECT = {
  slug: true,
  dexNumber: true,
  commonName: true,
  primaryType: true,
  accentColor: true,
  heroImageUrl: true,
  heroMedia: {
    select: {
      url: true,
      credit: true,
      creator: true,
      workTitle: true,
      licenseName: true,
      licenseUrl: true,
      sourcePage: true,
      modificationNote: true,
    },
  },
} as const;

export const HERO_MEDIA_INCLUDE = {
  select: {
    url: true,
    credit: true,
    creator: true,
    workTitle: true,
    licenseName: true,
    licenseUrl: true,
    sourcePage: true,
    modificationNote: true,
  },
} as const;
