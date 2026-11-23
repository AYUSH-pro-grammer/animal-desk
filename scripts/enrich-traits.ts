/**
 * Fills in diet and real-world measurements from API Ninjas.
 *
 *   npx tsx scripts/enrich-traits.ts            # only animals missing a diet
 *   npx tsx scripts/enrich-traits.ts --all      # every animal
 *
 * Optional. Everything works without it; animals simply keep "Unknown" as
 * their diet, which is honest. Needs a FREE key:
 *
 *   1. Sign up at https://api-ninjas.com  (free tier, no card)
 *   2. Copy the key from your account page
 *   3. Put it in .env:   ANIMALS_API_KEY="..."
 *
 * Never a paid plan. If the free quota runs out the script stops cleanly and
 * says how far it got, so you can re-run tomorrow.
 */
import { PrismaClient } from "@prisma/client";
import { DIETS } from "../src/lib/constants";

const db = new PrismaClient();
const KEY = process.env.ANIMALS_API_KEY ?? "";
const UA = "VirtualZoo-Classroom-Catalogue/1.0 (educational species catalogue)";

/** Their characteristics are free text, so every value is parsed defensively. */
type Ninja = {
  name?: string;
  taxonomy?: Record<string, string>;
  characteristics?: Record<string, string>;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** "8 - 14 years" / "up to 250kg" / "50mph" -> a single number, or null. */
function firstNumber(text: string | undefined): number | null {
  if (!text) return null;
  const m = text.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)?\s*(\d+(?:\.\d+)?)?/);
  if (!m) return null;
  const low = Number(m[1]);
  const high = m[2] ? Number(m[2]) : null;
  const value = high ? (low + high) / 2 : low;
  return Number.isFinite(value) ? Number(value.toFixed(1)) : null;
}

function toKg(text: string | undefined): number | null {
  if (!text) return null;
  const n = firstNumber(text);
  if (n === null) return null;
  if (/\bt(onne)?s?\b/i.test(text)) return n * 1000;
  if (/\blbs?\b|pound/i.test(text)) return Number((n * 0.4536).toFixed(1));
  if (/\bg\b/i.test(text) && !/\bkg\b/i.test(text)) return Number((n / 1000).toFixed(3));
  return n;
}

function toKph(text: string | undefined): number | null {
  if (!text) return null;
  const n = firstNumber(text);
  if (n === null) return null;
  if (/mph/i.test(text)) return Number((n * 1.609).toFixed(1));
  return n;
}

/** Map their free-text diet onto one of ours, or leave it alone. */
function toDiet(text: string | undefined): string | null {
  if (!text) return null;
  const t = text.toLowerCase();
  if (/omnivor/.test(t)) return "Omnivore";
  if (/herbivor|folivor|graz|browse/.test(t)) return "Herbivore";
  if (/insectivor/.test(t)) return "Insectivore";
  if (/frugivor|fruit/.test(t)) return "Frugivore";
  if (/filter/.test(t)) return "Filter feeder";
  if (/carnivor|piscivor|predator|meat/.test(t)) return "Carnivore";
  return null;
}

async function lookup(name: string): Promise<Ninja | null> {
  const res = await fetch(
    `https://api.api-ninjas.com/v1/animals?name=${encodeURIComponent(name)}`,
    { headers: { "X-Api-Key": KEY, "User-Agent": UA }, signal: AbortSignal.timeout(12000) },
  );
  if (res.status === 429) throw new Error("QUOTA");
  if (res.status === 401 || res.status === 400) throw new Error("KEY");
  if (!res.ok) return null;
  const list = (await res.json()) as Ninja[];
  return Array.isArray(list) && list.length ? list[0] : null;
}

async function main() {
  if (!KEY) {
    console.log("No ANIMALS_API_KEY set.\n");
    console.log("This step is optional — animals keep \"Unknown\" as their diet, which is honest.");
    console.log("To enable it, get a FREE key (no card):");
    console.log("  1. https://api-ninjas.com  ->  sign up");
    console.log("  2. copy the key from your account page");
    console.log("  3. add to .env:  ANIMALS_API_KEY=\"your-key\"");
    console.log("\nThen run this again.");
    return;
  }

  const all = process.argv.includes("--all");
  const targets = await db.species.findMany({
    where: all ? {} : { diet: "Unknown" },
    select: { id: true, commonName: true, diet: true, lengthCm: true, weightKg: true, lifespanYears: true, topSpeedKph: true },
    orderBy: { dexNumber: "asc" },
  });

  console.log(`${targets.length} animals to enrich. Free tiers are small — stop any time and re-run.\n`);

  let updated = 0, nothing = 0;

  for (const [i, s] of targets.entries()) {
    let hit: Ninja | null;
    try {
      hit = await lookup(s.commonName);
    } catch (e) {
      const msg = (e as Error).message;
      if (msg === "QUOTA") {
        console.log(`\nFree quota reached after ${i} lookups. Re-run tomorrow to continue.`);
        break;
      }
      if (msg === "KEY") {
        console.log("\nThat key was rejected. Check ANIMALS_API_KEY in .env.");
        break;
      }
      nothing++;
      continue;
    }

    const c = hit?.characteristics;
    if (!c) { nothing++; await sleep(150); continue; }

    const data: Record<string, unknown> = {};
    const diet = toDiet(c.diet ?? c.main_prey ?? c.group_behavior);
    if (diet && s.diet === "Unknown") data.diet = diet;
    if (s.weightKg === null) {
      const w = toKg(c.weight);
      if (w !== null) data.weightKg = w;
    }
    if (s.lifespanYears === null) {
      const l = firstNumber(c.lifespan);
      if (l !== null) data.lifespanYears = l;
    }
    if (s.topSpeedKph === null) {
      const sp = toKph(c.top_speed);
      if (sp !== null) data.topSpeedKph = sp;
    }
    if (s.lengthCm === null) {
      const len = firstNumber(c.length);
      if (len !== null) data.lengthCm = /\bm\b/i.test(c.length ?? "") ? len * 100 : len;
    }

    if (Object.keys(data).length) {
      await db.species.update({ where: { id: s.id }, data });
      updated++;
    } else {
      nothing++;
    }

    if ((i + 1) % 25 === 0) console.log(`  ${i + 1}/${targets.length} · updated ${updated}`);
    await sleep(150);
  }

  const unknown = await db.species.count({ where: { diet: "Unknown" } });
  console.log(`\nupdated ${updated} · nothing useful returned for ${nothing}`);
  console.log(`still "Unknown" diet: ${unknown}`);
  console.log(`(DIETS available: ${DIETS.join(", ")})`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => db.$disconnect());
