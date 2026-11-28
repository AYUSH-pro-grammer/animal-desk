import Link from "next/link";
import { db } from "@/lib/db";
import { dexStats, featuredSpecies, PUBLISHED_ONLY } from "@/lib/services/species";
import { HERO_MEDIA_INCLUDE, resolveSpeciesImage } from "@/lib/species-image";
import { DexCard } from "@/components/dex-card";
import { SpeciesPhoto } from "@/components/species-photo";
import { TypeBadge } from "@/components/dex-bits";

export default async function Home() {
  const [stats, featured, recent] = await Promise.all([
    dexStats(),
    featuredSpecies(),
    db.species.findMany({
      where: PUBLISHED_ONLY,
      orderBy: { dexNumber: "asc" },
      take: 8,
      include: {
        habitat: { select: { name: true } },
        heroMedia: HERO_MEDIA_INCLUDE,
        _count: { select: { models: { where: { status: "APPROVED" } } } },
      },
    }),
  ]);

  const image = featured ? resolveSpeciesImage(featured) : null;

  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        {/* a soft wash so the page does not open on flat white */}
        <div
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(900px 420px at 12% -10%, var(--color-brand-light) 0%, transparent 62%), radial-gradient(700px 380px at 92% 0%, #ede9fe 0%, transparent 60%)",
          }}
          aria-hidden
        />
        <div className="mx-auto grid max-w-[1400px] items-center gap-10 px-6 pb-14 pt-14 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <p className="label">A classroom field guide</p>
            <h1 className="mt-3 text-2xl font-bold leading-[1.15] tracking-tight text-ink">
              A living library of Earth&rsquo;s life.
            </h1>
            <p className="mt-4 max-w-xl text-md leading-[1.6] text-body">
              Start at a habitat, find an animal, look at its photograph or turn its 3D model in
              your hands, and save it to a collection you can come back to.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/dex" className="btn btn-primary">
                Explore the Dex
              </Link>
              <Link href="/habitats" className="btn btn-ghost">
                Browse habitats
              </Link>
            </div>

            <dl className="mt-9 grid max-w-lg grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
              {[
                ["Species", stats.species],
                ["Habitats", stats.habitats],
                ["3D models", stats.models],
                ["Mentors", stats.mentors],
              ].map(([k, v]) => (
                <div key={k as string} className="border-t border-line pt-2.5">
                  <dd className="text-xl font-bold tabular-nums text-ink">{v as number}</dd>
                  <dt className="label mt-0.5">{k as string}</dt>
                </div>
              ))}
            </dl>
          </div>

          {featured && image ? (
            <Link href={`/dex/${featured.slug}`} className="card card-interactive group block shadow-card">
              <div className="preview aspect-[4/3]">
                <SpeciesPhoto
                  src={image.src}
                  fallbackSrc={image.fallbackSrc}
                  alt={image.alt}
                  isPhoto={image.isPhoto}
                  fit="cover"
                  className="h-full w-full transition-transform duration-500 group-hover:scale-[1.04]"
                />
              </div>
              <div className="p-5">
                <p className="label text-brand-dark">Featured animal</p>
                <h2 className="mt-1.5 text-lg font-semibold leading-[1.3] text-ink">
                  {featured.commonName}
                </h2>
                <p className="text-sm italic text-muted">{featured.scientificName}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <TypeBadge type={featured.primaryType} />
                  {featured.habitat && (
                    <span className="text-xs text-muted">{featured.habitat.name}</span>
                  )}
                </div>
                <p className="mt-3 text-base leading-[1.6] text-body">{featured.summary}</p>
                {image.credit && (
                  <p className="mt-2.5 text-xs text-muted">{image.credit.line}</p>
                )}
                <span className="mt-4 inline-flex text-base font-semibold text-brand-dark">
                  Open the entry →
                </span>
              </div>
            </Link>
          ) : (
            <div className="card p-10 text-center">
              <p className="text-md font-semibold text-ink">No animals published yet.</p>
              <p className="mt-2 text-base leading-[1.6] text-body">
                The catalogue is empty, but everything else still works — browse the habitats, or
                sign in as a curator to add the first animal.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Link href="/habitats" className="btn btn-ghost btn-sm">Browse habitats</Link>
                <Link href="/login" className="btn btn-primary btn-sm">Sign in</Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {recent.length > 0 && (
        <section className="mx-auto max-w-[1400px] px-6 py-12">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-lg font-semibold leading-[1.3] text-ink">Start anywhere</h2>
            <Link href="/dex" className="text-base font-semibold text-brand-dark hover:underline">
              All {stats.species} species →
            </Link>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {recent.map((s, i) => (
              <DexCard key={s.id} s={s} index={i} />
            ))}
          </div>
        </section>
      )}

      {/* contribution information sits below discovery */}
      <section className="border-t border-line bg-subtle">
        <div className="mx-auto max-w-[1400px] px-6 py-12">
          <h2 className="text-lg font-semibold leading-[1.3] text-ink">For classrooms</h2>
          <p className="mt-1.5 max-w-2xl text-base leading-[1.6] text-body">
            Schools, teachers and working scientists build the catalogue together. A curator checks
            everything before it goes public.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-4">
            {[
              { n: "01", t: "Schools apply", d: "Register your school. Once a curator approves it you get a fixed number of teacher seats.", href: "/for-schools", cta: "Register a school" },
              { n: "02", t: "Teachers and students", d: "The school creates teacher accounts. Students sign up directly and can browse everything.", href: "/register", cta: "Create an account" },
              { n: "03", t: "Mentors apply directly", d: "Working scientists apply with a bio and areas of expertise, independent of any school.", href: "/for-schools?as=mentor", cta: "Apply to mentor" },
              { n: "04", t: "Specimens get built", d: "Students and teachers upload GLB models against an animal. Curators review before anything goes live.", href: "/dashboard/upload", cta: "Submit a model" },
            ].map((s) => (
              <div key={s.n} className="card flex flex-col p-5">
                <span className="text-xs font-bold text-brand-dark">{s.n}</span>
                <h3 className="mt-2 text-md font-semibold text-ink">{s.t}</h3>
                <p className="mt-1.5 flex-1 text-base leading-[1.6] text-body">{s.d}</p>
                <Link href={s.href} className="mt-3 text-base font-semibold text-brand-dark hover:underline">
                  {s.cta} →
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
