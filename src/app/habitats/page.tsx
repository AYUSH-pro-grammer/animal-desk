import Link from "next/link";
import { regions } from "@/lib/services/species";

export const metadata = { title: "Habitats" };

export default async function HabitatsPage() {
  const { habitats, ecosystems } = await regions();

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <header className="max-w-2xl">
        <p className="label">Where everything lives</p>
        <h1 className="mt-2 text-xl font-bold leading-[1.25] text-ink">Habitats &amp; ecosystems</h1>
        <p className="mt-3 text-body">
          Every dex entry is filed under a habitat — the physical setting — and an ecosystem,
          the named region it belongs to. Pick either to filter the catalogue.
        </p>
      </header>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-ink">Habitats</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {habitats.map((h, i) => (
            <Link
              key={h.id}
              href={`/dex?habitat=${h.slug}`}
              className="card card-interactive p-5 rise"
              style={{ animationDelay: `${i * 25}ms` }}
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-lg font-semibold text-ink">{h.name}</h3>
                <span className="text-sm text-brand tabular-nums">{h._count.species}</span>
              </div>
              {h.climate && <p className="mt-0.5 text-xs text-muted">{h.climate}</p>}
              <p className="mt-2.5 text-sm leading-relaxed text-muted">{h.description}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-lg font-semibold text-ink">Ecosystems</h2>
        <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {ecosystems.map((e) => (
            <Link
              key={e.id}
              href={`/dex?ecosystem=${e.slug}`}
              className="card card-interactive p-5"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-md font-semibold text-ink">{e.name}</h3>
                <span className="text-base font-bold tabular-nums text-brand-dark">
                  {e._count.species}
                </span>
              </div>
              {e.region && <p className="mt-0.5 text-xs text-muted">{e.region}</p>}
              <p className="mt-2 text-base leading-[1.6] text-body">{e.description}</p>
              <p className="mt-3 text-sm font-semibold text-brand-dark">
                {e._count.species === 0
                  ? "No published animals yet"
                  : `See ${e._count.species} ${e._count.species === 1 ? "animal" : "animals"} →`}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
