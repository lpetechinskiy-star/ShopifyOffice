import { Check } from "lucide-react";
import { CURRENT_STAGE } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const STAGES = [
  { n: 1, title: "Foundation", text: "Next.js, SQLite/Prisma, sidebar, AI Office, страницы агентов" },
  { n: 2, title: "Core Backend", text: "Очередь задач, локальный worker, логи, восстановление после перезапуска" },
  { n: 3, title: "AI Integration", text: "Ollama, AI Provider, промпты агентов, Orchestrator, JSON-схемы" },
  { n: 4, title: "Browser Automation", text: "Playwright headless, изолированные контексты, лимиты" },
  { n: 5, title: "Business Modules", text: "Товары, рынок, поставщики, реклама, прибыль, магазин" },
  { n: 6, title: "Approvals & Analytics", text: "Approval Center, статистика, отчёты, экспорт" },
  { n: 7, title: "Testing & Stability", text: "Сценарии, отказоустойчивость, инструкции" },
] as const;

export function Roadmap() {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>План разработки</CardTitle>
          <CardDescription>Текущий этап: {CURRENT_STAGE} из {STAGES.length}</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <ol className="space-y-2.5">
          {STAGES.map((s) => {
            const done = s.n <= CURRENT_STAGE;
            return (
              <li key={s.n} className="flex gap-3">
                <span
                  className={cn(
                    "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold",
                    done ? "border-transparent bg-brand text-white" : "bg-card text-muted-foreground",
                  )}
                >
                  {done ? <Check className="size-3" strokeWidth={3} /> : s.n}
                </span>
                <div className="min-w-0">
                  <div className={cn("text-[13px] font-medium", !done && "text-foreground/70")}>{s.title}</div>
                  <div className="text-[12px] text-muted-foreground">{s.text}</div>
                </div>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}

export function GettingStarted() {
  const steps = [
    { title: "Установите Ollama", text: "Бесплатно, с ollama.com (macOS). После установки приложение работает в фоне.", cmd: null },
    { title: "Загрузите модель", text: "Подходит для MacBook с 16 ГБ RAM. На 8 ГБ — qwen2.5:3b.", cmd: "ollama pull qwen2.5:7b" },
    { title: "Проверьте статус", text: "Индикатор Ollama внизу боковой панели станет зелёным.", cmd: null },
  ];
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Подготовка локальной модели</CardTitle>
          <CardDescription>Нужна для агентов начиная с Этапа 3. Модель не устанавливается автоматически.</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <ol className="space-y-3">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground">
                {i + 1}
              </span>
              <div className="min-w-0">
                <div className="text-[13px] font-medium">{s.title}</div>
                <div className="text-[12px] text-muted-foreground">{s.text}</div>
                {s.cmd && (
                  <code className="mt-1.5 inline-block rounded-md bg-primary px-2 py-1 font-mono text-[11.5px] text-primary-foreground">
                    {s.cmd}
                  </code>
                )}
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
