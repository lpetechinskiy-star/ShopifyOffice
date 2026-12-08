import type { Metadata } from "next";
import { ModulePlanned } from "@/components/common/module-planned";

export const metadata: Metadata = { title: "Tasks & Reports" };

export default function Page() {
  return (
    <ModulePlanned
      eyebrow="Tasks & Reports"
      title="Задачи и отчёты"
      description="Очередь, история, фильтры, поиск, приоритеты, отмена и повторный запуск задач. Отчёты Orchestrator."
      stage={2}
      features={["Очередь задач с приоритетами", "История с фильтрами и поиском", "Отмена и повторный запуск", "Логи выполнения каждой задачи", "Восстановление после перезапуска", "Итоговые отчёты Orchestrator"]}
    />
  );
}
