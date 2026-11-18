import Link from "next/link";
import { mappedSpecies } from "@/lib/services/maps";
import { dexStats } from "@/lib/services/species";
import { WorldMap } from "@/components/world-map";

export const metadata = {
  title: "Map",
  description: "Every animal in the dex placed on a world map by habitat and ecosystem.",
};

export default async function MapPage() {
  const [species, stats] = await Promise.all([mappedSpecies(), dexStats()]);
  const unplaced = stats.species - species.length;

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <header className="max-w-2xl">
        <p className="label">Where everything lives</p>
        <h1 className="mt-2 text-xl font-bold leading-[1.25] text-ink">The world map</h1>
        <p className="mt-3 text-md leading-[1.6] text-body">
          Every animal in the dex, placed by the region it belongs to. Filter by group, then
          open one to see where it has actually been recorded.
        </p>
      </header>

      <div className="mt-8">
        <WorldMap species={species} />
      </div>

      {unplaced > 0 && (
        <p className="mt-4 max-w-3xl text-base leading-[1.6] text-body">
          {unplaced} of {stats.species} animals have no habitat or ecosystem recorded yet, so
          they are not on the map. A curator can add one from{" "}
          <Link href="/dashboard/admin/species" className="font-semibold text-brand-dark hover:underline">
            the species list
          </Link>
          .
        </p>
      )}
    </div>
  );
}
