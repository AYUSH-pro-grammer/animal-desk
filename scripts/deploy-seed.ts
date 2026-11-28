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

type Resolved = {
  url: string;
  creator: string | null;
  licenseName: string | null;
  licenseUrl: string | null;
  sourcePage: string | null;
  workTitle: string | null;
};

/**
 * Points each species at a photograph Wikimedia hosts, rather than a file
 * this deployment does not have.
 *
 * The uploads directory cannot travel to Vercel, so a /api/files URL resolves
 * to nothing there. Wikimedia serves these images from its own CDN and allows
 * hotlinking provided the credit goes with them — which it does, because the
 * licence and creator are stored on the same row and rendered under every
 * photograph.
 *
 * Runs on every build and only touches rows still pointing at local files.
 */
async function applyRemoteImages() {
  let map: Record<string, Resolved>;
  try {
    map = JSON.parse(await readFile("prisma/remote-images.json", "utf8"));
  } catch {
    console.log("  remote images  none resolved yet, skipping");
    return;
  }

  const ids = Object.keys(map);
  if (ids.length === 0) return;

  const species = await db.species.findMany({
    where: { id: { in: ids } },
    select: { id: true, heroMediaId: true, heroMedia: { select: { id: true, url: true } } },
  });

  if (species.length === 0) {
    // the ids in the map come from the same export the seed was built from,
    // so a miss here means the database holds different rows than expected
    const sample = await db.species.findFirst({ select: { id: true, slug: true } });
    console.log(
      `  remote images  no match for ${ids.length} ids` +
        ` — map has ${ids[0]}, database has ${sample?.id} (${sample?.slug})`,
    );
    return;
  }

  let updated = 0;
  let created = 0;

  for (const s of species) {
    const remote = map[s.id];
    // already pointing at the CDN: nothing to do
    if (s.heroMedia?.url === remote.url) continue;

    const credit = {
      url: remote.url,
      provider: "wikimedia",
      creator: remote.creator,
      licenseName: remote.licenseName,
      licenseUrl: remote.licenseUrl,
      sourcePage: remote.sourcePage,
      workTitle: remote.workTitle,
    };

    if (s.heroMedia) {
      await db.speciesMedia.update({ where: { id: s.heroMedia.id }, data: credit });
      updated++;
    } else {
      const media = await db.speciesMedia.create({
        data: { ...credit, speciesId: s.id, kind: "PHOTO", status: "APPROVED" },
        select: { id: true },
      });
      await db.species.update({ where: { id: s.id }, data: { heroMediaId: media.id } });
      created++;
    }
  }

  console.log(`  remote images  ${updated} repointed, ${created} added`);
}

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
    console.log(`seed: ${already} species already present, skipping the catalogue`);
    await seedAccounts();
    await applyRemoteImages();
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
  await applyRemoteImages();
  console.log("seed: done");
}

main()
  .catch((e) => {
    // a failed seed must fail the build, not ship an empty site
    console.error("seed failed:", e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
