/**
 * Dumps the whole catalogue to one JSON file, so it can be loaded into a
 * fresh Postgres database on deployment.
 *
 *   npx tsx scripts/export-data.ts            # writes prisma/export.json
 *
 * Run this on the SQLite side. It reads through Prisma, so dates come out as
 * ISO strings and the importer can turn them back into dates without
 * guessing which columns are timestamps.
 */
import { PrismaClient } from "@prisma/client";
import { writeFile } from "node:fs/promises";

const db = new PrismaClient();
const OUT = "prisma/export.json";

async function main() {
  // ordered so a row never arrives before the row it points at
  const data = {
    user: await db.user.findMany(),
    school: await db.school.findMany(),
    habitat: await db.habitat.findMany(),
    ecosystem: await db.ecosystem.findMany(),
    species: await db.species.findMany(),
    speciesMedia: await db.speciesMedia.findMany(),
    mentorApplication: await db.mentorApplication.findMany(),
    mentorProfile: await db.mentorProfile.findMany(),
    model3D: await db.model3D.findMany(),
    favorite: await db.favorite.findMany(),
    auditLog: await db.auditLog.findMany(),
    trophicLink: await db.trophicLink.findMany(),
    sighting: await db.sighting.findMany(),
    video: await db.video.findMany(),
    videoLike: await db.videoLike.findMany(),
    videoComment: await db.videoComment.findMany(),
    conversation: await db.conversation.findMany(),
    message: await db.message.findMany(),
  };

  await writeFile(OUT, JSON.stringify(data, null, 1));

  console.log(`wrote ${OUT}`);
  for (const [table, rows] of Object.entries(data)) {
    if (rows.length) console.log(`  ${table.padEnd(18)} ${rows.length}`);
  }
}

main().finally(() => db.$disconnect());
