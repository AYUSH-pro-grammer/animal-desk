"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/constants";

const ITEMS: { href: string; label: string; roles: Role[] }[] = [
  { href: "/dashboard", label: "Overview", roles: ["ADMIN", "SCHOOL", "TEACHER", "STUDENT", "MENTOR"] },
  { href: "/dashboard/collection", label: "Collection", roles: ["ADMIN", "SCHOOL", "TEACHER", "STUDENT", "MENTOR"] },
  { href: "/dashboard/admin", label: "Approvals", roles: ["ADMIN"] },
  { href: "/dashboard/admin/species", label: "Species", roles: ["ADMIN"] },
  { href: "/dashboard/admin/import", label: "Bulk import", roles: ["ADMIN"] },
  { href: "/dashboard/school", label: "Teachers", roles: ["SCHOOL"] },
  { href: "/dashboard/upload", label: "Contribute a model", roles: ["ADMIN", "TEACHER", "STUDENT", "MENTOR"] },
  { href: "/dashboard/models", label: "My submissions", roles: ["ADMIN", "TEACHER", "STUDENT", "MENTOR"] },
];

export function DashNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const items = ITEMS.filter((i) => i.roles.includes(role));
  return (
    <nav className="mt-6 flex flex-wrap gap-1 border-b border-line">
      {items.map((i) => {
        const active =
          pathname === i.href ||
          (i.href !== "/dashboard" && pathname.startsWith(i.href + "/"));
        return (
          <Link
            key={i.href}
            href={i.href}
            className={`-mb-px border-b-2 px-3.5 py-2 text-sm transition-colors ${
              active
                ? "border-brand text-brand"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
