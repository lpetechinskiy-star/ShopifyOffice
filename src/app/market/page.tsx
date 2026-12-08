import type { Metadata } from "next";
import { ModulePlanned } from "@/components/common/module-planned";

export const metadata: Metadata = { title: "Market Intelligence" };

export default function Page() {
  return (
    <ModulePlanned
      eyebrow="Market Intelligence"
      title="Анализ рынка США"
      description="Спрос, конкуренты, цены, жалобы покупателей и насыщенность ниши — с разделением на Verified / Unverified / Estimated / Unknown."
      stage={5}
      agent="Market Analyst"
      features={["Спрос и сезонность", "Основные конкуренты и их цены", "Сильные и слабые стороны конкурентов", "Частые жалобы покупателей", "Рекламные углы конкурентов", "Возможности и риски для нового магазина"]}
    />
  );
}
