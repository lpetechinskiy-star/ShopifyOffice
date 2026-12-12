import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, CornerDownRight, RotateCcw, Square } from "lucide-react";
import { getTaskDetail, TASK_KIND_LABEL } from "@/lib/data/tasks";
import { isFinished } from "@/lib/domain/task";
import { count, formatDateTime, formatRelative } from "@/lib/format";
import { cancelTaskAction, retryTaskAction } from "@/app/actions/tasks";
import { ActionButton } from "@/components/common/action-button";
import { LiveRefresh } from "@/components/common/live-refresh";
import { Field, JsonBlock, Section } from "@/components/common/section";
import { FactsList, SourcesList } from "@/components/common/sources-list";
import { TaskStatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { ApprovalStatusBadge } from "@/components/approvals/approval-status";
import { WorkflowReport } from "@/components/tasks/workflow-report";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ErrorText } from "@/components/common/error-text";
import { splitError } from "@/lib/error-text";

export const metadata: Metadata = { title: "Задача" };

const LEVEL_CLASS: Record<string, string> = {
  error: "text-status-error",
  warn: "text-status-approval",
  info: "text-foreground/85",
  debug: "text-muted-foreground",
};

async function TaskContent({ params }: { params: PageProps<"/tasks/[id]">["params"] }) {
  const { id } = await params;
  const d = await getTaskDetail(id);
  if (!d) notFound();
  const t = d.task;
  const workflow = t.kind === "orchestrator.workflow";
  const finished = isFinished(t.status);
  const childTitle = new Map(d.children.map((c) => [c.id, c.title]));
  const finalReport = d.reports.find((r) => r.kind === "workflow");

  return (
    <>
      <LiveRefresh active={!finished} />
      <Link href={d.parent ? `/tasks/${d.parent.id}` : "/tasks"} className="mb-3 inline-flex items-center gap-1 text-[12.5px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> {d.parent ? d.parent.title : "Все задачи"}
      </Link>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-1 text-[12px] text-muted-foreground">
            {TASK_KIND_LABEL[t.kind] ?? t.kind} · {t.agentName}
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-balance">{t.title}</h1>
          {t.description && t.description !== t.title && <p className="mt-1 max-w-3xl text-[13px] text-muted-foreground">{t.description}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2" data-testid="task-actions">
          <TaskStatusBadge status={t.status} />
          {!finished && t.status !== "waiting_approval" && (
            <ActionButton action={cancelTaskAction.bind(null, t.id)} confirm={workflow ? "Отменить всю миссию?" : "Остановить задачу?"} testId="cancel-task">
              <Square /> {t.status === "running" ? "Остановить" : "Отменить"}
            </ActionButton>
          )}
          {(t.status === "failed" || t.status === "cancelled" || (workflow && finished && t.status !== "completed")) && t.kind !== "approval.execute" && (
            <ActionButton action={retryTaskAction.bind(null, t.id)} testId="retry-task">
              <RotateCcw /> Повторить
            </ActionButton>
          )}
          {t.status === "waiting_approval" && (
            <Link href="/approvals" className="text-[12.5px] text-status-approval underline underline-offset-2">
              Открыть «Ждут решения»
            </Link>
          )}
        </div>
      </header>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <Section title="Ход выполнения">
            <div className="flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <div className={cn("h-full rounded-full", t.status === "failed" ? "bg-status-error" : "bg-brand")} style={{ width: `${t.progress}%` }} />
              </div>
              <span className="font-mono text-[12px] text-muted-foreground tabular-nums">{t.progress}%</span>
            </div>
            {t.currentStep && <p className="mt-2 text-[13px]">{t.currentStep}</p>}
            {t.cancelRequested && <p className="mt-2 text-[12.5px] text-status-approval">Запрошена остановка — worker прервёт задачу на ближайшей проверке.</p>}
            {t.error && (
              <div className="mt-3 rounded-lg border border-status-error/30 bg-status-error/8 p-3 text-[13px]" data-testid="task-error">
                <div className="font-medium text-status-error">Ошибка</div>
                <ErrorText text={t.error} />
              </div>
            )}
          </Section>

          {workflow && (
            <Section title="План оркестратора" description="Шаги выполняются по зависимостям. Шаг без выполненной зависимости отменяется; итоговый отчёт собирает всё, что удалось сделать.">
              <ol className="space-y-1.5" data-testid="workflow-steps">
                {d.children.map((c, i) => (
                  <li key={c.id}>
                    <Link href={`/tasks/${c.id}`} className="flex items-center gap-3 rounded-lg border bg-background/40 px-3 py-2 hover:bg-accent/50">
                      <span className="w-5 font-mono text-[12px] text-muted-foreground">{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-medium">{c.title}</div>
                        <div className="truncate text-[11.5px] text-muted-foreground">
                          {c.agentName}
                          {c.dependsOn.length > 0 && (
                            <>
                              {" · после: "}
                              {c.dependsOn.map((dId) => childTitle.get(dId) ?? "—").join(", ")}
                            </>
                          )}
                          {c.currentStep && !isFinished(c.status) ? ` · ${c.currentStep}` : ""}
                          {c.error ? ` · ${splitError(c.error).summary}` : ""}
                        </div>
                      </div>
                      <span className="font-mono text-[11.5px] text-muted-foreground tabular-nums">{c.progress}%</span>
                      <TaskStatusBadge status={c.status} />
                    </Link>
                  </li>
                ))}
              </ol>
            </Section>
          )}

          {finalReport && <WorkflowReport data={finalReport.data} summary={finalReport.summary} />}

          {!workflow && (d.dependsOn.length > 0 || d.dependents.length > 0) && (
            <Section title="Зависимости">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 text-[12px] text-muted-foreground">Ждёт выполнения</div>
                  {d.dependsOn.length ? (
                    <ul className="space-y-1">
                      {d.dependsOn.map((x) => (
                        <li key={x.id} className="flex items-center justify-between gap-2 text-[13px]">
                          <Link href={`/tasks/${x.id}`} className="truncate hover:underline">{x.title}</Link>
                          <TaskStatusBadge status={x.status as never} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[12.5px] text-muted-foreground">Нет</p>
                  )}
                </div>
                <div>
                  <div className="mb-1.5 text-[12px] text-muted-foreground">Следующие шаги</div>
                  {d.dependents.length ? (
                    <ul className="space-y-1">
                      {d.dependents.map((x) => (
                        <li key={x.id} className="flex items-center justify-between gap-2 text-[13px]">
                          <Link href={`/tasks/${x.id}`} className="flex min-w-0 items-center gap-1 truncate hover:underline">
                            <CornerDownRight className="size-3 shrink-0" />
                            {x.title}
                          </Link>
                          <TaskStatusBadge status={x.status as never} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[12.5px] text-muted-foreground">Нет</p>
                  )}
                </div>
              </div>
            </Section>
          )}

          {d.reports.filter((r) => r.kind !== "workflow").map((r) => (
            <Section key={r.id} title={r.title} description={r.summary || undefined}>
              <details>
                <summary className="cursor-pointer text-[12.5px] text-muted-foreground">Данные отчёта (JSON)</summary>
                <div className="mt-2">
                  <JsonBlock value={r.data} />
                </div>
              </details>
            </Section>
          ))}

          {d.products.length > 0 && (
            <Section title="Найденные товары">
              <ul className="divide-y">
                {d.products.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                    <Link href={`/products/${p.id}`} className="truncate font-medium hover:underline">{p.name}</Link>
                    <span className="font-mono text-[12px] text-muted-foreground tabular-nums">score {p.score ?? "—"}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Section title="Факты, оценки и гипотезы">
            <FactsList facts={d.facts} />
          </Section>
          <Section title="Источники" description="Все попытки доступа, включая заблокированные и запрещённые robots.txt.">
            <SourcesList sources={d.sources} />
          </Section>

          <Section title="Журнал выполнения" description={`${count(d.logs.length, "запись", "записи", "записей")}, новые сверху`}>
            {d.logs.length ? (
              <ol className="max-h-[480px] space-y-1 overflow-y-auto font-mono text-[12px]" data-testid="task-logs">
                {d.logs.map((l) => (
                  <li key={l.id} className="grid grid-cols-[64px_minmax(0,1fr)] gap-2">
                    <span className="text-muted-foreground tabular-nums">{new Date(l.at).toLocaleTimeString("ru")}</span>
                    <span className={LEVEL_CLASS[l.level] ?? ""}>
                      {workflow && l.taskId !== t.id && <span className="text-muted-foreground">[{l.taskTitle}] </span>}
                      {l.message}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState compact title="Записей пока нет" />
            )}
          </Section>
        </div>

        <div className="space-y-4">
          <Section title="Сведения">
            <dl className="grid grid-cols-2 gap-3">
              <Field label="Создана">{formatDateTime(t.createdAt)}</Field>
              <Field label="Начата">{t.startedAt ? formatDateTime(t.startedAt) : "—"}</Field>
              <Field label="Завершена">{t.completedAt ? formatDateTime(t.completedAt) : "—"}</Field>
              <Field label="Обновлена">{formatRelative(t.updatedAt)}</Field>
              <Field label="Попытки">
                <span className="font-mono tabular-nums">
                  {t.attempts} / {t.maxAttempts}
                </span>
              </Field>
              <Field label="Повтор">{t.nextRunAt && t.status === "queued" ? formatRelative(t.nextRunAt) : "—"}</Field>
            </dl>
          </Section>
          {d.approvals.length > 0 && (
            <Section title="Подтверждения">
              <ul className="space-y-2">
                {d.approvals.map((a) => (
                  <li key={a.id} className="text-[13px]">
                    <div className="flex items-center justify-between gap-2">
                      <Link href="/approvals" className="truncate hover:underline">{a.title}</Link>
                      <ApprovalStatusBadge status={a.status} />
                    </div>
                    {a.outcome && <p className="mt-0.5 text-[12px] text-muted-foreground">{a.outcome}</p>}
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <Section title="Входные данные">
            <JsonBlock value={t.input} maxHeight={240} />
          </Section>
          <Section title="Результат">
            <JsonBlock value={t.result} maxHeight={360} />
          </Section>
        </div>
      </div>
    </>
  );
}

export default function TaskPage({ params }: PageProps<"/tasks/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-[480px] rounded-xl" />}>
      <TaskContent params={params} />
    </Suspense>
  );
}
