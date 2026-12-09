import { z } from "zod";

export const ACTION_TYPES = [
  "send_email",
  "send_message",
  "buy_sample",
  "payment",
  "shopify_change",
  "publish",
  "launch_ads",
  "change_ad_budget",
  "financial",
] as const;
export const ActionTypeSchema = z.enum(ACTION_TYPES);
export type ActionType = z.infer<typeof ActionTypeSchema>;

export const ACTION_LABEL: Record<ActionType, string> = {
  send_email: "Отправка письма",
  send_message: "Отправка сообщения",
  buy_sample: "Покупка образца",
  payment: "Оплата",
  shopify_change: "Изменение Shopify-магазина",
  publish: "Публикация контента",
  launch_ads: "Запуск рекламы",
  change_ad_budget: "Изменение рекламного бюджета",
  financial: "Финансовая операция",
};

export const APPROVAL_STATUSES = ["pending", "approved", "rejected", "executed", "failed", "invalidated"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const APPROVAL_STATUS_LABEL: Record<ApprovalStatus, string> = {
  pending: "Ожидает решения",
  approved: "Одобрено",
  rejected: "Отклонено",
  executed: "Выполнено",
  failed: "Ошибка выполнения",
  invalidated: "Недействительно",
};

/** Canonical JSON: sorted keys, so the hash depends only on content. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}
