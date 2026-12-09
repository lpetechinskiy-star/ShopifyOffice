import type { ActionType } from "@/lib/domain/approval";

/**
 * Executors for approved actions. No external integration (email, Shopify,
 * ad platforms, payments) is configured in this version, so nothing is sent
 * automatically: the outcome says exactly what the user has to do by hand.
 * New integrations plug in here and only ever run after approval.
 */
export interface ExecutionOutcome {
  /** approved = decision recorded, user performs the action manually */
  status: "executed" | "approved" | "failed";
  message: string;
}

export interface IntegrationStatus {
  id: "email" | "shopify" | "ads" | "payments";
  label: string;
  configured: boolean;
  note: string;
}

export function integrationStatuses(): IntegrationStatus[] {
  return [
    { id: "email", label: "Отправка email", configured: false, note: "Не настроена: одобренные письма отправляются вручную из вашей почты." },
    { id: "shopify", label: "Shopify Admin API", configured: false, note: "Не подключён: изменения магазина применяются вручную в админке Shopify." },
    { id: "ads", label: "Рекламные кабинеты", configured: false, note: "Не подключены: реклама никогда не запускается автоматически." },
    { id: "payments", label: "Платежи", configured: false, note: "Не поддерживаются: приложение не совершает покупок и оплат." },
  ];
}

export async function executeApprovedAction(actionType: ActionType): Promise<ExecutionOutcome> {
  switch (actionType) {
    case "send_email":
    case "send_message":
      return {
        status: "approved",
        message: "Одобрено. Почтовая интеграция не настроена — скопируйте письмо и отправьте его вручную.",
      };
    case "shopify_change":
    case "publish":
      return { status: "approved", message: "Одобрено. Shopify не подключён — примените изменения вручную в админке магазина." };
    case "launch_ads":
    case "change_ad_budget":
      return { status: "approved", message: "Одобрено. Рекламные кабинеты не подключены — приложение не запускает рекламу." };
    case "buy_sample":
    case "payment":
    case "financial":
      return { status: "approved", message: "Одобрено. Приложение не совершает платежей — выполните операцию самостоятельно." };
  }
}
