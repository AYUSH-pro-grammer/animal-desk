import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getFoodWeb } from "@/lib/services/foodweb";
import { PUBLISHED_ONLY } from "@/lib/services/species";
import { resolveSpeciesImage, HERO_MEDIA_INCLUDE } from "@/lib/species-image";
import { FoodWeb } from "@/components/food-web";
import { SpeciesPhoto } from "@/components/species-photo";
import { TypeBadge } from "@/components/dex-bits";

export async function generateMetadata({ params }: PageProps<"/food-web/[slug]">) {
  const { slug } = await params;
  const s = await db.species.findUnique({
    where: { slug },
    select: { commonName: true, published: true },
  });
  if (!s || !s.published) return { title: "Not found", robots: { index: false } };
  return {
    title: `${s.commonName} — food web`,
    description: `What eats ${s.commonName}, and what it eats.`,
  };
}

/** The walk so far, carried in the URL so Back works and the trail is shareable. */
function parseTrail(raw: string | string[] | undefined) {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return [];
  return value
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[a-z0-9-]{1,80}$/.test(s))
    .slice(-5);
}

export default async function FoodWebExplorer({
  params,
  searchParams,
}: PageProps<"/food-web/[slug]">) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);

  const species = await db.species.findUnique({
    where: { slug },
    include: { habitat: { select: { name: true } }, heroMedia: HERO_MEDIA_INCLUDE },
  });
  if (!species || !species.published) notFound();

  const showAll = (Array.isArray(sp.all) ? sp.all[0] : sp.all) === "1";
  const trailSlugs = parseTrail(sp.trail).filter((s) => s !== slug);

  const [web, trail] = await Promise.all([
    getFoodWeb(species.id, showAll ? 60 : 9),
    trailSlugs.length
      ? db.species.findMany({
          where: { slug: { in: trailSlugs }, ...PUBLISHED_ONLY },
          select: { slug: true, commonName: true },
        })
      : Promise.resolve([]),
  ]);

  const image = resolveSpeciesImage(species);
  const nextTrail = [...trailSlugs, slug].slice(-5).join(",");
  const hiddenCount =
    web.totalEats + web.totalEatenBy - (web.eats.length + web.eatenBy.length);

  // keep the walk going: node links carry the trail
  const ordered = trailSlugs
    .map((s) => trail.find((t) => t.slug === s))
    .filter((t): t is { slug: string; commonName: string } => Boolean(t));

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base">
        <Link href="/food-web" className="text-muted hover:text-ink">
          Food web
        </Link>
        {ordered.map((t) => (
          <span key={t.slug} className="flex items-center gap-2">
            <span aria-hidden className="text-muted">
              ›
            </span>
            <Link
              href={`/food-web/${t.slug}`}
              className="text-muted hover:text-brand-dark"
            >
              {t.commonName}
            </Link>
          </span>
        ))}
        <span aria-hidden className="text-muted">
          ›
        </span>
        <span className="font-semibold text-ink">{species.commonName}</span>
      </nav>

      <header className="mt-5 flex flex-wrap items-center gap-5">
        <div className="preview h-24 w-24 shrink-0 overflow-hidden rounded-lg">
          <SpeciesPhoto
            src={image.src}
            fallbackSrc={image.fallbackSrc}
            alt={image.alt}
            isPhoto={image.isPhoto}
            className="h-full w-full object-contain"
          />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold leading-[1.25] text-ink">{species.commonName}</h1>
          <p className="text-base italic text-muted">{species.scientificName}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <TypeBadge type={species.primaryType} />
            <span className="text-sm text-muted">{species.diet}</span>
            {species.habitat && <span className="text-sm text-muted">· {species.habitat.name}</span>}
          </div>
        </div>
        <Link href={`/dex/${species.slug}`} className="btn btn-ghost btn-sm">
          Full dex entry
        </Link>
      </header>

      <div className="mt-6">
        <FoodWeb
          focus={{
            commonName: species.commonName,
            scientificName: species.scientificName,
            accentColor: species.accentColor,
          }}
          data={web}
          linkBase="/food-web"
          linkQuery={nextTrail ? `?trail=${nextTrail}` : ""}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {hiddenCount > 0 && !showAll && (
          <Link
            href={`/food-web/${slug}?all=1${nextTrail ? `&trail=${nextTrail}` : ""}`}
            className="btn btn-ghost btn-sm"
          >
            Show all {web.totalEats + web.totalEatenBy} links
          </Link>
        )}
        {showAll && (
          <Link
            href={`/food-web/${slug}${nextTrail ? `?trail=${nextTrail}` : ""}`}
            className="btn btn-ghost btn-sm"
          >
            Show the strongest links only
          </Link>
        )}
        <p className="text-sm text-muted">
          Animals shown in teal are in the dex — open one to carry on walking the web.
        </p>
      </div>

      {species.summary && (
        <p className="mt-8 max-w-3xl text-base leading-[1.7] text-body">{species.summary}</p>
      )}
    </div>
  );
}
