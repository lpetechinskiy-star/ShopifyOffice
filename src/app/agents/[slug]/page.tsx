import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { AGENTS, TOOLS, getAgentDefinition, isAgentId, type AgentDefinition } from "@/lib/agents/registry";
import { getAgentDetail } from "@/lib/data/agents";
import { formatDateTime, formatDuration, formatPercent, formatRelative } from "@/lib/format";
import { AgentPortrait } from "@/components/office3d/agent-portrait";
import { ActivityBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { TaskList } from "@/components/agents/task-row";
import { LaunchForm } from "@/components/agents/launch-form";
import { ActionButton } from "@/components/common/action-button";
import { cancelTaskAction } from "@/app/actions/tasks";
import { buildSystemPrompt } from "@/lib/agents/prompts";
import { getProductOptions } from "@/lib/data/modules";
import { AgentSettingsForm } from "@/components/agents/agent-settings-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AmbientBackdrop } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export function generateStaticParams() {
  return AGENTS.map((a) => ({ slug: a.id }));
}

export async function generateMetadata({ params }: PageProps<"/agents/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const def = getAgentDefinition(slug);
  return { title: def ? `${def.name} · ${def.role}` : "Агент не найден" };
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription className="mt-0.5">{description}</CardDescription>}
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/60 px-3 py-2.5">
      <div className="font-mono text-base font-medium tabular-nums">{value}</div>
      <div className="mt-0.5 text-[11.5px] text-muted-foreground">{label}</div>
    </div>
  );
}

function Capabilities({ def }: { def: AgentDefinition }) {
  return (
    <Section title="Возможности">
      <ul className="space-y-1.5 text-[12.5px]">
        {def.capabilities.map((c) => (
          <li key={c} className="flex gap-2">
            <span className="mt-[7px] size-1 shrink-0 rounded-full bg-brand" />
            {c}
          </li>
        ))}
      </ul>
      <div className="mt-4 text-[11.5px] font-medium tracking-wide text-muted-foreground uppercase">Отчёт содержит</div>
      <ul className="mt-1.5 space-y-1 text-[12.5px] text-foreground/80">
        {def.outputs.map((o) => (
          <li key={o}>{o}</li>
        ))}
      </ul>
      <div className="mt-4 text-[11.5px] font-medium tracking-wide text-muted-foreground uppercase">Правила</div>
      <ul className="mt-1.5 space-y-1 text-[12.5px] text-foreground/80">
        {def.guardrails.map((g) => (
          <li key={g}>{g}</li>
        ))}
      </ul>
    </Section>
  );
}

function Tools({ def }: { def: AgentDefinition }) {
  return (
    <Section title="Разрешённые инструменты" description="Агент не может использовать инструменты вне этого списка.">
      <ul className="space-y-2">
        {def.allowedTools.map((t) => {
          const tool = TOOLS[t];
          return (
            <li key={t} className="flex items-center justify-between gap-3 text-[12.5px]">
              <span className="min-w-0">
                <span className="block truncate">{tool.label}</span>
                <span className="font-mono text-[11px] text-muted-foreground">{t}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

async function AgentLiveData({ def }: { def: AgentDefinition }) {
  const [d, products] = await Promise.all([getAgentDetail(def.id), getProductOptions()]);
  const active = d.overview.activeTask;
  const systemPrompt = buildSystemPrompt(def.id, d.settings.notes);
  const isHunter = def.id === "product-hunter";

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <ActivityBadge activity={d.overview.activity} />
        {active && (
          <span className="flex items-center gap-2">
            <Link href={`/tasks/${active.id}`} className="text-[12.5px] underline underline-offset-2">Открыть задачу</Link>
            <ActionButton action={cancelTaskAction.bind(null, active.id)} confirm="Остановить текущую задачу агента?" testId="stop-task">
              Остановить
            </ActionButton>
          </span>
        )}
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Section title="Активная задача">
            {active ? (
              <div data-testid="active-task">
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-sm font-medium">{active.title}</span>
                  <span className="font-mono text-[12px] text-muted-foreground tabular-nums">{active.progress}%</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-status-working" style={{ width: `${active.progress}%` }} />
                </div>
                <p className="mt-2 text-[12px] text-muted-foreground">
                  {active.currentStep ?? "Шаг не указан"}
                  {active.startedAt && ` · начата ${formatRelative(active.startedAt)}`}
                </p>
              </div>
            ) : (
              <EmptyState compact title="Нет активной задачи" description="Агент ничего не выполняет прямо сейчас." />
            )}
          </Section>

          <div className="grid gap-4 xl:grid-cols-2">
            <Section title="Очередь задач" description={d.queue.length ? `${d.queue.length} в очереди` : undefined}>
              {d.queue.length ? <TaskList tasks={d.queue} /> : <EmptyState compact title="Очередь пуста" />}
            </Section>
            <Section title="История работы">
              {d.history.length ? <TaskList tasks={d.history} /> : <EmptyState compact title="Агент ещё не выполнял задач" />}
            </Section>
            <Section title="Последние результаты">
              {d.results.length ? (
                <ul className="space-y-3">
                  {d.results.map((r) => (
                    <li key={r.id}>
                      <div className="text-[13px] font-medium">{r.title}</div>
                      <div className="text-[11.5px] text-muted-foreground">
                        {r.completedAt ? formatDateTime(r.completedAt) : ""}
                      </div>
                      {r.resultPreview && (
                        <pre className="mt-1.5 max-h-28 overflow-hidden rounded-md bg-muted/60 p-2 font-mono text-[11px] whitespace-pre-wrap text-foreground/80">
                          {r.resultPreview}
                        </pre>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact title="Результатов пока нет" />
              )}
            </Section>
            <Section title="Использованные источники">
              {d.sources.length ? (
                <ul className="divide-y">
                  {d.sources.map((s) => (
                    <li key={s.id} className="flex items-center gap-3 py-2">
                      <div className="min-w-0 flex-1">
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="flex items-center gap-1 truncate text-[13px] hover:underline"
                        >
                          <span className="truncate">{s.title ?? s.url}</span>
                          <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
                        </a>
                        <div className="text-[11.5px] text-muted-foreground">
                          {s.method} · {formatDateTime(s.retrievedAt)}
                        </div>
                      </div>
                      <Badge variant="outline">{s.reliability}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact title="Источников пока нет" />
              )}
            </Section>
          </div>

          <Section title="Ошибки">
            {d.errors.length ? (
              <ul className="divide-y">
                {d.errors.map((e) => (
                  <li key={e.id} className="py-2">
                    <div className="text-[13px] text-destructive">{e.message}</div>
                    <div className="text-[11.5px] text-muted-foreground">
                      {e.taskTitle ? `${e.taskTitle} · ` : ""}
                      {formatDateTime(e.at)}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState compact title="Ошибок нет" />
            )}
          </Section>
          <Section title="Системный промпт" description="Именно этот текст получает модель. Ваши инструкции из настроек добавляются в конец.">
            <pre className="max-h-80 overflow-auto rounded-lg bg-background/60 p-3 text-[12px] leading-relaxed whitespace-pre-wrap" data-testid="system-prompt">
              {systemPrompt}
            </pre>
          </Section>
          <div className="grid gap-4 xl:grid-cols-2">
            <Capabilities def={def} />
            <Tools def={def} />
          </div>
        </div>

        <div className="space-y-4">
          <Section title="Статистика">
            <div className="grid grid-cols-2 gap-2" data-testid="agent-stats">
              <Stat label="Всего задач" value={String(d.stats.total)} />
              <Stat label="Выполнено" value={String(d.stats.completed)} />
              <Stat label="Успешность" value={formatPercent(d.stats.successRate)} />
              <Stat label="Среднее время" value={formatDuration(d.stats.avgDurationMs)} />
            </div>
            {d.stats.total === 0 && <p className="mt-3 text-[12px] text-muted-foreground">Пока недостаточно данных.</p>}
          </Section>
          <Section title="Тестовая задача" description={d.settings.enabled ? "Задача попадёт в общую очередь и выполнится worker-ом." : "Агент выключен — включите его в настройках ниже."}>
            {isHunter || products.length ? (
              <LaunchForm
                agentId={def.id}
                productOptions={isHunter ? undefined : products}
                showText={isHunter || def.id === "market-analyst" || def.id === "supplier-manager"}
                showUrls={isHunter || def.id === "market-analyst" || def.id === "supplier-manager"}
                showStoreUrl={def.id === "store-manager"}
                textLabel={isHunter ? "Ниша или запрос" : "или название товара"}
                textPlaceholder={isHunter ? "Например: pet grooming tools" : "Например: posture corrector"}
                submitLabel="Запустить"
                compact
              />
            ) : (
              <p className="text-[12.5px] text-muted-foreground">
                Этому агенту нужен товар из базы. Сначала найдите товары в <Link href="/products" className="underline underline-offset-2">Product Research</Link>.
              </p>
            )}
          </Section>
          <Section title="Настройки агента" description={`Обновлено ${formatRelative(d.settings.updatedAt)}`}>
            <AgentSettingsForm agentId={def.id} defaults={d.settings} />
          </Section>
        </div>
      </div>
    </>
  );
}

function LiveFallback() {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Skeleton className="h-[420px] rounded-xl" />
      <Skeleton className="h-[420px] rounded-xl" />
    </div>
  );
}

/** Reading params streams behind a Suspense boundary so navigation stays instant. */
export default function AgentPage({ params }: PageProps<"/agents/[slug]">) {
  return (
    <Suspense fallback={<AgentPageFallback />}>
      <AgentPageContent params={params} />
    </Suspense>
  );
}

function AgentPageFallback() {
  return (
    <>
      <Skeleton className="mb-4 h-4 w-24" />
      <div className="mb-6 flex items-start gap-4">
        <Skeleton className="size-14 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-6 w-64" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
      </div>
      <LiveFallback />
    </>
  );
}

async function AgentPageContent({ params }: { params: PageProps<"/agents/[slug]">["params"] }) {
  const { slug } = await params;
  if (!isAgentId(slug)) notFound();
  const def = getAgentDefinition(slug)!;

  return (
    <>
      <section className="relative isolate">
        <AmbientBackdrop focus={[0.8, 0.3]} className="-bottom-4" />
        <Link href="/agents" className="mb-4 inline-flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-3.5" />
          Все агенты
        </Link>
        <header className="mb-4 flex items-start gap-4">
          <AgentPortrait id={def.id} className="size-14" />
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight">
              {def.name} <span className="font-normal text-muted-foreground">· {def.role}</span>
            </h1>
            <p className="mt-0.5 text-[13px] text-muted-foreground">{def.tagline}</p>
            <p className="mt-2 max-w-3xl text-[13px] leading-relaxed text-foreground/80">{def.description}</p>
          </div>
        </header>
      </section>
      <Suspense fallback={<LiveFallback />}>
        <AgentLiveData def={def} />
      </Suspense>
    </>
  );
}
