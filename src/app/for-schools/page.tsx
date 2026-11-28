import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { InstitutionForms } from "./institution-forms";

export const metadata = {
  title: "For schools, teachers and mentors",
  description:
    "Register a school, understand how teacher accounts are created, or apply to mentor independently of any school.",
};

export default async function ForSchoolsPage({ searchParams }: PageProps<"/for-schools">) {
  const session = await getCurrentUser();
  if (session) redirect("/dashboard");
  const sp = await searchParams;
  const initial = (Array.isArray(sp.as) ? sp.as[0] : sp.as) === "mentor" ? "mentor" : "school";

  return (
    <div className="mx-auto max-w-[1100px] px-6 py-14">
      <header className="max-w-2xl">
        <p className="label">Institutions</p>
        <h1 className="mt-2 text-xl font-bold leading-[1.25] text-ink">
          For schools, teachers and mentors
        </h1>
        <p className="mt-3 text-md leading-[1.6] text-body">
          Students sign up on their own. Everything else is checked by a curator first, so that
          a classroom can trust what it reads here.
        </p>
      </header>

      <section className="mt-9 grid gap-4 md:grid-cols-3">
        {[
          {
            n: "01",
            t: "A school applies",
            d: "Register the institution below. A curator reads the application and approves it, usually within a day.",
          },
          {
            n: "02",
            t: "The school adds teachers",
            d: "Once approved, the school creates teacher accounts itself from its dashboard, up to its seat limit. Teachers do not sign up here.",
          },
          {
            n: "03",
            t: "Mentors apply directly",
            d: "A working scientist or educator applies with a bio, independent of any school, and gets a public profile once approved.",
          },
        ].map((s) => (
          <div key={s.n} className="card p-5">
            <span className="text-xs font-bold text-brand-dark">{s.n}</span>
            <h2 className="mt-2 text-md font-semibold text-ink">{s.t}</h2>
            <p className="mt-1.5 text-base leading-[1.6] text-body">{s.d}</p>
          </div>
        ))}
      </section>

      <InstitutionForms initialKind={initial} />

      <p className="mt-8 text-base text-body">
        Just here to browse?{" "}
        <Link href="/register" className="font-semibold text-brand-dark hover:underline">
          Create a student account
        </Link>{" "}
        or{" "}
        <Link href="/login" className="font-semibold text-brand-dark hover:underline">
          sign in
        </Link>
        .
      </p>
    </div>
  );
}
