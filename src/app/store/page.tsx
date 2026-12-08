import type { Metadata } from "next";
import { ModulePlanned } from "@/components/common/module-planned";

export const metadata: Metadata = { title: "Store Management" };

export default function Page() {
  return (
    <ModulePlanned
      eyebrow="Store Management"
      title="Управление магазином"
      description="Проверка страниц и карточек товаров, чек-листы запуска и отчёты. Подключение к Shopify не имитируется: интеграция появится только с реальной авторизацией."
      stage={5}
      agent="Store Manager"
      features={["Чек-лист запуска магазина", "Проверка карточек и текстов", "Рекомендации по конверсии", "Ежедневные и еженедельные отчёты", "Shopify API — только при реальной авторизации", "Любые изменения — через Approval Center"]}
    />
  );
}
