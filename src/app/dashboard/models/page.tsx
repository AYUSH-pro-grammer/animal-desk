import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { formatBytes } from "@/lib/slug";
import { getCurrentUser } from "@/lib/current-user";
import { StatusPill } from "@/components/dex-bits";

export const metadata = { title: "My submissions" };

export default async function MyModelsPage() {
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/dashboard/models");

  const models = await db.model3D.findMany({
    where: session.role === "ADMIN" ? {} : { uploaderId: session.uid },
    orderBy: { createdAt: "desc" },
    include: {
      species: { select: { commonName: true, slug: true, dexNumber: true } },
      uploader: { select: { name: true } },
    },
  });

  if (models.length === 0) {
    return (
      <div className="card p-10 text-center">
        <p className="text-lg font-semibold text-ink">Nothing submitted yet.</p>
        <p className="mt-2 text-sm text-muted">Upload a GLB against any dex entry and it lands here.</p>
        <Link href="/dashboard/upload" className="btn btn-primary mt-5">Contribute a model</Link>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left">
            {["Model", "Species", "Format", "Size", session.role === "ADMIN" ? "Uploader" : "Submitted", "Status"].map((h) => (
              <th key={h} className="label !text-[10px] px-4 py-2.5 font-normal">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {models.map((m) => (
            <tr key={m.id}>
              <td className="px-4 py-3 text-ink">
                {m.title}
                {m.reviewNote && <p className="mt-0.5 text-xs text-muted">Curator: {m.reviewNote}</p>}
              </td>
              <td className="px-4 py-3">
                <Link href={`/dex/${m.species.slug}`} className="text-body hover:text-brand">
                  #{String(m.species.dexNumber).padStart(3, "0")} {m.species.commonName}
                </Link>
              </td>
              <td className="px-4 py-3 text-xs text-muted">{m.format.toUpperCase()}</td>
              <td className="px-4 py-3 text-xs text-muted">{formatBytes(m.fileSize)}</td>
              <td className="px-4 py-3 text-xs text-muted">
                {session.role === "ADMIN" ? m.uploader.name : new Date(m.createdAt).toLocaleDateString()}
              </td>
              <td className="px-4 py-3"><StatusPill status={m.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
