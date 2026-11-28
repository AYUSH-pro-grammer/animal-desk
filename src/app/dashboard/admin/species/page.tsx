import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { listCuratorSpecies } from "@/lib/services/curator";
import { CuratorSpeciesFilters } from "@/components/curator-species-filters";
import { StatusPill } from "@/components/dex-bits";
import { Pagination } from "@/components/pagination";

export const metadata = { title: "Species" };

export default async function CuratorSpeciesPage({
  searchParams,
}: PageProps<"/dashboard/admin/species">) {
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/dashboard/admin/species");
  if (session.role !== "ADMIN") {
    return (
      <div className="card p-10 text-center">
        <p className="text-lg font-semibold text-ink">Curators only.</p>
        <p className="mt-2 text-base text-muted">Only admin accounts can add or edit species.</p>
      </div>
    );
  }

  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const statusParam = typeof sp.status === "string" ? sp.status : "all";
  const status = statusParam === "draft" || statusParam === "published" ? statusParam : "all";
  const page = Number(typeof sp.page === "string" ? sp.page : 1) || 1;

  const { items, total, drafts, pages } = await listCuratorSpecies({ q, status, page });

  function pageHref(p: number) {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (status !== "all") next.set("status", status);
    next.set("page", String(p));
    return `/dashboard/admin/species?${next.toString()}`;
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-ink">Species catalogue</h2>
          <p className="mt-1 text-base text-muted">
            {total} {total === 1 ? "record" : "records"}
            {drafts > 0 && ` · ${drafts} draft${drafts === 1 ? "" : "s"}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/admin/import" className="btn btn-ghost btn-sm">
            Bulk import
          </Link>
          <Link href="/dashboard/admin/species/discover" className="btn btn-ghost btn-sm">
            Find an animal
          </Link>
          <Link href="/dashboard/admin/species/new" className="btn btn-primary btn-sm">
            Add animal
          </Link>
        </div>
      </div>

      <div className="mt-5">
        <CuratorSpeciesFilters q={q} status={status} />
      </div>

      {items.length === 0 ? (
        <div className="card mt-5 p-10 text-center">
          <p className="text-md font-semibold text-ink">Nothing matches that.</p>
          <p className="mt-1.5 text-base text-muted">
            {q || status !== "all"
              ? "Try clearing the search or the status filter."
              : "Add the first animal to get started."}
          </p>
          <Link href="/dashboard/admin/species/new" className="btn btn-primary mt-5">
            Add animal
          </Link>
        </div>
      ) : (
        <div className="card mt-5 overflow-x-auto">
          <table className="w-full min-w-[46rem] text-base">
            <thead>
              <tr className="border-b border-line text-left">
                {["Dex", "Animal", "Habitat", "Photo", "Status", "Updated", ""].map((h, i) => (
                  <th key={i} scope="col" className="label px-4 py-2.5 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 tabular-nums text-muted">
                    #{String(s.dexNumber).padStart(3, "0")}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-ink">{s.commonName}</span>
                    <span className="block text-sm italic text-muted">{s.scientificName}</span>
                  </td>
                  <td className="px-4 py-3 text-muted">{s.habitat?.name ?? "—"}</td>
                  <td className="px-4 py-3">
                    {s.heroMediaId || s.heroImageUrl ? (
                      <span className="badge badge--model">Photo</span>
                    ) : (
                      <span className="text-sm text-muted">Illustration</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill status={s.published ? "PUBLISHED" : "DRAFT"} />
                  </td>
                  <td className="px-4 py-3 text-sm text-muted">
                    {new Date(s.updatedAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-3 whitespace-nowrap">
                      <Link
                        href={`/dex/${s.slug}${s.published ? "" : "?preview=1"}`}
                        className="text-sm font-semibold text-brand-dark hover:underline"
                      >
                        Preview
                      </Link>
                      <Link
                        href={`/dashboard/admin/species/${s.id}/edit`}
                        className="text-sm font-semibold text-brand-dark hover:underline"
                      >
                        Edit
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} pages={pages} href={pageHref} label="Species pages" />
    </div>
  );
}
