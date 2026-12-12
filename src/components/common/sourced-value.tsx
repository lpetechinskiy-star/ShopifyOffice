import { isStale, money, sourceDate } from "@/lib/domain/sourced";
import { RefreshData } from "@/components/common/refresh-data";
import { cn } from "@/lib/utils";

export interface SourcedValueProps {
  amount: number | null;
  currency?: string;
  /** CJ, Amazon, a host name… */
  platform?: string | null;
  url?: string | null;
  date?: Date | string | null;
  /** e.g. «цена со страницы, без доставки» */
  note?: string | null;
  /** shown for a stale value: re-runs the agent for this product */
  refresh?: {
    productId: string;
    agentId: "market-analyst" | "supplier-manager" | "profit-analyst";
  };
  className?: string;
}

/**
 * A number with its source and date: «$9.40 · CJ · 12.12.2026». Without a
 * source the value is «нет данных» — never a guess. Older than 7 days →
 * «устарело» with «Обновить».
 */
export function SourcedValue({
  amount,
  currency = "USD",
  platform,
  url,
  date,
  note,
  refresh,
  className,
}: SourcedValueProps) {
  if (amount === null || !date)
    return (
      <span
        className={cn("text-muted-foreground", className)}
        data-testid="no-data"
      >
        нет данных
      </span>
    );
  const stale = isStale(date);
  const origin = (
    <>
      {platform ?? "источник"} · {sourceDate(date)}
    </>
  );
  return (
    <span
      className={cn(
        "inline-flex flex-wrap items-baseline gap-x-1.5",
        className,
      )}
      data-testid="sourced-value"
    >
      <span className="font-mono tabular-nums">{money(amount, currency)}</span>
      <span className="text-[11.5px] text-muted-foreground">
        ·{" "}
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noreferrer noopener"
            className="underline underline-offset-2 hover:text-foreground"
          >
            {origin}
          </a>
        ) : (
          origin
        )}
      </span>
      {note && <span className="text-[11px] text-status-approval">{note}</span>}
      {stale && (
        <span className="inline-flex items-center gap-1" data-testid="stale">
          <span className="rounded bg-status-approval/15 px-1 text-[10.5px] text-status-approval">
            устарело
          </span>
          {refresh && <RefreshData {...refresh} />}
        </span>
      )}
    </span>
  );
}
