import { PRODUCT_STATUS_LABEL, isProductStatus, LEVEL_LABEL, BASIS_LABEL } from "@/lib/domain/product";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STATUS_VARIANT = { new: "info", researching: "outline", promising: "brand", rejected: "danger", approved_for_research: "brand" } as const;

export function ProductStatusBadge({ status }: { status: string }) {
  if (!isProductStatus(status)) return <Badge variant="outline">{status}</Badge>;
  return <Badge variant={STATUS_VARIANT[status]}>{PRODUCT_STATUS_LABEL[status]}</Badge>;
}

/** Score dial. Null = not scored (e.g. imported from CSV). */
export function ScoreDial({ score, size = 44 }: { score: number | null; size?: number }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const v = score ?? 0;
  const color = score === null ? "var(--muted-foreground)" : v >= 70 ? "var(--brand)" : v >= 45 ? "var(--status-approval)" : "var(--status-error)";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} title={score === null ? "Оценка не рассчитана" : `Оценка ${score}/100`}>
      <svg viewBox="0 0 44 44" className="size-full -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" stroke="var(--muted)" strokeWidth="4" />
        <circle cx="22" cy="22" r={r} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-mono text-[12.5px] font-medium tabular-nums">{score ?? "—"}</span>
    </div>
  );
}

/**
 * Level with an explicit basis, e.g. "Высокий · Факт". A level without a
 * source (a hypothesis) is not a number: it shows «нет данных».
 */
export function LevelBasis({ label, level, basis, className }: { label: string; level: string; basis: string; className?: string }) {
  if (level !== "unknown" && basis === "hypothesis")
    return (
      <div className={cn("min-w-0", className)}>
        {label && <div className="text-[11.5px] text-muted-foreground">{label}</div>}
        <div className="text-[13px] text-muted-foreground" title={`Гипотеза модели без источника: ${LEVEL_LABEL[level] ?? level}`}>
          нет данных
        </div>
      </div>
    );
  const unknown = level === "unknown";
  return (
    <div className={cn("min-w-0", className)}>
      <div className="text-[11.5px] text-muted-foreground">{label}</div>
      <div className="text-[13px]">
        {LEVEL_LABEL[level] ?? level}
        {!unknown && <span className={cn("ml-1 text-[11.5px]", basis === "fact" ? "text-brand" : basis === "estimate" ? "text-status-queued" : "text-status-approval")}>· {BASIS_LABEL[basis] ?? basis}</span>}
      </div>
    </div>
  );
}

export function Price({ value, currency = "USD", missing = "нет данных" }: { value: number | null; currency?: string; missing?: string }) {
  if (value === null) return <span className="text-muted-foreground">{missing}</span>;
  return <span className="font-mono tabular-nums">{new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value)}</span>;
}
