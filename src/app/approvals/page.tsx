import type { Metadata } from "next";
import { ModulePlanned } from "@/components/common/module-planned";

export const metadata: Metadata = { title: "Approval Center" };

export default function Page() {
  return (
    <ModulePlanned
      eyebrow="Approval Center"
      title="Подтверждение действий"
      description="Любое внешнее действие — письмо, оплата, изменение магазина, запуск рекламы — выполняется только после вашего подтверждения."
      stage={6}
      features={["Описание действия и агент-автор", "Причина и последствия", "Точные данные, которые будут отправлены", "Approve / Reject", "Подтверждение привязано к хешу содержимого", "Изменённый payload делает подтверждение недействительным"]}
    />
  );
}
