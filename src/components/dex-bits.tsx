import { CONSERVATION, TYPE_COLOR, type ConservationCode } from "@/lib/constants";

export function DexNumber({ n, className = "" }: { n: number; className?: string }) {
  return <span className={`tabular-nums ${className}`}>#{String(n).padStart(3, "0")}</span>;
}

/** Type badge, styled as a format pill (§4 .format-badge). */
export function TypeBadge({ type, size = "sm" }: { type: string; size?: "sm" | "md" }) {
  const color = TYPE_COLOR[type] ?? "#5c6070";
  return (
    <span
      className={`badge ${size === "md" ? "!px-2.5 !py-1 !text-[11px]" : ""}`}
      style={{ backgroundColor: `${color}1f`, color }}
    >
      {type}
    </span>
  );
}

export function ConservationTag({ code, showLabel = true }: { code: string; showLabel?: boolean }) {
  const c = CONSERVATION[code as ConservationCode] ?? CONSERVATION.DD;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="badge" style={{ backgroundColor: `${c.color}1f`, color: c.color }}>
        {code}
      </span>
      {showLabel && <span className="text-sm text-muted">{c.label}</span>}
    </span>
  );
}

/** The IUCN scale drawn as seven steps, with the current one lit. */
export function ConservationScale({ code }: { code: string }) {
  const order: ConservationCode[] = ["LC", "NT", "VU", "EN", "CR", "EW", "EX"];
  const current = CONSERVATION[code as ConservationCode] ?? CONSERVATION.DD;
  return (
    <div>
      <div className="flex gap-1">
        {order.map((k) => {
          const step = CONSERVATION[k];
          const on = step.level <= current.level && current.level > 0;
          return (
            <div key={k} className="flex-1 min-w-0">
              <div
                className="h-2 rounded-sm transition-colors"
                style={{ backgroundColor: on ? step.color : "var(--color-line)" }}
              />
              <div
                className={`mt-1 text-[10px] text-center tabular-nums ${
                  k === code ? "text-ink font-bold" : "text-muted"
                }`}
              >
                {k}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-base text-body">
        <span className="font-semibold text-ink">{current.label}</span>
        {current.level === 0 && " — not enough survey data to assess"}
      </p>
    </div>
  );
}

export function StatBar({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr_2.25rem] items-center gap-3">
      <span className="label">{label}</span>
      <div className="h-1.5 rounded-full bg-line overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{
            width: `${Math.max(2, Math.min(100, value))}%`,
            background: `linear-gradient(90deg, ${accent}aa, ${accent})`,
          }}
        />
      </div>
      <span className="text-sm tabular-nums text-body text-right">{value}</span>
    </div>
  );
}

export function Metric({ label, value, unit }: { label: string; value: string | number | null; unit?: string }) {
  return (
    <div className="border-t border-line pt-2.5">
      <div className="label">{label}</div>
      <div className="mt-0.5 text-md font-semibold text-ink tabular-nums">
        {value === null || value === "" ? <span className="text-muted font-normal">—</span> : value}
        {value !== null && value !== "" && unit ? (
          <span className="ml-1 text-sm font-normal text-muted">{unit}</span>
        ) : null}
      </div>
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    APPROVED: "bg-success/12 text-success",
    PUBLISHED: "bg-success/12 text-success",
    PENDING: "badge--warn",
    DRAFT: "badge--warn",
    REJECTED: "bg-error/10 text-error",
  };
  return <span className={`badge ${map[status] ?? "bg-subtle text-muted"}`}>{status}</span>;
}
