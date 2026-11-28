import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { TaxonSearch } from "@/components/taxon-search";

export const metadata = { title: "Find an animal" };

export default async function DiscoverPage() {
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/dashboard/admin/species/discover");
  if (session.role !== "ADMIN") {
    return <div className="card p-10 text-center text-lg font-semibold text-ink">Curators only.</div>;
  }
  return <TaxonSearch />;
}
