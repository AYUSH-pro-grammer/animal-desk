import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { getSpeciesForEdit, loadRegions } from "@/lib/services/curator";
import { db } from "@/lib/db";
import { SpeciesEditor, type EditorValues } from "@/components/species-editor";

export const metadata = { title: "Edit animal" };

const num = (v: number | null) => (v === null || v === undefined ? "" : String(v));

export default async function EditSpeciesPage({
  params,
}: PageProps<"/dashboard/admin/species/[id]/edit">) {
  const session = await getCurrentUser();
  const { id } = await params;
  if (!session) redirect(`/login?next=/dashboard/admin/species/${id}/edit`);
  if (session.role !== "ADMIN") {
    return <div className="card p-10 text-center text-lg font-semibold text-ink">Curators only.</div>;
  }

  const [species, { habitats, ecosystems }, eats, eatenBy] = await Promise.all([
    getSpeciesForEdit(id),
    loadRegions(),
    db.trophicLink.count({ where: { speciesId: id, direction: "EATS" } }),
    db.trophicLink.count({ where: { speciesId: id, direction: "EATEN_BY" } }),
  ]);
  if (!species) notFound();

  const initial: EditorValues = {
    dexNumber: String(species.dexNumber),
    commonName: species.commonName,
    scientificName: species.scientificName,
    primaryType: species.primaryType,
    secondaryType: species.secondaryType ?? "",
    diet: species.diet,
    conservation: species.conservation,
    summary: species.summary,
    description: species.description ?? "",
    funFact: species.funFact ?? "",
    habitat: species.habitat?.slug ?? "",
    ecosystem: species.ecosystem?.slug ?? "",
    kingdom: species.kingdom ?? "",
    phylum: species.phylum ?? "",
    class: species.class ?? "",
    order: species.order ?? "",
    family: species.family ?? "",
    lengthCm: num(species.lengthCm),
    weightKg: num(species.weightKg),
    lifespanYears: num(species.lifespanYears),
    topSpeedKph: num(species.topSpeedKph),
    statSize: String(species.statSize),
    statWeight: String(species.statWeight),
    statSpeed: String(species.statSpeed),
    statLifespan: String(species.statLifespan),
    statIntellect: String(species.statIntellect),
    statRarity: String(species.statRarity),
    accentColor: species.accentColor ?? "",
  };

  return (
    <SpeciesEditor
      mode="edit"
      speciesId={species.id}
      slug={species.slug}
      published={species.published}
      initial={initial}
      habitats={habitats}
      ecosystems={ecosystems}
      webCounts={{ eats, eatenBy }}
      currentPhoto={
        species.heroMedia
          ? {
              url: species.heroMedia.url,
              credit: species.heroMedia.credit,
              creator: species.heroMedia.creator,
              workTitle: species.heroMedia.workTitle,
              licenseName: species.heroMedia.licenseName,
              licenseUrl: species.heroMedia.licenseUrl,
              sourcePage: species.heroMedia.sourcePage,
              provider: species.heroMedia.provider,
            }
          : species.heroImageUrl
            ? {
                url: species.heroImageUrl,
                credit: "Legacy image — no credit recorded.",
                creator: null,
                workTitle: null,
                licenseName: null,
                licenseUrl: null,
                sourcePage: null,
                provider: "upload",
              }
            : null
      }
    />
  );
}
