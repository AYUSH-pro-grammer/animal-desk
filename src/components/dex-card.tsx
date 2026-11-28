import Link from "next/link";
import { ConservationTag, DexNumber, TypeBadge } from "./dex-bits";
import { SpeciesPhoto } from "./species-photo";
import { resolveSpeciesImage, type HeroMedia } from "@/lib/species-image";

export type DexCardSpecies = {
  slug: string;
  dexNumber: number;
  commonName: string;
  scientificName: string;
  primaryType: string;
  secondaryType: string | null;
  conservation: string;
  accentColor: string | null;
  heroImageUrl: string | null;
  heroMedia?: HeroMedia;
  habitat?: { name: string } | null;
  _count?: { models: number };
};

/** Re-exported so existing imports keep working. */
export { archetypeFor } from "@/lib/species-image";

export function DexCard({
  s,
  index = 0,
  href,
  action,
}: {
  s: DexCardSpecies;
  index?: number;
  /** overrides the destination so filtered results can be returned to */
  href?: string;
  /** rendered under the card, e.g. a remove button on the collection page */
  action?: React.ReactNode;
}) {
  const image = resolveSpeciesImage(s);
  const accent = s.accentColor ?? "#9ea5b4";

  return (
    <div className="flex flex-col">
      <Link
        href={href ?? `/dex/${s.slug}`}
        className="card card-interactive group relative block rise"
        style={
          {
            animationDelay: `${Math.min(index, 16) * 22}ms`,
            "--accent": accent,
          } as React.CSSProperties
        }
      >
        {/* the species colour, so a grid of 24 cards is not 24 identical greys */}
        <span
          className="absolute inset-x-0 top-0 z-10 h-0.5 origin-left scale-x-0 rounded-t-[12px] bg-[var(--accent)] transition-transform duration-300 group-hover:scale-x-100"
          aria-hidden
        />
        {/* 4:3, not a square: wildlife photographs are overwhelmingly 3:2
            landscape, and a square frame cropped a third of each one away */}
        <div
          className="preview relative aspect-[4/3]"
          style={{ background: `linear-gradient(160deg, ${accent}14, ${accent}05 55%, transparent)` }}
        >
          <SpeciesPhoto
            src={image.src}
            fallbackSrc={image.fallbackSrc}
            alt={image.alt}
            isPhoto={image.isPhoto}
            fit="cover"
            className="h-full w-full transition-transform duration-500 group-hover:scale-[1.04]"
          />
          {s._count && s._count.models > 0 && (
            <span className="badge badge--model absolute left-2.5 top-2.5 shadow-card">
              <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden>
                <path d="M5 .8 9 3v4L5 9.2 1 7V3z" fill="none" stroke="currentColor" strokeWidth="1.1" />
              </svg>
              3D
            </span>
          )}
          <span className="absolute right-2.5 top-2.5">
            <ConservationTag code={s.conservation} showLabel={false} />
          </span>
        </div>

        <div className="px-3 py-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="truncate text-sm font-semibold text-ink transition-colors group-hover:text-brand-dark">
              {s.commonName}
            </h3>
            <DexNumber n={s.dexNumber} className="shrink-0 text-xs text-muted" />
          </div>
          <p className="mt-0.5 truncate text-xs italic text-muted">{s.scientificName}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <TypeBadge type={s.primaryType} />
            {s.secondaryType && <TypeBadge type={s.secondaryType} />}
            {s.habitat && <span className="text-xs text-muted">{s.habitat.name}</span>}
          </div>
        </div>
      </Link>
      {action}
    </div>
  );
}
