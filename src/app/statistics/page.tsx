import type { Metadata } from "next";
import { DownloadLink } from "@/components/common/download-link";
import Link from "next/link";
import { Suspense } from "react";
import { BarChart3, Download } from "lucide-react";
import { getStatistics, STAT_DAYS } from "@/lib/data/statistics";
import { count, formatDuration, formatPercent, formatRelative } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/common/section";
import { EmptyState } from "@/components/common/empty-state";
import { DailyChart } from "@/components/statistics/daily-chart";
import { CountBars } from "@/components/statistics/count-bars";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Статистика" };

const METHOD_LABEL: Record<string, string> = { search: "Поиск", manual_url: "Ваша ссылка", browser: "Playwright", csv_import: "CSV", manual: "Вручную", llm: "LLM", keywords: "Ключевые слова" };

function Tile({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3 shadow-soft">
      <div className="text-[12px] text-muted-foreground">{label}</div>
      <div className="mt-1 text-[22px] font-semibold tabular-nums leading-none">{value}</div>
      {note && <div className="mt-1.5 text-[11.5px] text-muted-foreground">{note}</div>}
    </div>
  );
}

async function StatisticsContent() {
  const s = await getStatistics();
  if (!s.hasData) {
    return (
      <EmptyState
        icon={BarChart3}
        title="Пока недостаточно данных"
        description="Статистика считается только по реальным задачам и результатам в SQLite. Запустите миссию на главной странице — первые цифры появятся после её выполнения."
      />
    );
  }
  const t = s.totals;
  const pendingApprovals = s.approvals.pending ?? 0;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6" data-testid="stat-tiles">
        <Tile label="Задач всего" value={t.tasks} note={`миссий: ${t.workflows}`} />
        <Tile label="Выполнено" value={t.completed} note={`ошибок: ${t.failed}`} />
        <Tile label="Успешность" value={formatPercent(t.successRate)} note="выполнено / (выполнено + ошибки)" />
        <Tile label="Среднее время" value={formatDuration(t.avgDurationMs)} note="по выполненным задачам" />
        <Tile label="Товаров" value={t.products} note={`поставщиков: ${t.suppliers}`} />
        <Tile label="Отчётов" value={t.reports} note={`рекл. концепций: ${t.concepts}`} />
      </div>

      <Section title={`Завершённые задачи за ${count(STAT_DAYS, "день", "дня", "дней")}`} description="По дате завершения. Родительские задачи миссий не учитываются — только шаги агентов.">
        <DailyChart data={s.days} />
      </Section>

      <Section title="Агенты" description="Успешность = выполненные / (выполненные + ошибки). Отменённые не считаются ошибками.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-[13px]" data-testid="agent-stats">
            <thead className="text-left text-[12px] text-muted-foreground">
              <tr>
                {["Агент", "Задач", "Выполнено", "Ошибки", "Отменено", "Сейчас", "Успешность", "Среднее время", "Активность"].map((h, i) => (
                  <th key={h} className={`py-1.5 pr-3 font-medium ${i > 0 && i < 8 ? "text-right" : ""}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {s.agents.map((a) => (
                <tr key={a.id}>
                  <td className="py-2 pr-3">
                    <Link href={`/agents/${a.id}`} className="flex items-center gap-2 hover:underline">
                      <span className="size-2.5 rounded-full" style={{ background: a.accent }} aria-hidden />
                      <span className="font-medium">{a.name}</span>
                      <span className="text-[12px] text-muted-foreground">{a.role}</span>
                    </Link>
                  </td>
                  <td className="pr-3 text-right font-mono tabular-nums">{a.total}</td>
                  <td className="pr-3 text-right font-mono tabular-nums">{a.completed}</td>
                  <td className="pr-3 text-right font-mono tabular-nums">{a.failed}</td>
                  <td className="pr-3 text-right font-mono tabular-nums">{a.cancelled}</td>
                  <td className="pr-3 text-right font-mono tabular-nums">{a.active}</td>
                  <td className="pr-3 text-right">
                    {a.successRate === null ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        <span className="h-1.5 w-14 rounded-full bg-muted/60"><span className="block h-full rounded-full bg-brand" style={{ width: `${a.successRate * 100}%` }} /></span>
                        <span className="font-mono tabular-nums">{formatPercent(a.successRate)}</span>
                      </span>
                    )}
                  </td>
                  <td className="pr-3 text-right font-mono tabular-nums">{formatDuration(a.avgDurationMs)}</td>
                  <td className="text-[12px] text-muted-foreground">{a.lastActivity ? formatRelative(a.lastActivity) : "не запускался"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Section title="Товары по статусам">
          <CountBars items={s.products} empty="Товаров пока нет" testId="products-by-status" />
        </Section>
        <Section title="Источники" description="Недоступные источники учитываются отдельно — они не обходятся.">
          <CountBars items={s.sources} empty="Источников пока нет" />
          {s.sourceMethods.length > 0 && (
            <p className="mt-3 text-[12px] text-muted-foreground">Способ получения: {s.sourceMethods.map((m) => `${METHOD_LABEL[m.key] ?? m.key} ${m.value}`).join(" · ")}</p>
          )}
        </Section>
        <Section title="Подтверждения" description="Ваши решения по действиям агентов">
          <CountBars
            items={[
              { key: "pending", label: "Ждут решения", value: pendingApprovals },
              { key: "approved", label: "Одобрено", value: (s.approvals.approved ?? 0) + (s.approvals.executed ?? 0) },
              { key: "rejected", label: "Отклонено", value: s.approvals.rejected ?? 0 },
              { key: "invalid", label: "Недействительно", value: (s.approvals.invalidated ?? 0) + (s.approvals.failed ?? 0) },
            ]}
            empty="Запросов на подтверждение не было"
          />
          {pendingApprovals > 0 && <Link href="/approvals" className="mt-3 inline-block text-[12.5px] underline underline-offset-2">Открыть «Ждут решения»</Link>}
        </Section>
      </div>
    </div>
  );
}

export default function StatisticsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Статистика"
        title="Статистика"
        description="Все показатели считаются из SQLite при открытии страницы. Нет данных — нет цифр."
        actions={
          <span className="flex gap-2">
            <Button asChild variant="outline" size="sm"><DownloadLink href="/api/export/tasks?format=csv"><Download /> Задачи CSV</DownloadLink></Button>
            <Button asChild variant="outline" size="sm"><DownloadLink href="/api/export/products?format=json"><Download /> Товары JSON</DownloadLink></Button>
          </span>
        }
      />
      <Suspense fallback={<Skeleton className="h-[480px] rounded-xl" />}>
        <StatisticsContent />
      </Suspense>
    </>
  );
}
