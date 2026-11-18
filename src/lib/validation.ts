import { z } from "zod";
import { CONSERVATION, DIETS, SPECIES_TYPES } from "./constants";

const email = z.string().trim().toLowerCase().email("Enter a valid email address.");
const password = z.string().min(8, "Use at least 8 characters.").max(200);
const name = z.string().trim().min(2, "Name is too short.").max(120);

export const studentRegisterSchema = z.object({
  kind: z.literal("student"),
  name,
  email,
  password,
});

export const schoolRegisterSchema = z.object({
  kind: z.literal("school"),
  name, // contact name
  email,
  password,
  schoolName: z.string().trim().min(2).max(160),
  city: z.string().trim().max(120).optional().or(z.literal("")),
  country: z.string().trim().max(120).optional().or(z.literal("")),
  website: z.string().trim().url("Enter a full URL.").optional().or(z.literal("")),
  about: z.string().trim().max(1200).optional().or(z.literal("")),
});

export const mentorRegisterSchema = z.object({
  kind: z.literal("mentor"),
  name,
  email,
  password,
  headline: z.string().trim().min(4, "Add a short headline.").max(140),
  bio: z.string().trim().min(40, "Tell us at least a couple of sentences.").max(2000),
  expertise: z.string().trim().min(2, "Add at least one area of expertise.").max(300),
  experience: z.string().trim().max(1000).optional().or(z.literal("")),
  website: z.string().trim().url("Enter a full URL.").optional().or(z.literal("")),
  linkedin: z.string().trim().url("Enter a full URL.").optional().or(z.literal("")),
  motivation: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const registerSchema = z.discriminatedUnion("kind", [
  studentRegisterSchema,
  schoolRegisterSchema,
  mentorRegisterSchema,
]);

export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password.") });

export const createTeacherSchema = z.object({
  name,
  email,
  password,
});

export const reviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().trim().max(600).optional().or(z.literal("")),
});

export const modelSubmitSchema = z.object({
  speciesId: z.string().min(1, "Pick a species."),
  title: z.string().trim().min(3, "Give the model a title.").max(140),
  url: z.string().min(1, "Upload a file first."),
  format: z.enum(["glb", "gltf"]),
  fileSize: z.coerce.number().int().nonnegative().default(0),
  scale: z.coerce.number().positive().max(100).default(1),
  credit: z.string().trim().max(200).optional().or(z.literal("")),
  notes: z.string().trim().max(800).optional().or(z.literal("")),
});

export const speciesQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  type: z.enum(SPECIES_TYPES).optional(),
  diet: z.enum(DIETS).optional(),
  conservation: z.enum(Object.keys(CONSERVATION) as [string, ...string[]]).optional(),
  habitat: z.string().trim().max(120).optional(),
  ecosystem: z.string().trim().max(120).optional(),
  sort: z.enum(["dex", "name", "rarity", "newest"]).default("dex"),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(60).default(24),
});

/* ------------------------------------------------------------------
   One species schema, shared by the curator editor and the CSV import,
   so both accept exactly the same values and reject the same ones.
   ------------------------------------------------------------------ */

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .or(z.literal(""))
    .transform((v) => (v && v.length ? v : undefined));

const optionalNumber = (label: string, max: number) =>
  z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => (v === undefined || v === "" ? undefined : Number(v)))
    .refine((v) => v === undefined || (Number.isFinite(v) && v >= 0 && v <= max), {
      message: `${label} must be a number between 0 and ${max}.`,
    });

const statValue = (label: string) =>
  z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => (v === undefined || v === "" ? undefined : Number(v)))
    .refine((v) => v === undefined || (Number.isInteger(v) && v >= 0 && v <= 100), {
      message: `${label} must be a whole number from 0 to 100.`,
    });

export const CONSERVATION_CODES = Object.keys(CONSERVATION) as [string, ...string[]];

export const speciesFormSchema = z.object({
  // identity
  dexNumber: z
    .union([z.string(), z.number()])
    .transform((v) => Number(v))
    .refine((v) => Number.isInteger(v) && v > 0 && v < 100000, {
      message: "Dex number must be a whole number above 0.",
    }),
  commonName: z.string().trim().min(2, "Common name is required.").max(140),
  scientificName: z.string().trim().min(2, "Scientific name is required.").max(160),

  // classification
  primaryType: z.enum(SPECIES_TYPES, { message: `Pick one of: ${SPECIES_TYPES.join(", ")}.` }),
  secondaryType: z
    .union([z.enum(SPECIES_TYPES), z.literal("")])
    .optional()
    .transform((v) => (v ? v : undefined)),
  diet: z.enum(DIETS, { message: `Pick one of: ${DIETS.join(", ")}.` }),
  conservation: z.enum(CONSERVATION_CODES, {
    message: `Use an IUCN code: ${CONSERVATION_CODES.join(", ")}.`,
  }),

  // text
  summary: z.string().trim().min(10, "Write at least one sentence.").max(600),
  description: optionalText(6000),
  funFact: optionalText(600),

  // region — slugs or names; resolved against the database by the caller
  habitat: optionalText(120),
  ecosystem: optionalText(120),

  // taxonomy
  kingdom: optionalText(80),
  phylum: optionalText(80),
  class: optionalText(80),
  order: optionalText(80),
  family: optionalText(80),

  // measurements
  lengthCm: optionalNumber("Length (cm)", 1_000_000),
  weightKg: optionalNumber("Weight (kg)", 1_000_000),
  lifespanYears: optionalNumber("Lifespan (years)", 1000),
  topSpeedKph: optionalNumber("Top speed (km/h)", 500),

  // game-style ratings, 0-100
  statSize: statValue("Size rating"),
  statWeight: statValue("Mass rating"),
  statSpeed: statValue("Speed rating"),
  statLifespan: statValue("Longevity rating"),
  statIntellect: statValue("Cognition rating"),
  statRarity: statValue("Rarity rating"),

  accentColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #00c2a8.")
    .optional()
    .or(z.literal(""))
    .transform((v) => (v && v.length ? v : undefined)),
});

export type SpeciesFormInput = z.input<typeof speciesFormSchema>;
export type SpeciesFormValues = z.output<typeof speciesFormSchema>;

/** CSV rows may also carry an explicit publication flag. */
export const speciesCsvRowSchema = speciesFormSchema.extend({
  published: z
    .union([z.string(), z.boolean()])
    .optional()
    .transform((v) => {
      if (v === undefined || v === "") return undefined;
      if (typeof v === "boolean") return v;
      const t = v.trim().toLowerCase();
      if (["true", "yes", "y", "1", "published", "live"].includes(t)) return true;
      if (["false", "no", "n", "0", "draft"].includes(t)) return false;
      return undefined;
    }),
});

/** Kept for older callers of the import endpoint. */
export const speciesUpsertSchema = speciesFormSchema;

/** Human labels so a missing field reads like a sentence, not a type error. */
const FIELD_LABELS: Record<string, string> = {
  dexNumber: "Dex number",
  commonName: "Common name",
  scientificName: "Scientific name",
  primaryType: "Primary type",
  secondaryType: "Secondary type",
  diet: "Diet",
  conservation: "Conservation status",
  summary: "Summary",
  description: "Description",
  funFact: "Fun fact",
  habitat: "Habitat",
  ecosystem: "Ecosystem",
  lengthCm: "Length",
  weightKg: "Weight",
  lifespanYears: "Lifespan",
  topSpeedKph: "Top speed",
  accentColor: "Accent colour",
  email: "Email",
  password: "Password",
  name: "Name",
};

/** Turns a zod error into the shape the forms and the CSV preview read. */
export function fieldErrors(e: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of e.issues) {
    const key = issue.path.join(".") || "_";
    if (out[key]) continue;
    const label = FIELD_LABELS[key] ?? key;
    let message = issue.message;
    // zod's default for an absent value is a type error; say what a person must do
    if (/expected .* received undefined/i.test(message) || /required/i.test(issue.code ?? "")) {
      message = `${label} is required.`;
    } else if (/^invalid input/i.test(message)) {
      message = `${label} is not valid.`;
    }
    out[key] = message;
  }
  return out;
}
