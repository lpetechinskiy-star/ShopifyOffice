/**
 * Task errors are stored as one string: a short Russian summary, then
 * optionally the provider's full text after DETAIL_MARK. Pages show the
 * summary and put the full text behind «Подробнее».
 */
export const DETAIL_MARK = "\n\nПодробнее:\n";

export function joinError(summary: string, detail?: string | null): string {
  return detail ? `${summary}${DETAIL_MARK}${detail}` : summary;
}

export function splitError(text: string): {
  summary: string;
  detail: string | null;
} {
  const i = text.indexOf(DETAIL_MARK);
  if (i < 0) return { summary: text, detail: null };
  return {
    summary: text.slice(0, i),
    detail: text.slice(i + DETAIL_MARK.length) || null,
  };
}
