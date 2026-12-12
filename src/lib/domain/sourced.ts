/**
 * Rule of numbers: a price, margin or demand is shown only with its source
 * and date («$9.40 · CJ · 12.12.2026»). Anything older than 7 days is marked
 * «устарело» and can be refreshed.
 */
export const STALE_DAYS = 7;
const DAY_MS = 86_400_000;

export function isStale(
  date: Date | string | null | undefined,
  now = Date.now(),
): boolean {
  if (!date) return false;
  const t = new Date(date).getTime();
  return Number.isFinite(t) && now - t > STALE_DAYS * DAY_MS;
}

/** 12.12.2026 */
export function sourceDate(date: Date | string): string {
  const d = new Date(date);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
}

export function money(amount: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    amount,
  );
}

/** «$9.40 · CJ · 12.12.2026», or «нет данных» without a source. */
export function sourceLine(
  amount: number | null,
  source: { platform: string; date: Date | string } | null,
  currency = "USD",
): string {
  if (amount === null || !source) return "нет данных";
  return `${money(amount, currency)} · ${source.platform} · ${sourceDate(source.date)}`;
}

/** How a price was read, in words for the UI. */
export const PRICE_BASIS_LABEL: Record<string, string> = {
  api: "API",
  markup: "разметка страницы",
  page_text: "текст страницы",
  search_snippet: "из текста страницы",
  user: "введено вами",
};

/** The host of a link as a short source name. */
export function hostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "источник";
  }
}
