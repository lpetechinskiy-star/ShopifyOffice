import type { Metadata } from "next";
import { ModulePlanned } from "@/components/common/module-planned";

export const metadata: Metadata = { title: "Statistics" };

export default function Page() {
  return (
    <ModulePlanned
      eyebrow="Statistics"
      title="Статистика"
      description="Реальные показатели работы системы и агентов. Пока данных нет — будет показано «Пока недостаточно данных»."
      stage={6}
      features={["Выполненные, активные и ошибочные задачи", "Среднее время выполнения", "Найденные товары и изученные поставщики", "Активность каждого агента", "Графики по дням (Recharts)", "Успешность выполнения задач"]}
    />
  );
}
