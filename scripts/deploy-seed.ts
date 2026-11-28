/**
 * Fills a freshly provisioned database during the Vercel build.
 *
 * Vercel's database starts empty and the connection string is held as an
 * integration secret the CLI cannot read, so the data cannot be pushed from a
 * laptop. The build already has DATABASE_URL, so it loads the catalogue
 * itself from `prisma/seed-data.json`.
 *
 * That file is the public half of the catalogue — habitats, ecosystems,
 * species, their media and 25,168 food-web links. Accounts, messages,
 * favourites and the audit trail are deliberately not in it: they carry
 * emails and bcrypt hashes, and the repository is public. The demo accounts
 * below are created here instead, with the passwords the README documents.
 *
 * Idempotent: if the catalogue is already loaded it does nothing, so it is
 * safe on every build.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { readFile } from "node:fs/promises";

const db = new PrismaClient();

type Row = Record<string, unknown>;

async function batch<T>(rows: T[], insert: (b: T[]) => Promise<{ count: number }>) {
  const SIZE = 500;
  let done = 0;
  for (let i = 0; i < rows.length; i += SIZE) {
    done += (await insert(rows.slice(i, i + SIZE))).count;
  }
  return done;
}

const DEMO = [
  ["admin@virtualzoo.org", "Dr. Asha Verma", "ADMIN", "admin1234"],
  ["principal@greenwood.edu", "Ravi Menon", "SCHOOL", "school1234"],
  ["teacher@greenwood.edu", "Priya Nair", "TEACHER", "teacher1234"],
  ["student@greenwood.edu", "Aarav Shah", "STUDENT", "student1234"],
] as const;

const MENTORS = [
  {
    email: "ayush@virtualzoo.org",
    name: "Ayush",
    headline: "Co-creator, Virtual Zoo",
    expertise: "Field guides, Species data, Food webs",
    bio: "I build Virtual Zoo. Ask me about how the catalogue is put together, where the species data comes from, or how to read a food web.",
  },
  {
    email: "samarat@virtualzoo.org",
    name: "Samarat",
    headline: "Co-creator, Virtual Zoo",
    expertise: "Animal behaviour, Habitats, Conservation",
    bio: "I work on Virtual Zoo alongside Ayush. Ask me about habitats, behaviour, and what the conservation ratings on each animal actually mean.",
  },
];

async function seedAccounts() {
  const hash = (p: string) => bcrypt.hashSync(p, 10);

  for (const [email, name, role, password] of DEMO) {
    await db.user.upsert({
      where: { email },
      update: {},
      create: { email, name, role, passwordHash: hash(password) },
    });
  }

  for (const m of MENTORS) {
    const user = await db.user.upsert({
      where: { email: m.email },
      update: {},
      create: { email: m.email, name: m.name, role: "MENTOR", passwordHash: hash("mentor1234") },
    });
    await db.mentorProfile.upsert({
      where: { userId: user.id },
      update: { headline: m.headline, bio: m.bio, expertise: m.expertise, visible: true },
      create: {
        userId: user.id,
        headline: m.headline,
        bio: m.bio,
        expertise: m.expertise,
        visible: true,
      },
    });
  }
  console.log(`  accounts       ${DEMO.length + MENTORS.length}`);
}

async function main() {
  const already = await db.species.count();
  if (already > 0) {
    console.log(`seed: ${already} species already present, nothing to do`);
    await seedAccounts();
    return;
  }

  const data = JSON.parse(
    await readFile("prisma/seed-data.json", "utf8"),
  ) as Record<string, Row[]>;
  const skip = { skipDuplicates: true } as const;

  console.log("seed: empty catalogue, loading");

  console.log(`  habitat        ${await batch(data.habitat, (b) => db.habitat.createMany({ data: b as never, ...skip }))}`);
  console.log(`  ecosystem      ${await batch(data.ecosystem, (b) => db.ecosystem.createMany({ data: b as never, ...skip }))}`);

  // Species and SpeciesMedia point at each other, so the hero image is
  // attached once the media rows exist
  const species = data.species.map((s) => ({ ...s, heroMediaId: null }));
  console.log(`  species        ${await batch(species, (b) => db.species.createMany({ data: b as never, ...skip }))}`);
  console.log(`  speciesMedia   ${await batch(data.speciesMedia, (b) => db.speciesMedia.createMany({ data: b as never, ...skip }))}`);

  let heroes = 0;
  for (const s of data.species) {
    if (!s.heroMediaId) continue;
    await db.species.update({
      where: { id: s.id as string },
      data: { heroMediaId: s.heroMediaId as string },
    });
    heroes++;
  }
  console.log(`  hero images    ${heroes}`);

  console.log(`  trophicLink    ${await batch(data.trophicLink, (b) => db.trophicLink.createMany({ data: b as never, ...skip }))}`);

  await seedAccounts();
  console.log("seed: done");
}

main()
  .catch((e) => {
    // a failed seed must fail the build, not ship an empty site
    console.error("seed failed:", e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
