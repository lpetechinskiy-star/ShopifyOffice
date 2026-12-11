/** Russian verb agreement for the agents' names (Mira, Luna, Nora are women). */
const FEMALE = new Set(["product-hunter", "ad-strategist", "store-manager"]);

export function said(agentId: string | null, masculine: string, feminine: string): string {
  return agentId && FEMALE.has(agentId) ? feminine : masculine;
}

/** What an approval asks to do, as the object of «подготовил …». */
export const ACTION_NOUN: Record<string, string> = {
  send_email: "письмо",
  send_message: "сообщение",
  buy_sample: "заказ образца",
  payment: "платёж",
  shopify_change: "изменение в магазине",
  publish: "публикацию",
  launch_ads: "запуск рекламы",
  change_ad_budget: "изменение бюджета рекламы",
  financial: "финансовое действие",
};

export function plural(n: number, one: string, few: string, many: string): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
}
