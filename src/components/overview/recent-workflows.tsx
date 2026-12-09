import Link from "next/link";
import { Workflow } from "lucide-react";
import type { WorkflowSummary } from "@/lib/data/types";
import { formatRelative } from "@/lib/format";
import { TaskStatusBadge } from "@/components/common/status-badge";

export function RecentWorkflows({ workflows }: { workflows: WorkflowSummary[] }) {
  return (
    <div className="rounded-xl border bg-card shadow-soft">
      <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
        <h2 className="text-[14px] font-semibold">Последние миссии</h2>
        <Link href="/tasks" className="text-[12px] text-muted-foreground hover:text-foreground">
          Все задачи →
        </Link>
      </div>
      {workflows.length === 0 ? (
        <div className="flex items-start gap-3 px-4 pb-4 text-[13px] text-muted-foreground">
          <Workflow className="mt-0.5 size-4 shrink-0" />
          Миссий пока нет. Опишите цель слева — оркестратор составит план и раздаст задачи агентам.
        </div>
      ) : (
        <ul className="divide-y">
          {workflows.map((w) => (
            <li key={w.id}>
              <Link href={`/tasks/${w.id}`} className="block px-4 py-2.5 hover:bg-accent/50">
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-[13px] font-medium">{w.title}</span>
                  <TaskStatusBadge status={w.status} />
                </div>
                <div className="mt-1.5 flex items-center gap-3">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${w.progress}%` }} />
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                    {w.doneSteps}/{w.steps} · {formatRelative(w.createdAt)}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
