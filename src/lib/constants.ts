export const ROLES = ["ADMIN", "SCHOOL", "TEACHER", "STUDENT", "MENTOR"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Curator",
  SCHOOL: "School",
  TEACHER: "Teacher",
  STUDENT: "Student",
  MENTOR: "Mentor",
};

export const STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export type Status = (typeof STATUSES)[number];

export const SPECIES_TYPES = [
  "Mammal",
  "Bird",
  "Reptile",
  "Amphibian",
  "Fish",
  "Insect",
  "Arachnid",
  "Mollusc",
  "Crustacean",
] as const;
export type SpeciesType = (typeof SPECIES_TYPES)[number];

/** Dex badge colours, one per type. */
export const TYPE_COLOR: Record<string, string> = {
  Mammal: "#b45309",
  Bird: "#0369a1",
  Reptile: "#15803d",
  Amphibian: "#0f766e",
  Fish: "#1d4ed8",
  Insect: "#a16207",
  Arachnid: "#7e22ce",
  Mollusc: "#be185d",
  Crustacean: "#c2410c",
  Plant: "#15803d",
};

export const DIETS = [
  "Carnivore",
  "Herbivore",
  "Omnivore",
  "Insectivore",
  "Filter feeder",
  "Frugivore",
  "Unknown",
] as const;

/** IUCN Red List codes, least to most threatened. */
export const CONSERVATION = {
  LC: { label: "Least Concern", color: "#16a34a", level: 1 },
  NT: { label: "Near Threatened", color: "#65a30d", level: 2 },
  VU: { label: "Vulnerable", color: "#ca8a04", level: 3 },
  EN: { label: "Endangered", color: "#f97316", level: 4 },
  CR: { label: "Critically Endangered", color: "#dc2626", level: 5 },
  EW: { label: "Extinct in the Wild", color: "#7f1d1d", level: 6 },
  EX: { label: "Extinct", color: "#404040", level: 7 },
  DD: { label: "Data Deficient", color: "#64748b", level: 0 },
} as const;
export type ConservationCode = keyof typeof CONSERVATION;

/** "Only for supported assets" — the deck's 3D gate. */
export const MODEL_FORMATS = ["glb", "gltf"] as const;
export const MAX_MODEL_BYTES = 25 * 1024 * 1024; // 25 MB
export const IMAGE_FORMATS = ["png", "jpg", "jpeg", "webp", "avif"] as const;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
export const VIDEO_FORMATS = ["mp4", "webm", "mov"] as const;
export const MAX_VIDEO_BYTES = 400 * 1024 * 1024; // 400 MB — a 10-minute 1080p lesson

export const SESSION_COOKIE = "vz_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days
