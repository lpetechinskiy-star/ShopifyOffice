import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { SystemPanel } from "@/components/settings/system-panel";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { APP_VERSION, CURRENT_STAGE } from "@/lib/navigation";

export const metadata: Metadata = { title: "Settings" };

const PLANNED = [
  {
    title: "AI Settings",
    stage: 3,
    items: ["Выбор установленной модели Ollama", "Проверка доступности модели", "Температура и лимит контекста"],
  },
  {
    title: "Browser Settings",
    stage: 4,
    items: ["Headless Mode", "Максимум параллельных задач (по умолчанию 2)", "Тайм-ауты и лимиты ресурсов", "Очистка временных сессий"],
  },
  {
    title: "Data Settings",
    stage: 6,
    items: ["Экспорт данных", "Резервное копирование SQLite", "Восстановление из копии", "Очистка временных файлов"],
  },
];

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Настройки"
        description="Состояние локальных компонентов системы и параметры работы. Разделы следующих этапов помечены честно."
      />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>System</CardTitle>
              <CardDescription className="mt-0.5">SQLite, Ollama, фоновый worker и браузерная автоматизация.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <SystemPanel />
          </CardContent>
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>О приложении</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[12.5px]">
                <dt className="text-muted-foreground">Версия</dt>
                <dd className="font-mono">{APP_VERSION}</dd>
                <dt className="text-muted-foreground">Этап</dt>
                <dd>{CURRENT_STAGE} · Foundation</dd>
                <dt className="text-muted-foreground">Режим</dt>
                <dd>Локальный, без облачных сервисов</dd>
              </dl>
            </CardContent>
          </Card>
          {PLANNED.map((p) => (
            <Card key={p.title}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {p.title}
                  <Badge variant="outline">Этап {p.stage}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1 text-[12.5px] text-muted-foreground">
                  {p.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
