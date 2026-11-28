/**
 * Loads prisma/export.json into the database the current schema points at.
 *
 *   DATABASE_URL=<postgres url> npx tsx scripts/import-data.ts
 *
 * Written for the move from local SQLite to Postgres on deployment. It is
 * additive and skips rows that already exist, so a half-finished run can be
 * repeated without cleaning up first.
 *
 * Prisma accepts ISO-8601 strings for DateTime fields, so the dump needs no
 * date handling. The one thing it cannot do in a single pass is Species and
 * SpeciesMedia, which point at each other: a species is written without its
 * hero image, the media rows follow, and the hero is attached afterwards.
 */
import { PrismaClient } from "@prisma/client";
import { readFile } from "node:fs/promises";

const db = new PrismaClient();
const IN = process.env.EXPORT_FILE ?? "prisma/export.json";

/** createMany in batches: one 25,000-row statement will not fly. */
async function load<T>(
  label: string,
  rows: T[],
  insert: (batch: T[]) => Promise<{ count: number }>,
) {
  if (rows.length === 0) return;
  const SIZE = 500;
  let done = 0;
  for (let i = 0; i < rows.length; i += SIZE) {
    const batch = rows.slice(i, i + SIZE);
    const { count } = await insert(batch);
    done += count;
  }
  console.log(`  ${label.padEnd(18)} ${done}/${rows.length}`);
}

type Row = Record<string, unknown>;

async function main() {
  const data = JSON.parse(await readFile(IN, "utf8")) as Record<string, Row[]>;
  const skip = { skipDuplicates: true } as const;

  console.log(`loading ${IN}\n`);

  await load("user", data.user, (b) => db.user.createMany({ data: b as never, ...skip }));
  await load("school", data.school, (b) => db.school.createMany({ data: b as never, ...skip }));
  await load("habitat", data.habitat, (b) => db.habitat.createMany({ data: b as never, ...skip }));
  await load("ecosystem", data.ecosystem, (b) => db.ecosystem.createMany({ data: b as never, ...skip }));

  // the hero image is attached after the media rows exist
  const species = data.species.map((s) => ({ ...s, heroMediaId: null }));
  await load("species", species, (b) => db.species.createMany({ data: b as never, ...skip }));

  await load("speciesMedia", data.speciesMedia, (b) =>
    db.speciesMedia.createMany({ data: b as never, ...skip }),
  );

  let heroes = 0;
  for (const s of data.species) {
    if (!s.heroMediaId) continue;
    await db.species.update({
      where: { id: s.id as string },
      data: { heroMediaId: s.heroMediaId as string },
    });
    heroes++;
  }
  console.log(`  ${"hero images".padEnd(18)} ${heroes}`);

  await load("mentorApplication", data.mentorApplication, (b) =>
    db.mentorApplication.createMany({ data: b as never, ...skip }),
  );
  await load("mentorProfile", data.mentorProfile, (b) =>
    db.mentorProfile.createMany({ data: b as never, ...skip }),
  );
  await load("model3D", data.model3D, (b) => db.model3D.createMany({ data: b as never, ...skip }));
  await load("favorite", data.favorite, (b) => db.favorite.createMany({ data: b as never, ...skip }));
  await load("auditLog", data.auditLog, (b) => db.auditLog.createMany({ data: b as never, ...skip }));
  await load("trophicLink", data.trophicLink, (b) =>
    db.trophicLink.createMany({ data: b as never, ...skip }),
  );
  await load("sighting", data.sighting, (b) => db.sighting.createMany({ data: b as never, ...skip }));
  await load("video", data.video, (b) => db.video.createMany({ data: b as never, ...skip }));
  await load("videoLike", data.videoLike, (b) =>
    db.videoLike.createMany({ data: b as never, ...skip }),
  );
  await load("videoComment", data.videoComment, (b) =>
    db.videoComment.createMany({ data: b as never, ...skip }),
  );
  await load("conversation", data.conversation, (b) =>
    db.conversation.createMany({ data: b as never, ...skip }),
  );
  await load("message", data.message, (b) => db.message.createMany({ data: b as never, ...skip }));

  console.log("\ndone");
}

main().finally(() => db.$disconnect());
