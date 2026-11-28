/**
 * Creates the two mentor accounts behind the project and gives each one a
 * placeholder lesson, so the Lessons page has something real to show before
 * the actual recordings exist.
 *
 *   npx tsx scripts/seed-mentors.ts
 *
 * Idempotent: re-running updates the accounts rather than duplicating them,
 * and it never touches a lesson that has already been replaced with a real
 * upload. The headline and bio are deliberately plain — they are yours to
 * rewrite from the dashboard.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

const PLACEHOLDER_VIDEO = "/api/files/videos/placeholder-counter.mp4";
const PLACEHOLDER_POSTER = "/api/files/videos/placeholder-counter.jpg";
const PLACEHOLDER_SECONDS = 210;

const MENTORS = [
  {
    email: "ayush@virtualzoo.org",
    name: "Ayush",
    headline: "Co-creator, Virtual Zoo",
    expertise: "Field guides, Species data, Food webs",
    bio: "I build Virtual Zoo. Ask me about how the catalogue is put together, where the species data comes from, or how to read a food web.",
    lesson: {
      slug: "placeholder-ayush",
      title: "Placeholder — lesson coming soon",
      topic: "Introduction",
      description:
        "A test clip standing in for the real recording. Replace it from Dashboard → Upload a lesson; the likes and comments below already work.",
    },
  },
  {
    email: "samarat@virtualzoo.org",
    name: "Samarat",
    headline: "Co-creator, Virtual Zoo",
    expertise: "Animal behaviour, Habitats, Conservation",
    bio: "I work on Virtual Zoo alongside Ayush. Ask me about habitats, behaviour, and what the conservation ratings on each animal actually mean.",
    lesson: {
      slug: "placeholder-samarat",
      title: "Placeholder — lesson coming soon",
      topic: "Introduction",
      description:
        "A test clip standing in for the real recording. Replace it from Dashboard → Upload a lesson; the likes and comments below already work.",
    },
  },
];

async function main() {
  const passwordHash = bcrypt.hashSync("mentor1234", 10);

  for (const m of MENTORS) {
    const user = await db.user.upsert({
      where: { email: m.email },
      update: { name: m.name, role: "MENTOR", active: true },
      create: { email: m.email, name: m.name, role: "MENTOR", passwordHash },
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

    // only create the stand-in if this mentor has no lesson at all, so a real
    // upload is never overwritten by a re-run
    const existing = await db.video.count({ where: { authorId: user.id } });
    if (existing === 0) {
      await db.video.create({
        data: {
          slug: m.lesson.slug,
          title: m.lesson.title,
          topic: m.lesson.topic,
          description: m.lesson.description,
          authorId: user.id,
          fileUrl: PLACEHOLDER_VIDEO,
          posterUrl: PLACEHOLDER_POSTER,
          durationSec: PLACEHOLDER_SECONDS,
          published: true,
        },
      });
      console.log(`${m.name.padEnd(10)} mentor + placeholder lesson`);
    } else {
      console.log(`${m.name.padEnd(10)} mentor updated (${existing} lesson(s) already there)`);
    }
  }

  // the demo mentor from the seed stays in the database but off the page, so
  // the directory shows the two real people
  const hidden = await db.mentorProfile.updateMany({
    where: { user: { email: { notIn: MENTORS.map((m) => m.email) } } },
    data: { visible: false },
  });
  console.log(`hid ${hidden.count} seeded demo mentor(s)`);

  console.log("\nsign in with mentor1234");
  for (const m of MENTORS) console.log(`  ${m.email}`);
}

main().finally(() => db.$disconnect());
