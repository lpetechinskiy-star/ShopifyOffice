import type { Metadata } from "next";
import { ModulePlanned } from "@/components/common/module-planned";

export const metadata: Metadata = { title: "Profit Analytics" };

export default function Page() {
  return (
    <ModulePlanned
      eyebrow="Profit Analytics"
      title="Unit economics"
      description="Калькулятор прибыли на проверяемом TypeScript-коде с unit-тестами. Неизвестные комиссии и налоги помечаются, а не придумываются."
      stage={5}
      agent="Profit Analyst"
      features={["Себестоимость, доставка, комиссии", "Валовая и чистая прибыль, маржинальность", "Break-even CPA и break-even ROAS", "Сценарный анализ цен", "Сравнение поставщиков", "Отметка неизвестных параметров"]}
    />
  );
}
