import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { UploadStudio } from "@/components/upload-studio";

export const metadata = { title: "Contribute a model" };

export default async function UploadPage() {
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/dashboard/upload");
  if (session.role === "SCHOOL") {
    return (
      <div className="card p-10 text-center">
        <p className="text-lg font-semibold text-ink">Use a teacher or student account.</p>
        <p className="mt-2 text-sm text-muted">
          School accounts manage seats; the people in those seats do the contributing.
        </p>
      </div>
    );
  }

  const species = await db.species.findMany({
    where: { published: true },
    orderBy: { dexNumber: "asc" },
    select: { id: true, dexNumber: true, commonName: true, slug: true, primaryType: true, accentColor: true },
  });

  return <UploadStudio species={species} autoApprove={session.role === "ADMIN"} />;
}
