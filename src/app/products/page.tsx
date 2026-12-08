import type { Metadata } from "next";
import { ModulePlanned } from "@/components/common/module-planned";

export const metadata: Metadata = { title: "Product Research" };

export default function Page() {
  return (
    <ModulePlanned
      eyebrow="Product Research"
      title="Исследование товаров"
      description="Карточки найденных товаров с источниками, статусом проверки и подробными отчётами."
      stage={5}
      agent="Product Hunter"
      features={["Карточки товаров с изображением из проверенного источника", "Проблема, аудитория, ориентировочная цена", "Спрос и конкуренция с уровнем достоверности", "Статусы: New, Researching, Promising, Needs Verification, Rejected, Approved", "Фильтры, сортировка, сравнение товаров", "Подробный отчёт с источниками"]}
    />
  );
}
