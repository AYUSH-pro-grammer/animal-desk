import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { PUBLISHED_ONLY } from "@/lib/services/species";
import { HERO_MEDIA_INCLUDE } from "@/lib/species-image";
import { DexCard } from "@/components/dex-card";
import { RemoveFavorite } from "@/components/remove-favorite";

export const metadata = { title: "Saved collection" };

export default async function CollectionPage() {
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/dashboard/collection");

  // the whole collection, not a preview — and drafts never show here either
  const favorites = await db.favorite.findMany({
    where: { userId: session.uid, species: PUBLISHED_ONLY },
    orderBy: { createdAt: "desc" },
    include: {
      species: {
        include: {
          habitat: { select: { name: true } },
          heroMedia: HERO_MEDIA_INCLUDE,
          _count: { select: { models: { where: { status: "APPROVED" } } } },
        },
      },
    },
  });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-ink">Your collection</h2>
          <p className="mt-1 text-base text-muted">
            {favorites.length === 0
              ? "Nothing saved yet."
              : `${favorites.length} ${favorites.length === 1 ? "animal" : "animals"} saved.`}
          </p>
        </div>
        <Link href="/dex" className="btn btn-ghost btn-sm">
          Explore the Dex
        </Link>
      </div>

      {favorites.length === 0 ? (
        <div className="card mt-6 p-12 text-center">
          <p className="text-md font-semibold text-ink">Save an animal to start a collection.</p>
          <p className="mx-auto mt-2 max-w-md text-base leading-[1.6] text-body">
            Open any entry in the dex and choose Save. Everything you save shows up here, on any
            device you sign in on.
          </p>
          <Link href="/dex" className="btn btn-primary mt-5">
            Explore the Dex
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
          {favorites.map((f, i) => (
            <DexCard
              key={f.id}
              s={f.species}
              index={i}
              action={<RemoveFavorite speciesId={f.species.id} name={f.species.commonName} />}
            />
          ))}
        </div>
      )}
    </div>
  );
}
