import type { Metadata } from "next";
import { ModulePlanned } from "@/components/common/module-planned";

export const metadata: Metadata = { title: "Suppliers" };

export default function Page() {
  return (
    <ModulePlanned
      eyebrow="Suppliers"
      title="Поставщики"
      description="Сравнение поставщиков по цене, доставке в США, срокам и надёжности. Ручной ввод ссылок и импорт CSV, если автоматический сбор недоступен."
      stage={5}
      agent="Supplier Manager"
      features={["Список и сравнение поставщиков", "Цена, доставка, сроки, MOQ", "Проверенные и непроверенные сведения", "Риски и оценка надёжности", "Ручной ввод URL и импорт CSV", "Черновики писем (отправка — только через Approval Center)"]}
    />
  );
}
