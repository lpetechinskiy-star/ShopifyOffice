"use client";

import { RefreshCw } from "lucide-react";
import { useSystemStatus } from "@/components/layout/system-status-provider";
import { StatusDot, healthTone } from "@/components/common/status-dot";
import { ErrorPanel } from "@/components/common/error-panel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelative } from "@/lib/format";
import type { HealthState } from "@/lib/domain/health";

const STATE_LABEL: Record<HealthState, string> = {
  ok: "Работает",
  warning: "Внимание",
  offline: "Не отвечает",
  error: "Ошибка",
  not_configured: "Не настроено",
};

const DETAIL_LABEL: Record<string, string> = {
  file: "файл",
  sizeKb: "размер, КБ",
  error: "ошибка",
  url: "адрес",
  version: "версия",
  models: "модели",
  pid: "процесс",
  lastBeatAt: "последний сигнал",
  running: "задач в работе",
  maxConcurrent: "слотов",
  browserLaunched: "браузер открыт",
  browserPages: "страниц",
  path: "путь",
};

function DetailValue({ value }: { value: unknown }) {
  if (Array.isArray(value)) return <>{value.length ? value.join(", ") : "—"}</>;
  if (typeof value === "boolean") return <>{value ? "да" : "нет"}</>;
  return <>{String(value)}</>;
}

export function SystemPanel() {
  const { status, error, loading, reload } = useSystemStatus();

  return (
    <div className="space-y-3" id="system">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[12px] text-muted-foreground">
          {status ? `Проверено ${formatRelative(status.checkedAt)} · обновляется каждые 10 с` : "Проверка…"}
        </p>
        <Button variant="outline" size="sm" onClick={() => void reload()}>
          <RefreshCw className="size-3.5" />
          Проверить
        </Button>
      </div>
      {error && <ErrorPanel title="Сервер не отвечает" message={error} onRetry={() => void reload()} />}
      {loading && !status && <Skeleton className="h-48 rounded-xl" />}
      {status && (
        <ul className="@container divide-y rounded-xl border bg-card" data-testid="system-components">
          {status.components.map((c) => (
            <li key={c.id} className="flex flex-col gap-1.5 px-4 py-3 @lg:flex-row @lg:items-start @lg:gap-4">
              <div className="flex shrink-0 items-center gap-2 @lg:w-40">
                <StatusDot tone={healthTone(c.state)} />
                <span className="text-[13px] font-medium">{c.label}</span>
              </div>
              <div className="min-w-0 flex-1 text-[12.5px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span>{c.summary}</span>
                  <Badge variant={c.state === "ok" ? "brand" : c.state === "not_configured" ? "outline" : c.state === "warning" ? "warning" : "danger"}>
                    {STATE_LABEL[c.state]}
                  </Badge>
                </div>
                {c.hint && <p className="mt-1 text-[12px] text-muted-foreground">{c.hint}</p>}
                {c.details && (
                  <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 font-mono text-[11px] text-muted-foreground">
                    {Object.entries(c.details).map(([k, v]) => (
                      <div key={k} className="contents">
                        <dt>{DETAIL_LABEL[k] ?? k}</dt>
                        <dd className="break-all text-foreground/70">
                          <DetailValue value={v} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
