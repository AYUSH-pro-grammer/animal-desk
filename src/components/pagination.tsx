import Link from "next/link";

/**
 * A windowed pager. With four hundred animals a flat list of every page is
 * unusable, so this shows the ends, the neighbours, and ellipses between.
 */
export function Pagination({
  page,
  pages,
  href,
  label = "Pagination",
}: {
  page: number;
  pages: number;
  href: (p: number) => string;
  label?: string;
}) {
  if (pages <= 1) return null;

  const window = new Set<number>([1, pages, page]);
  for (let d = 1; d <= 2; d++) {
    if (page - d >= 1) window.add(page - d);
    if (page + d <= pages) window.add(page + d);
  }
  const shown = [...window].sort((a, b) => a - b);

  const items: (number | "gap")[] = [];
  shown.forEach((p, i) => {
    if (i > 0 && p - shown[i - 1] > 1) items.push("gap");
    items.push(p);
  });

  return (
    <nav className="mt-10 flex flex-wrap items-center justify-center gap-1.5" aria-label={label}>
      {page > 1 && (
        <Link href={href(page - 1)} className="btn btn-ghost btn-sm" rel="prev">
          ← Previous
        </Link>
      )}

      {items.map((item, i) =>
        item === "gap" ? (
          <span key={`gap-${i}`} className="px-1.5 text-base text-muted" aria-hidden>
            …
          </span>
        ) : (
          <Link
            key={item}
            href={href(item)}
            aria-current={item === page ? "page" : undefined}
            aria-label={`Page ${item}`}
            className={`rounded-md border px-3 py-1.5 text-base tabular-nums transition-colors ${
              item === page
                ? "border-brand bg-brand-light font-semibold text-brand-dark"
                : "border-line text-muted hover:border-muted hover:text-ink"
            }`}
          >
            {item}
          </Link>
        ),
      )}

      {page < pages && (
        <Link href={href(page + 1)} className="btn btn-ghost btn-sm" rel="next">
          Next →
        </Link>
      )}
    </nav>
  );
}
