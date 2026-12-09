export const PRODUCT_STATUSES = ["new", "researching", "promising", "rejected", "approved_for_research"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const PRODUCT_STATUS_LABEL: Record<ProductStatus, string> = {
  new: "New",
  researching: "Researching",
  promising: "Promising",
  rejected: "Rejected",
  approved_for_research: "Approved for Further Research",
};

export function isProductStatus(v: string): v is ProductStatus {
  return (PRODUCT_STATUSES as readonly string[]).includes(v);
}

export const LEVEL_LABEL: Record<string, string> = { low: "Низкий", medium: "Средний", high: "Высокий", unknown: "Неизвестно" };
export const BASIS_LABEL: Record<string, string> = { fact: "Факт", estimate: "Оценка", hypothesis: "Гипотеза" };
export const RELIABILITY_LABEL: Record<string, string> = {
  verified: "Проверено",
  unverified: "Не проверено",
  estimated: "Оценка",
  unknown: "Неизвестно",
  low: "Низкая",
  medium: "Средняя",
  high: "Высокая",
};
export const SOURCE_STATUS_LABEL: Record<string, string> = {
  ok: "Доступен",
  blocked: "Доступ ограничен",
  robots_disallowed: "Запрещено robots.txt",
  error: "Ошибка загрузки",
};
