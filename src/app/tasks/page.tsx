import type { Metadata } from "next";
import { DownloadLink } from "@/components/common/download-link";
import Link from "next/link";
import { Suspense } from "react";
import { Download, Search } from "lucide-react";
import { AGENTS } from "@/lib/agents/registry";
import { TASK_STATUSES, TASK_STATUS_LABEL } from "@/lib/domain/task";
import { TASK_KIND_LABEL, listTasks } from "@/lib/data/tasks";
import { count, formatRelative } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { MissionForm } from "@/components/overview/mission-form";
import { TaskStatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { FilterSelect } from "@/components/common/section";
import { LiveRefresh } from "@/components/common/live-refresh";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { splitError } from "@/lib/error-text";

export const metadata: Metadata = { title: "Задачи и отчёты" };

const VIEWS = [
  { value: "top", label: "Миссии и отдельные задачи" },
  { value: "missions", label: "Только миссии" },
  { value: "all", label: "Все задачи, включая шаги" },
];

async function TaskTable({ searchParams }: { searchParams: PageProps<"/tasks">["searchParams"] }) {
  const sp = await searchParams;
  const pick = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const filters = { status: pick("status"), agent: pick("agent"), q: pick("q")?.trim().slice(0, 100), view: pick("view") ?? "top" };
  const { tasks, counts } = await listTasks(filters);
  const active = (counts.running ?? 0) + (counts.queued ?? 0) + (counts.pending ?? 0) > 0;

  return (
    <>
      <LiveRefresh active={active} intervalMs={4000} />
      <div className="mb-3 flex flex-wrap gap-1.5">
        {TASK_STATUSES.map((s) => (
          <Link
            key={s}
            href={{ query: { ...filters, status: filters.status === s ? undefined : s } }}
            className={cn("rounded-full border px-2.5 py-1 text-[12px]", filters.status === s ? "border-brand/50 bg-brand-soft text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {TASK_STATUS_LABEL[s]} <span className="font-mono tabular-nums">{counts[s] ?? 0}</span>
          </Link>
        ))}
      </div>
      <form className="mb-3 flex flex-wrap items-center gap-2" role="search">
        <div className="relative">
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
          <Input name="q" defaultValue={filters.q} placeholder="Поиск по названию" className="h-8 w-64 pl-8 text-[13px]" />
        </div>
        <FilterSelect name="view" label="Вид" defaultValue={filters.view} options={VIEWS} />
        <FilterSelect name="agent" label="Агент" defaultValue={filters.agent} options={[{ value: "", label: "Все агенты" }, { value: "orchestrator", label: "Координатор" }, ...AGENTS.map((a) => ({ value: a.id, label: `${a.name} · ${a.role}` }))]} />
        <FilterSelect name="status" label="Статус" defaultValue={filters.status} options={[{ value: "", label: "Все статусы" }, ...TASK_STATUSES.map((s) => ({ value: s, label: TASK_STATUS_LABEL[s] }))]} />
        <Button type="submit" size="sm" variant="secondary">
          Применить
        </Button>
        {(filters.q || filters.status || filters.agent || filters.view !== "top") && (
          <Link href="/tasks" className="text-[12px] text-muted-foreground hover:text-foreground">
            Сбросить
          </Link>
        )}
      </form>
      {tasks.length === 0 ? (
        <EmptyState title="Задач не найдено" description="Создайте миссию выше или запустите тестовую задачу на странице агента." />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[760px] text-[13px]" data-testid="tasks-table">
            <thead className="border-b text-left text-[12px] text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Задача</th>
                <th className="px-3 py-2.5 font-medium">Тип</th>
                <th className="px-3 py-2.5 font-medium">Исполнитель</th>
                <th className="px-3 py-2.5 font-medium">Статус</th>
                <th className="px-3 py-2.5 font-medium">Прогресс</th>
                <th className="px-3 py-2.5 font-medium">Создана</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {tasks.map((t) => (
                <tr key={t.id} className="hover:bg-accent/40">
                  <td className="max-w-[360px] px-4 py-2.5">
                    <Link href={`/tasks/${t.id}`} className="block truncate font-medium hover:underline">
                      {t.title}
                    </Link>
                    {t.error && <div className="truncate text-[12px] text-status-error">{splitError(t.error).summary}</div>}
                  </td>
                  <td className="px-3 py-2.5 text-muted-foreground">
                    {TASK_KIND_LABEL[t.kind] ?? t.kind}
                    {t.children > 0 && <span className="ml-1 text-[11.5px]">· {count(t.children, "шаг", "шага", "шагов")}</span>}
                  </td>
                  <td className="px-3 py-2.5">{t.agentName}</td>
                  <td className="px-3 py-2.5">
                    <TaskStatusBadge status={t.status} />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="h-1 w-20 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${t.progress}%` }} />
                      </div>
                      <span className="font-mono text-[11.5px] text-muted-foreground tabular-nums">{t.progress}%</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">{formatRelative(t.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default function TasksPage({ searchParams }: PageProps<"/tasks">) {
  return (
    <>
      <PageHeader
        eyebrow="Задачи и отчёты"
        title="Задачи и отчёты"
        description="Очередь, история и логи. Миссия — это план оркестратора: шаги выполняются по зависимостям, не больше двух одновременно."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <DownloadLink href="/api/export/tasks?format=csv">
                <Download /> CSV
              </DownloadLink>
            </Button>
            <Button asChild variant="outline" size="sm">
              <DownloadLink href="/api/export/tasks?format=json">
                <Download /> JSON
              </DownloadLink>
            </Button>
          </>
        }
      />
      <MissionForm className="mb-5 max-w-3xl" />
      <Suspense fallback={<Skeleton className="h-80 rounded-xl" />}>
        <TaskTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}
