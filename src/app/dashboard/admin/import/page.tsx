import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { ImportPanel } from "@/components/import-panel";

export const metadata = { title: "Bulk import" };

export default async function ImportPage() {
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/dashboard/admin/import");
  if (session.role !== "ADMIN") {
    return <div className="card p-10 text-center text-lg font-semibold text-ink">Curators only.</div>;
  }
  return <ImportPanel />;
}
