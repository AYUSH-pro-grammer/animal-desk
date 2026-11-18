import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { loadRegions } from "@/lib/services/curator";
import { EMPTY_EDITOR, SpeciesEditor } from "@/components/species-editor";
import { db } from "@/lib/db";

export const metadata = { title: "Add animal" };

export default async function NewSpeciesPage() {
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/dashboard/admin/species/new");
  if (session.role !== "ADMIN") {
    return <div className="card p-10 text-center text-lg font-semibold text-ink">Curators only.</div>;
  }

  const [{ habitats, ecosystems }, highest] = await Promise.all([
    loadRegions(),
    db.species.findFirst({ orderBy: { dexNumber: "desc" }, select: { dexNumber: true } }),
  ]);

  return (
    <>
      <p className="card mb-5 p-4 text-base text-body">
        Looking for an animal that already exists somewhere?{" "}
        <Link href="/dashboard/admin/species/discover" className="font-semibold text-brand-dark hover:underline">
          Search by name
        </Link>{" "}
        to prefill the taxonomy instead of typing it.
      </p>
      <SpeciesEditor
      mode="create"
      initial={{ ...EMPTY_EDITOR, dexNumber: String((highest?.dexNumber ?? 0) + 1) }}
      habitats={habitats}
      ecosystems={ecosystems}
      />
    </>
  );
}
