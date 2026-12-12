"use client";

import Link from "next/link";
import { useEffect, useState, type MouseEvent } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, CircleCheck, PackageSearch } from "lucide-react";
import { getAgentDefinition } from "@/lib/agents/registry";
import type { AgentOverview, AgentStats, TaskSummary } from "@/lib/data/types";
import { formatPercent, formatRelative } from "@/lib/format";
import { duration, ease } from "@/lib/motion";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { ActivityBadge } from "@/components/common/status-badge";
import { AgentPortrait } from "@/components/office3d/agent-portrait";
import { ProductThumb } from "@/components/products/product-image";
import { cn } from "@/lib/utils";

type Result = TaskSummary & { resultPreview: string | null };
type Loaded =
  | { state: "loading" }
  | { state: "error" }
  | { state: "ok"; results: Result[]; stats: AgentStats; products?: FoundProduct[] };
type FoundProduct = { id: string; name: string; thumb: string | null };

/** Latest results of one agent, read from SQLite through the API. */
function useAgentResults(id: string | null, enabled: boolean) {
  const [data, setData] = useState<{ id: string; value: Loaded } | null>(null);
  useEffect(() => {
    if (!id || !enabled) return;
    const ctrl = new AbortController();
    fetch(`/api/agents/${id}`, { signal: ctrl.signal, cache: "no-store" })
      .then((r) =>
        r.ok ? r.json() : Promise.reject(new Error(String(r.status))),
      )
      .then((v: { results: Result[]; stats: AgentStats; products?: FoundProduct[] }) =>
        setData({ id, value: { state: "ok", ...v } }),
      )
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setData({ id, value: { state: "error" } });
      });
    return () => ctrl.abort();
  }, [id, enabled]);
  if (!id) return null;
  return data?.id === id ? data.value : ({ state: "loading" } as const);
}

function CurrentWork({
  agent,
  fallback,
}: {
  agent: AgentOverview;
  fallback: string;
}) {
  const t = agent.activeTask;
  if (!t)
    return (
      <p className="text-[13px] leading-relaxed text-muted-foreground">
        {fallback}
      </p>
    );
  return (
    <div className="rounded-[12px] border border-white/[0.06] bg-white/[0.03] p-3">
      <div className="text-[13.5px] leading-snug font-medium">{t.title}</div>
      {t.currentStep && (
        <div className="mt-1 text-[12px] text-muted-foreground">
          {t.currentStep}
        </div>
      )}
      <div
        className="mt-3 flex items-center gap-2.5"
        data-testid="agent-sheet-progress"
      >
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
          <motion.div
            className="h-full origin-left rounded-full bg-status-working"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: t.progress / 100 }}
            transition={{ duration: duration.slow, ease: ease.out }}
          />
        </div>
        <span className="font-mono text-[12px] text-muted-foreground tabular-nums">
          {t.progress}%
        </span>
      </div>
      {t.startedAt && (
        <div
          className="mt-2 text-[11.5px] text-muted-foreground"
          suppressHydrationWarning
        >
          Начал {formatRelative(t.startedAt)}
        </div>
      )}
    </div>
  );
}

function Results({ loaded, demo }: { loaded: Loaded | null; demo: boolean }) {
  if (demo)
    return (
      <p className="text-[12.5px] text-muted-foreground">
        В демо-режиме настоящих результатов нет. Выключите его, чтобы увидеть
        работу из базы.
      </p>
    );
  if (!loaded || loaded.state === "loading")
    return (
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-14 rounded-[10px]" />
        ))}
      </div>
    );
  if (loaded.state === "error")
    return (
      <p className="text-[12.5px] text-destructive">
        Не получилось загрузить результаты. Попробуйте открыть профиль.
      </p>
    );
  if (!loaded.results.length)
    return (
      <p className="text-[12.5px] text-muted-foreground">
        Готовых результатов пока нет — появятся после первой задачи.
      </p>
    );
  return (
    <ul className="space-y-2">
      {loaded.results.map((r) => (
        <li key={r.id}>
          <Link
            href={`/tasks/${r.id}`}
            className="block rounded-[10px] border border-white/[0.05] bg-white/[0.02] px-3 py-2.5 transition-colors hover:bg-white/[0.05]"
          >
            <div className="flex items-start gap-2">
              <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-status-working" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12.5px] font-medium">
                  {r.title}
                </div>
                {r.resultPreview && (
                  <div className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-muted-foreground">
                    {r.resultPreview}
                  </div>
                )}
              </div>
              {r.completedAt && (
                <span
                  className="shrink-0 text-[11px] text-muted-foreground"
                  suppressHydrationWarning
                >
                  {formatRelative(r.completedAt)}
                </span>
              )}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Side panel opened by a click on an agent in the office. */
export function AgentSheet({
  agent,
  demo,
  statusText,
  onClose,
  onOpenProfile,
}: {
  agent: AgentOverview | null;
  demo: boolean;
  statusText: (agent: AgentOverview) => string;
  onClose: () => void;
  onOpenProfile: (e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const loaded = useAgentResults(agent?.id ?? null, !demo);
  const def = agent ? getAgentDefinition(agent.id) : undefined;
  const stats = loaded?.state === "ok" ? loaded.stats : null;

  return (
    // not modal: the office stays usable beside it (the zoomed camera, the
    // «Все сотрудники» button, the other agents); the stage closes it on a
    // click into empty space, Esc and the close button close it too
    <Sheet open={!!agent} onOpenChange={(o) => !o && onClose()} modal={false}>
      <SheetContent
        side="right"
        overlay={false}
        onInteractOutside={(e) => e.preventDefault()}
        className="w-[min(380px,92vw)] gap-0 overflow-y-auto bg-[#141311] p-0"
        data-testid="agent-sheet"
        aria-describedby={undefined}
      >
        {agent && def && (
          <>
            <div className="border-b border-white/[0.06] p-5 pr-10">
              <div className="flex items-center gap-3">
                <AgentPortrait id={agent.id} className="size-12" />
                <div className="min-w-0 flex-1">
                  <SheetTitle className="not-sr-only font-display text-[18px] leading-tight font-semibold tracking-[-0.01em]">
                    {def.name}
                  </SheetTitle>
                  <div className="truncate text-[12.5px] text-muted-foreground">
                    {def.role}
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <ActivityBadge activity={agent.activity} />
                {agent.queuedCount > 0 && (
                  <span className="text-[12px] text-muted-foreground">
                    в очереди: {agent.queuedCount}
                  </span>
                )}
                {agent.pendingApprovals > 0 && (
                  <span className="text-[12px] text-status-approval">
                    ждут решения: {agent.pendingApprovals}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-6 p-5">
              <section>
                <h3 className="mb-2 text-[11px] tracking-[0.12em] text-muted-foreground/75 uppercase">
                  Сейчас
                </h3>
                <CurrentWork agent={agent} fallback={statusText(agent)} />
              </section>

              <section>
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <h3 className="text-[11px] tracking-[0.12em] text-muted-foreground/75 uppercase">
                    Последние результаты
                  </h3>
                  {stats && stats.total > 0 && (
                    <span className="text-[11.5px] text-muted-foreground">
                      готово {stats.completed} · успешно{" "}
                      {formatPercent(stats.successRate)}
                    </span>
                  )}
                </div>
                <Results loaded={loaded} demo={demo} />
              </section>

              {loaded?.state === "ok" && !!loaded.products?.length && (
                <section data-testid="agent-sheet-products">
                  <h3 className="mb-2 text-[11px] tracking-[0.12em] text-muted-foreground/75 uppercase">
                    Последние находки
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {loaded.products.map((p) => (
                      <Link
                        key={p.id}
                        href={`/products/${p.id}`}
                        title={p.name}
                        aria-label={p.name}
                        className="rounded-lg transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-brand"
                      >
                        <ProductThumb
                          src={p.thumb}
                          alt={p.name}
                          fallback={<PackageSearch className="size-4 text-muted-foreground" strokeWidth={1.5} />}
                        />
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </div>

            <div className="mt-auto border-t border-white/[0.06] p-5">
              <Link
                href={`/agents/${agent.id}`}
                onClick={onOpenProfile}
                className={cn(buttonVariants({ size: "sm" }), "w-full")}
                data-testid="agent-sheet-profile"
              >
                Открыть профиль <ArrowUpRight className="size-3.5" />
              </Link>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
