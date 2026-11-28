import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getSpeciesBySlug, neighbours } from "@/lib/services/species";
import { getCurrentUser } from "@/lib/current-user";
import { resolveSpeciesImage } from "@/lib/species-image";
import { formatBytes } from "@/lib/slug";
import { FoodChain } from "@/components/food-chain";
import { SpeciesMap } from "@/components/species-map";
import { Sightings } from "@/components/sightings";
import { resolveMapKeys } from "@/lib/services/maps";
import { getFoodWeb } from "@/lib/services/foodweb";
import { ModelLauncher } from "@/components/model-launcher";
import { SpeciesPhoto } from "@/components/species-photo";
import { FavoriteButton } from "@/components/favorite-button";
import { ConservationScale, DexNumber, Metric, StatBar, StatusPill, TypeBadge } from "@/components/dex-bits";

export async function generateMetadata({ params }: PageProps<"/dex/[slug]">) {
  const { slug } = await params;
  // metadata must not leak a draft's name or summary to a crawler
  const s = await db.species.findUnique({
    where: { slug },
    select: { commonName: true, summary: true, published: true },
  });
  if (!s || !s.published) return { title: "Not found", robots: { index: false } };
  return { title: s.commonName, description: s.summary };
}

/** Builds the "back to results" link from the search the reader arrived with. */
function backHref(sp: Record<string, string | string[] | undefined>) {
  const carry = ["q", "type", "diet", "conservation", "habitat", "ecosystem", "sort", "page"];
  const params = new URLSearchParams();
  for (const key of carry) {
    const v = sp[key];
    const value = Array.isArray(v) ? v[0] : v;
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return { href: qs ? `/dex?${qs}` : "/dex", filtered: Boolean(qs) };
}

export default async function SpeciesPage({ params, searchParams }: PageProps<"/dex/[slug]">) {
  const [{ slug }, sp, session] = await Promise.all([params, searchParams, getCurrentUser()]);

  const isCurator = session?.role === "ADMIN";
  const species = await getSpeciesBySlug(slug, { includeDrafts: isCurator });
  if (!species) notFound();

  const [{ prev, next }, favorited, web] = await Promise.all([
    neighbours(species.dexNumber),
    session
      ? db.favorite
          .findUnique({ where: { userId_speciesId: { userId: session.uid, speciesId: species.id } } })
          .then(Boolean)
      : Promise.resolve(false),
    getFoodWeb(species.id),
  ]);

  // provider ids for the range map; a failure just means no map
  const mapKeys = await resolveMapKeys(species.scientificName).catch(() => ({
    gbifKey: null,
    inatId: null,
  }));

  const [sightings, mySightings] = await Promise.all([
    db.sighting.findMany({
      where: { speciesId: species.id, status: "APPROVED" },
      orderBy: { createdAt: "desc" },
      take: 12,
      include: { user: { select: { name: true, role: true } } },
    }),
    session
      ? db.sighting.count({ where: { speciesId: species.id, userId: session.uid, status: "PENDING" } })
      : Promise.resolve(0),
  ]);

  const image = resolveSpeciesImage(species);
  const model = species.models[0] ?? null;
  const back = backHref(sp);

  const taxonomy = [
    ["Kingdom", species.kingdom],
    ["Phylum", species.phylum],
    ["Class", species.class],
    ["Order", species.order],
    ["Family", species.family],
  ] as [string, string | null][];

  const measurements = [
    ["Length", species.lengthCm, species.lengthCm && species.lengthCm >= 100 ? "m" : "cm",
      species.lengthCm && species.lengthCm >= 100 ? species.lengthCm / 100 : species.lengthCm],
    ["Weight", species.weightKg, species.weightKg && species.weightKg >= 1000 ? "t" : "kg",
      species.weightKg && species.weightKg >= 1000 ? species.weightKg / 1000 : species.weightKg],
    ["Lifespan", species.lifespanYears, "yrs", species.lifespanYears],
    ["Top speed", species.topSpeedKph, "km/h", species.topSpeedKph],
  ] as [string, number | null, string, number | null][];

  return (
    <article>
      {!species.published && (
        <div className="border-b border-line bg-warn-light">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-6 py-2.5">
            <p className="text-base font-semibold text-warn">
              Draft preview — this animal is not visible to anyone else.
            </p>
            <Link href={`/dashboard/admin/species/${species.id}/edit`} className="btn btn-ghost btn-sm">
              Edit and publish
            </Link>
          </div>
        </div>
      )}

      <div className="border-b border-line bg-subtle">
        <div className="mx-auto max-w-[1400px] px-6 py-5">
          <nav className="flex items-center justify-between gap-4 text-base" aria-label="Catalogue">
            <Link href={back.href} className="text-muted hover:text-ink">
              ← {back.filtered ? "Back to results" : "All species"}
            </Link>
            <div className="flex items-center gap-3 text-sm tabular-nums">
              {prev && (
                <Link href={`/dex/${prev.slug}`} className="text-muted hover:text-brand-dark">
                  ← {String(prev.dexNumber).padStart(3, "0")}
                </Link>
              )}
              {next && (
                <Link href={`/dex/${next.slug}`} className="text-muted hover:text-brand-dark">
                  {String(next.dexNumber).padStart(3, "0")} →
                </Link>
              )}
            </div>
          </nav>
        </div>
      </div>

      {/* photo first, then the name and the facts */}
      <div className="mx-auto grid max-w-[1400px] items-start gap-8 px-6 py-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-8">
          <section>
            <figure className="card overflow-hidden">
              <div className="preview aspect-[16/10]">
                <SpeciesPhoto
                  src={image.src}
                  fallbackSrc={image.fallbackSrc}
                  alt={image.alt}
                  isPhoto={image.isPhoto}
                  className="h-full w-full object-contain"
                />
              </div>
              <figcaption className="border-t border-line px-4 py-2.5 text-sm text-muted">
                {image.credit ? (
                  <>
                    {image.credit.line}
                    {image.credit.sourcePage && (
                      <>
                        {" · "}
                        <a
                          href={image.credit.sourcePage}
                          target="_blank"
                          rel="noreferrer noopener license"
                          className="font-semibold text-brand-dark hover:underline"
                        >
                          File page ↗
                        </a>
                      </>
                    )}
                    {image.credit.licenseUrl && (
                      <>
                        {" · "}
                        <a
                          href={image.credit.licenseUrl}
                          target="_blank"
                          rel="noreferrer noopener license"
                          className="font-semibold text-brand-dark hover:underline"
                        >
                          Licence ↗
                        </a>
                      </>
                    )}
                    {image.credit.modificationNote && ` · ${image.credit.modificationNote}`}
                  </>
                ) : image.isPhoto ? (
                  "Photograph — no credit recorded."
                ) : (
                  "Generated illustration, not a photograph of a real animal."
                )}
              </figcaption>
            </figure>

            <header className="mt-5">
              <DexNumber n={species.dexNumber} className="text-sm font-semibold text-brand-dark" />
              <h1 className="mt-1 text-2xl font-bold leading-[1.15] tracking-tight text-ink">
                {species.commonName}
              </h1>
              <p className="mt-1 text-md italic text-muted">{species.scientificName}</p>

              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <TypeBadge type={species.primaryType} size="md" />
                {species.secondaryType && <TypeBadge type={species.secondaryType} size="md" />}
                <span className="rounded-full border border-line px-2.5 py-1 text-sm text-body">
                  {species.diet}
                </span>
                {species.habitat && (
                  <Link
                    href={`/dex?habitat=${species.habitat.slug}`}
                    className="rounded-full border border-line px-2.5 py-1 text-sm text-body hover:border-brand hover:text-brand-dark"
                  >
                    {species.habitat.name}
                  </Link>
                )}
                {species.ecosystem && (
                  <Link
                    href={`/dex?ecosystem=${species.ecosystem.slug}`}
                    className="rounded-full border border-line px-2.5 py-1 text-sm text-body hover:border-brand hover:text-brand-dark"
                  >
                    {species.ecosystem.name}
                  </Link>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <FavoriteButton
                  speciesId={species.id}
                  initial={favorited}
                  signedIn={Boolean(session)}
                  count={species._count.favorites}
                />
                <a href="#model" className="btn btn-ghost btn-sm">View 3D</a>
                <a href="#range" className="btn btn-ghost btn-sm">Range map</a>
                {(web.totalEats > 0 || web.totalEatenBy > 0) && (
                  <a href="#food-web" className="btn btn-ghost btn-sm">Food web</a>
                )}
              </div>
            </header>
          </section>

          <section>
            <h2 className="label">Field notes</h2>
            <p className="mt-2.5 text-md leading-[1.55] text-ink">{species.summary}</p>
            {species.description && (
              <p className="mt-4 whitespace-pre-line text-base leading-[1.7] text-body">
                {species.description}
              </p>
            )}
            {species.funFact && (
              <div className="card mt-5 p-5" style={{ borderColor: `${image.accent}66` }}>
                <p className="label" style={{ color: image.accent }}>One thing to remember</p>
                <p className="mt-1.5 text-base leading-[1.6] text-ink">{species.funFact}</p>
              </div>
            )}
          </section>

          <section id="model" className="scroll-mt-20">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="label">Three-dimensional view</h2>
              {model ? (
                <p className="text-sm text-muted">
                  {model.format.toUpperCase()} · {formatBytes(model.fileSize)} · submitted by {model.uploader.name}
                </p>
              ) : (
                <Link href="/dashboard/upload" className="text-sm font-semibold text-brand-dark hover:underline">
                  Contribute a model →
                </Link>
              )}
            </div>
            <div className="card mt-2.5 overflow-hidden">
              <ModelLauncher
                url={model?.url ?? null}
                scale={model?.scale ?? 1}
                archetype={image.archetype}
                accent={image.accent}
                caption={model ? model.title : `${species.commonName} · illustration`}
                hasModel={Boolean(model)}
                posterSrc={image.fallbackSrc}
                posterAlt=""
              />
            </div>
            {species.models.length > 1 && (
              <p className="mt-2 text-sm text-muted">
                {species.models.length} approved models on file.
              </p>
            )}
          </section>

          {(species.habitat || species.ecosystem) && (
            <section className="grid gap-4 sm:grid-cols-2">
              {species.habitat && (
                <Link href={`/dex?habitat=${species.habitat.slug}`} className="card card-interactive p-5">
                  <p className="label">Habitat</p>
                  <h3 className="mt-1.5 text-md font-semibold text-ink">{species.habitat.name}</h3>
                  {species.habitat.climate && (
                    <p className="mt-0.5 text-xs text-brand-dark">{species.habitat.climate}</p>
                  )}
                  <p className="mt-2 text-base leading-[1.6] text-body">{species.habitat.description}</p>
                </Link>
              )}
              {species.ecosystem && (
                <Link href={`/dex?ecosystem=${species.ecosystem.slug}`} className="card card-interactive p-5">
                  <p className="label">Ecosystem</p>
                  <h3 className="mt-1.5 text-md font-semibold text-ink">{species.ecosystem.name}</h3>
                  {species.ecosystem.region && (
                    <p className="mt-0.5 text-xs text-brand-dark">{species.ecosystem.region}</p>
                  )}
                  <p className="mt-2 text-base leading-[1.6] text-body">{species.ecosystem.description}</p>
                </Link>
              )}
            </section>
          )}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-20">
          <div className="card p-5">
            <h2 className="label">Conservation status</h2>
            <div className="mt-3.5">
              <ConservationScale code={species.conservation} />
            </div>
          </div>

          <div className="card p-5">
            <h2 className="label">Measurements</h2>
            <p className="mt-1 text-sm text-muted">Real-world figures.</p>
            <div className="mt-3 grid grid-cols-2 gap-x-5 gap-y-1">
              {measurements.map(([label, raw, unit, value]) => (
                <Metric
                  key={label}
                  label={label}
                  value={raw === null ? null : Number(value?.toFixed(1))}
                  unit={unit}
                />
              ))}
            </div>
            {measurements.every(([, raw]) => raw === null) && (
              <p className="mt-3 text-sm text-muted">No measurements recorded yet.</p>
            )}
          </div>

          <div className="card p-5">
            <h2 className="label">Dex ratings</h2>
            <p className="mt-1 text-sm text-muted">
              Game-style scores out of 100 for comparing entries — not measurements.
            </p>
            <div className="mt-3.5 space-y-2.5">
              <StatBar label="Size" value={species.statSize} accent={image.accent} />
              <StatBar label="Mass" value={species.statWeight} accent={image.accent} />
              <StatBar label="Speed" value={species.statSpeed} accent={image.accent} />
              <StatBar label="Longevity" value={species.statLifespan} accent={image.accent} />
              <StatBar label="Cognition" value={species.statIntellect} accent={image.accent} />
              <StatBar label="Rarity" value={species.statRarity} accent={image.accent} />
            </div>
          </div>

          <div className="card p-5">
            <h2 className="label">Classification</h2>
            <dl className="mt-3 space-y-1.5">
              {taxonomy.map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-4 border-b border-line pb-1.5 last:border-0">
                  <dt className="text-sm text-muted">{k}</dt>
                  <dd className="text-base text-body">{v ?? <span className="text-muted">Not recorded</span>}</dd>
                </div>
              ))}
            </dl>
          </div>

          {isCurator && (
            <div className="card p-5">
              <h2 className="label">Curator</h2>
              <div className="mt-2 flex items-center gap-2">
                <StatusPill status={species.published ? "PUBLISHED" : "DRAFT"} />
              </div>
              <Link
                href={`/dashboard/admin/species/${species.id}/edit`}
                className="btn btn-ghost btn-sm mt-3 w-full"
              >
                Edit this animal
              </Link>
            </div>
          )}
        </aside>
      </div>

      <div className="mx-auto max-w-[1400px] px-6 pb-8">
        <Sightings
          slug={species.slug}
          commonName={species.commonName}
          signedIn={Boolean(session)}
          mine={mySightings}
          sightings={sightings.map((s) => ({
            id: s.id,
            imageUrl: s.imageUrl,
            note: s.note,
            place: s.place,
            createdAt: s.createdAt.toISOString(),
            authorName: s.user.name,
            authorRole: s.user.role,
          }))}
        />
      </div>

      <div className="mx-auto max-w-[1400px] px-6 pb-4">
        <section id="range" className="scroll-mt-20">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="label">Where it lives</h2>
            <p className="text-sm text-muted">Real records, not an illustration</p>
          </div>
          <div className="mt-2.5">
            <SpeciesMap
              commonName={species.commonName}
              gbifKey={mapKeys.gbifKey}
              inatId={mapKeys.inatId}
            />
          </div>
        </section>
      </div>

      {/* the web needs the full page width to stay legible */}
      <div className="mx-auto max-w-[1400px] px-6 pb-12">
          <section id="food-web" className="scroll-mt-20">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="label">Food chain</h2>
            <p className="text-sm text-muted">
              Follow it outwards — every card opens the next step
            </p>
          </div>
          <div className="mt-2.5">
            <FoodChain
              focus={{
                commonName: species.commonName,
                scientificName: species.scientificName,
                accentColor: species.accentColor,
                primaryType: species.primaryType,
              }}
              initialEats={web.eats.map((n) => ({
                taxonName: n.taxonName,
                commonName: n.commonName,
                group: n.group,
                sourceCount: n.sourceCount,
                slug: n.slug,
              }))}
              initialEatenBy={web.eatenBy.map((n) => ({
                taxonName: n.taxonName,
                commonName: n.commonName,
                group: n.group,
                sourceCount: n.sourceCount,
                slug: n.slug,
              }))}
            />
          </div>
        </section>
      </div>
    </article>
  );
}
