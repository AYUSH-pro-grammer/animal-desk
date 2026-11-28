import Link from "next/link";
import { getCurrentUser } from "@/lib/current-user";
import { ROLE_LABEL } from "@/lib/constants";
import { DashNav } from "@/components/dash-nav";

/**
 * The layout cannot see which dashboard page was asked for, so each page does
 * its own redirect carrying its own `next`. Here we only render the shell.
 */
export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const session = await getCurrentUser();

  if (!session) {
    return <div className="mx-auto max-w-[1400px] px-6 py-10">{children}</div>;
  }

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label">{ROLE_LABEL[session.role]} workspace</p>
          <h1 className="mt-1.5 text-xl font-bold leading-[1.25] text-ink">{session.name}</h1>
        </div>
        <Link href="/dex" className="btn btn-ghost btn-sm">
          Browse the dex
        </Link>
      </header>
      <DashNav role={session.role} />
      <div className="mt-7">{children}</div>
    </div>
  );
}
