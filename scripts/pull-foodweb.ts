/**
 * Pulls predator/prey links for every species from GloBI.
 *
 *   npx tsx scripts/pull-foodweb.ts
 *
 * Additive: it only writes the TrophicLink table and never touches a species
 * record. Safe to re-run; each animal's links are replaced, not duplicated.
 */
import { PrismaClient } from "@prisma/client";
import { fetchTrophic } from "../src/lib/services/globi";

const db = new PrismaClient();

async function main() {
  const all = await db.species.findMany({
    select: { id: true, scientificName: true, commonName: true },
    orderBy: { dexNumber: "asc" },
  });
  const byName = new Map(all.map((s) => [s.scientificName.toLowerCase(), s]));
  const byBinomial = new Map(
    all.map((s) => [s.scientificName.split(/\s+/).slice(0, 2).join(" ").toLowerCase(), s]),
  );
  const resolve = (n: string) =>
    byName.get(n.toLowerCase()) ?? byBinomial.get(n.toLowerCase()) ?? null;

  let links = 0;
  for (const s of all) {
    try {
      const [prey, predators] = await Promise.all([
        fetchTrophic(s.scientificName, "EATS", 40),
        fetchTrophic(s.scientificName, "EATEN_BY", 40),
      ]);
      await db.trophicLink.deleteMany({ where: { speciesId: s.id } });
      for (const [direction, rows] of [["EATS", prey], ["EATEN_BY", predators]] as const) {
        for (const r of rows) {
          if (r.taxonName.toLowerCase() === s.scientificName.toLowerCase()) continue;
          const match = resolve(r.taxonName);
          await db.trophicLink.create({
            data: {
              speciesId: s.id,
              direction,
              taxonName: r.taxonName,
              taxonCommonName: match?.commonName ?? null,
              taxonGroup: r.taxonGroup,
              relatedSpeciesId: match?.id ?? null,
              sourceCount: r.sourceCount,
            },
          });
          links++;
        }
      }
      console.log(`${s.commonName.padEnd(28)} prey ${String(prey.length).padStart(2)}  predators ${String(predators.length).padStart(2)}`);
    } catch (e) {
      console.log(`${s.commonName.padEnd(28)} skipped — ${(e as Error).message}`);
    }
    await new Promise((r) => setTimeout(r, 350)); // be polite to GloBI
  }
  console.log("\ntotal links:", links);
  console.log(
    "links joining two catalogue animals:",
    await db.trophicLink.count({ where: { NOT: { relatedSpeciesId: null } } }),
  );
}

main().finally(() => db.$disconnect());
