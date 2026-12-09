"use client";

import Link from "next/link";
import { Bot, Database, Globe, Server } from "lucide-react";
import { useSystemStatus } from "@/components/layout/system-status-provider";
import { StatusDot, healthTone } from "@/components/common/status-dot";

const ITEMS = [
  { id: "ollama", label: "Ollama", icon: Bot },
  { id: "database", label: "SQLite", icon: Database },
  { id: "worker", label: "Worker", icon: Server },
  { id: "browser", label: "Playwright", icon: Globe },
] as const;

/** Bottom status strip with live component health (polled every 10 s). */
export function SystemBar() {
  const { status, error } = useSystemStatus();
  return (
    <div data-testid="system-bar" className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border bg-card/70 px-4 py-2.5 text-[12px]">
      {ITEMS.map(({ id, label, icon: Icon }) => {
        const c = status?.components.find((x) => x.id === id);
        return (
          <Link key={id} href="/settings#system" className="flex min-w-0 items-center gap-2 hover:text-foreground" title={c?.hint ?? undefined} data-testid={`system-${id}`}>
            <Icon className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
            <span className="text-muted-foreground">{label}</span>
            <StatusDot tone={c ? healthTone(c.state) : "neutral"} className="size-1.5" />
            <span className="truncate">{c?.summary ?? (error ? "нет данных" : "проверка…")}</span>
          </Link>
        );
      })}
      <span className="ml-auto font-mono text-[11px] text-muted-foreground/70 tabular-nums">
        {error ? "сервер недоступен" : status ? `проверено ${new Date(status.checkedAt).toLocaleTimeString("ru")}` : ""}
      </span>
    </div>
  );
}
