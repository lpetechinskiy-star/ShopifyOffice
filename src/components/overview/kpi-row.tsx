import { Activity, Bot, CircleCheckBig, HeartPulse } from "lucide-react";
import type { OverviewKpis } from "@/lib/data/types";
import { cn } from "@/lib/utils";

/** Four headline numbers. All of them are counted from SQLite / live health checks. */
export function KpiRow({ kpis, demo }: { kpis: OverviewKpis; demo: boolean }) {
  const health = kpis.totalComponents ? kpis.healthyComponents / kpis.totalComponents : 0;
  const items = [
    {
      id: "active-agents",
      label: "Active Agents",
      value: `${kpis.activeAgents}`,
      suffix: `/ ${kpis.enabledAgents}`,
      note: kpis.activeAgents ? "выполняют задачи сейчас" : "сейчас никто не работает",
      icon: Bot,
      accent: kpis.activeAgents > 0,
    },
    {
      id: "tasks-today",
      label: "Tasks Today",
      value: `${kpis.tasksToday}`,
      note: kpis.failedToday ? `с ошибкой: ${kpis.failedToday}` : "создано с полуночи",
      icon: Activity,
      warn: kpis.failedToday > 0,
    },
    {
      id: "completed",
      label: "Completed Tasks",
      value: `${kpis.completedToday}`,
      note: `сегодня · всего ${kpis.completedTotal}`,
      icon: CircleCheckBig,
    },
    {
      id: "health",
      label: "System Health",
      value: `${kpis.healthyComponents}`,
      suffix: `/ ${kpis.totalComponents}`,
      note: health === 1 ? "все компоненты в порядке" : "компоненты требуют внимания",
      icon: HeartPulse,
      accent: health === 1,
      warn: health < 1,
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4" data-testid="kpi-row">
      {items.map((k) => {
        const Icon = k.icon;
        return (
          <div key={k.id} data-testid={`kpi-${k.id}`} className="relative overflow-hidden rounded-xl border bg-card p-4 shadow-soft">
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-muted-foreground">{k.label}</span>
              <Icon className={cn("size-4", k.accent ? "text-brand" : k.warn ? "text-status-approval" : "text-muted-foreground/70")} strokeWidth={1.75} />
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-mono text-[28px] leading-none font-medium tracking-tight tabular-nums">{k.value}</span>
              {k.suffix && <span className="font-mono text-[15px] text-muted-foreground tabular-nums">{k.suffix}</span>}
              {demo && <span className="ml-auto rounded bg-status-approval/15 px-1 text-[10px] font-semibold text-status-approval">DEMO</span>}
            </div>
            <div className={cn("mt-1.5 text-[12px]", k.warn ? "text-status-approval" : "text-muted-foreground")}>{k.note}</div>
          </div>
        );
      })}
    </div>
  );
}
