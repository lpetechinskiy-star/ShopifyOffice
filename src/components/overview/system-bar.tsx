"use client";

import Link from "next/link";
import { Bot, Database, Globe, Server } from "lucide-react";
import { useSystemStatus } from "@/components/layout/system-status-provider";
import { StatusDot, healthTone } from "@/components/common/status-dot";
import { cn } from "@/lib/utils";

const ITEMS = [
  { id: "ollama", label: "Ollama", icon: Bot },
  { id: "database", label: "SQLite", icon: Database },
  { id: "worker", label: "Worker", icon: Server },
  { id: "browser", label: "Playwright", icon: Globe },
] as const;

/** Live component health (polled every 10 s): a strip, or a panel on the Overview. */
export function SystemBar({
  variant = "strip",
}: {
  variant?: "strip" | "panel";
}) {
  const { status, error } = useSystemStatus();
  const checked = error
    ? "сервер недоступен"
    : status
      ? `проверено ${new Date(status.checkedAt).toLocaleTimeString("ru")}`
      : "";

  if (variant === "panel") {
    return (
      <div
        data-testid="system-bar"
        className="rounded-[18px] border border-white/[0.06] p-5"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em]">
            Система
          </h2>
          <span className="font-mono text-[10.5px] text-muted-foreground/60 tabular-nums">
            {checked}
          </span>
        </div>
        <ul className="space-y-2.5">
          {ITEMS.map(({ id, label, icon: Icon }) => {
            const c = status?.components.find((x) => x.id === id);
            return (
              <li key={id}>
                <Link
                  href="/settings#system"
                  className="flex min-w-0 items-center gap-2.5 text-[13px] hover:text-foreground"
                  title={c?.hint ?? undefined}
                  data-testid={`system-${id}`}
                >
                  <Icon
                    className="size-3.5 shrink-0 text-muted-foreground/70"
                    strokeWidth={1.6}
                  />
                  <span className="w-[76px] shrink-0 text-muted-foreground">
                    {label}
                  </span>
                  <StatusDot
                    tone={c ? healthTone(c.state) : "neutral"}
                    className="size-1.5"
                  />
                  <span className="truncate">
                    {c?.summary ?? (error ? "нет данных" : "проверка…")}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <div
      data-testid="system-bar"
      className={cn(
        "mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[14px] border border-white/[0.06] px-4 py-2.5 text-[12px]",
      )}
    >
      {ITEMS.map(({ id, label, icon: Icon }) => {
        const c = status?.components.find((x) => x.id === id);
        return (
          <Link
            key={id}
            href="/settings#system"
            className="flex min-w-0 items-center gap-2 hover:text-foreground"
            title={c?.hint ?? undefined}
            data-testid={`system-${id}`}
          >
            <Icon
              className="size-3.5 shrink-0 text-muted-foreground"
              strokeWidth={1.6}
            />
            <span className="text-muted-foreground">{label}</span>
            <StatusDot
              tone={c ? healthTone(c.state) : "neutral"}
              className="size-1.5"
            />
            <span className="truncate">
              {c?.summary ?? (error ? "нет данных" : "проверка…")}
            </span>
          </Link>
        );
      })}
      <span className="ml-auto font-mono text-[11px] text-muted-foreground/70 tabular-nums">
        {checked}
      </span>
    </div>
  );
}
