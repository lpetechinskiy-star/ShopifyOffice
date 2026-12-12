"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { LayoutGroup, motion } from "framer-motion";
import { spring } from "@/lib/motion";
import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  APP_VERSION,
  NAV_GROUP_LABEL,
  NAV_ITEMS,
  isActivePath,
  type NavGroup,
} from "@/lib/navigation";
import { LogoMark } from "@/components/layout/logo";
import { StatusDot, healthTone } from "@/components/common/status-dot";
import { useSystemStatus } from "@/components/layout/system-status-provider";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const OVERALL_LABEL = {
  operational: "Все системы работают",
  degraded: "Требует внимания",
  down: "База данных недоступна",
} as const;
const COMPONENT_LABEL = {
  llm: "Модель",
  ollama: "Ollama",
  database: "SQLite",
  worker: "Worker",
  browser: "Playwright",
} as const;
const GROUPS: NavGroup[] = ["workspace", "commerce", "operations"];

function Brand({ compact }: { compact: boolean }) {
  return (
    <Link
      href="/"
      className={cn(
        "flex items-center gap-2.5 rounded-lg px-1.5 py-1",
        compact && "justify-center px-0",
      )}
    >
      <LogoMark size={38} />
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="truncate font-['Space_Grotesk'] text-[16px] font-bold tracking-[-0.06em] text-[#efebe4]">
            88
          </div>
          <div className="truncate text-[11.5px] tracking-[0.02em] text-muted-foreground">
            Командный центр
          </div>
        </div>
      )}
    </Link>
  );
}

/** Reads the URL, so it streams in behind Suspense (the fallback is the same list without a highlight). */
function NavList(props: { compact: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return <NavItems {...props} pathname={pathname} />;
}

function NavItems({
  compact,
  onNavigate,
  pathname,
}: {
  compact: boolean;
  onNavigate?: () => void;
  pathname: string | null;
}) {
  // only the two counters: the list re-renders when one of them changes
  const pendingApprovals = useSystemStatus((s) => s.status?.pendingApprovals);
  const runningTasks = useSystemStatus((s) => s.status?.runningTasks);
  const counters: Record<
    string,
    { value: number; tone: "approval" | "working" } | undefined
  > = {
    "/approvals": pendingApprovals
      ? { value: pendingApprovals, tone: "approval" }
      : undefined,
    "/tasks": runningTasks
      ? { value: runningTasks, tone: "working" }
      : undefined,
  };

  return (
    <nav aria-label="Основная навигация" className="flex flex-col gap-5">
      <LayoutGroup id={compact ? "nav-compact" : "nav"}>
        {GROUPS.map((group) => (
          <div key={group}>
            {!compact && (
              <div className="mb-1.5 px-3 text-[10.5px] font-medium tracking-[0.14em] text-muted-foreground/55 uppercase">
                {NAV_GROUP_LABEL[group]}
              </div>
            )}
            <div className="flex flex-col gap-0.5">
              {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                const active =
                  pathname !== null && isActivePath(pathname, item.href);
                const Icon = item.icon;
                const counter = counters[item.href];
                const link = (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex h-[34px] items-center gap-3 rounded-[10px] px-3 text-[13.5px] transition-colors duration-150",
                      compact && "justify-center px-0",
                      active
                        ? "font-medium text-foreground"
                        : "text-muted-foreground hover:bg-white/[0.035] hover:text-foreground",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-active"
                        transition={spring.indicator}
                        className="absolute inset-0 rounded-[10px] bg-[linear-gradient(90deg,oklch(0.79_0.155_128/0.10),oklch(1_0_0/0.035)_55%)] ring-1 ring-white/[0.05]"
                        aria-hidden
                      >
                        <span className="absolute top-[9px] bottom-[9px] left-0 w-[2px] rounded-full bg-brand shadow-[0_0_10px_oklch(0.79_0.155_128/0.6)]" />
                      </motion.span>
                    )}
                    <Icon
                      className={cn(
                        "relative size-[17px] shrink-0 transition-colors",
                        active
                          ? "text-brand"
                          : "text-muted-foreground/70 group-hover:text-foreground/80",
                      )}
                      strokeWidth={1.6}
                    />
                    {!compact && (
                      <span className="relative truncate">{item.label}</span>
                    )}
                    {!compact && item.href === "/office" && (
                      <span className="relative rounded-[5px] border border-brand/30 bg-brand/10 px-1 font-mono text-[9.5px] leading-[15px] font-semibold tracking-wider text-brand">
                        3D
                      </span>
                    )}
                    {!compact && counter && (
                      <span
                        className={cn(
                          "relative ml-auto rounded-full px-1.5 text-[11px] leading-5 font-semibold tabular-nums",
                          counter.tone === "approval"
                            ? "bg-status-approval/15 text-status-approval"
                            : "bg-status-working/15 text-status-working",
                        )}
                      >
                        {counter.value}
                      </span>
                    )}
                    {compact && counter && (
                      <span
                        className={cn(
                          "absolute top-1.5 right-1.5 size-1.5 rounded-full",
                          counter.tone === "approval"
                            ? "bg-status-approval"
                            : "bg-status-working",
                        )}
                      />
                    )}
                  </Link>
                );
                if (!compact) return link;
                return (
                  <Tooltip key={item.href}>
                    <TooltipTrigger asChild>{link}</TooltipTrigger>
                    <TooltipContent side="right">{item.label}</TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </div>
        ))}
      </LayoutGroup>
    </nav>
  );
}

type ComponentId = keyof typeof COMPONENT_LABEL;

/**
 * The three lines that matter day to day, in a word or two each (they must
 * fit the sidebar); the full list with details is in the tooltip.
 */
function useCompactStatus() {
  const components = useSystemStatus((s) => s.status?.components);
  const running = useSystemStatus((s) => s.status?.runningTasks) ?? 0;
  const queued = useSystemStatus((s) => s.status?.queuedTasks) ?? 0;
  const error = useSystemStatus((s) => s.error);
  const model = components?.find((x) => x.id === "llm");
  const line = (
    key: string,
    label: string,
    id: ComponentId,
    value: (state: string) => string,
  ) => {
    const c = components?.find((x) => x.id === id);
    return {
      key,
      label,
      tone: c ? healthTone(c.state) : ("neutral" as const),
      value: c ? value(c.state) : error ? "нет данных" : "…",
      hint: c ? `${COMPONENT_LABEL[id]}: ${c.summary}` : undefined,
    };
  };
  return [
    // «Gemini · работает», «Gemini · лимит 20 с», «неверный ключ»…
    line("model", "Модель", "llm", () => model?.summary ?? "…"),
    line("web", "Поиск в сети", "browser", (st) =>
      st === "ok" ? "готов" : st === "warning" ? "выключен" : "не готов",
    ),
    line("queue", "Очередь", "worker", (st) =>
      queued
        ? `${queued} в очереди`
        : st !== "ok"
          ? "не запущена"
          : running
            ? `${running} в работе`
            : "пусто",
    ),
  ];
}

function FullStatus() {
  const components = useSystemStatus((s) => s.status?.components);
  return (
    <div className="space-y-1 py-0.5">
      {(["llm", "ollama", "database", "worker", "browser"] as const).map(
        (id) => {
          const c = components?.find((x) => x.id === id);
          return (
            <div key={id} className="flex items-center gap-2 text-[12px]">
              <StatusDot
                tone={c ? healthTone(c.state) : "neutral"}
                className="size-1.5"
              />
              <span className="w-[70px] shrink-0 opacity-70">
                {COMPONENT_LABEL[id]}
              </span>
              <span>{c?.summary ?? "…"}</span>
            </div>
          );
        },
      )}
    </div>
  );
}

function SystemFooter({ compact }: { compact: boolean }) {
  const overall = useSystemStatus((s) => s.status?.overall);
  const error = useSystemStatus((s) => s.error);
  const lines = useCompactStatus();
  const cloud = useSystemStatus(
    (s) =>
      s.status?.components.find((c) => c.id === "llm")?.details?.provider ===
      "gemini",
  );
  const overallTone = error ? "error" : healthTone(overall);
  const overallLabel = error
    ? "Сервер недоступен"
    : overall
      ? OVERALL_LABEL[overall]
      : "Проверка системы…";

  if (compact) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Link
            href="/settings#system"
            className="flex h-9 items-center justify-center rounded-lg hover:bg-sidebar-accent/60"
          >
            <StatusDot tone={overallTone} pulse={overallTone === "error"} />
            <span className="sr-only">Статус системы</span>
          </Link>
        </TooltipTrigger>
        <TooltipContent side="right">
          <div className="mb-1 font-medium">{overallLabel}</div>
          <FullStatus />
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Tooltip delayDuration={350}>
      <TooltipTrigger asChild>
        <Link
          href="/settings#system"
          className="block rounded-[14px] border border-white/[0.05] bg-[linear-gradient(180deg,oklch(1_0_0/0.03),oklch(1_0_0/0.01))] p-3 transition-colors hover:bg-white/[0.04]"
          data-testid="sidebar-system"
        >
          <div className="mb-2 flex items-center gap-2 text-[12px] font-medium">
            <StatusDot tone={overallTone} pulse={overallTone === "error"} />
            {overallLabel}
          </div>
          <div className="space-y-1.5">
            {lines.map((l) => (
              <div
                key={l.key}
                className="flex items-center gap-2 text-[12px]"
                data-testid={`sidebar-status-${l.key}`}
              >
                <StatusDot tone={l.tone} className="size-1.5" />
                <span className="w-[84px] shrink-0 text-muted-foreground">
                  {l.label}
                </span>
                <span className="truncate text-foreground/80" title={l.hint}>
                  {l.value}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-white/[0.05] pt-2 font-mono text-[10.5px] text-muted-foreground/60">
            <span>v{APP_VERSION}</span>
            <span>{cloud ? "Gemini · облако" : "локально"}</span>
          </div>
        </Link>
      </TooltipTrigger>
      <TooltipContent side="right" align="end" className="max-w-[320px]">
        <FullStatus />
      </TooltipContent>
    </Tooltip>
  );
}

function SidebarBody({
  compact,
  onNavigate,
}: {
  compact: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col gap-6 px-3 py-5">
      <Brand compact={compact} />
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
        <Suspense fallback={<NavItems compact={compact} pathname={null} />}>
          <NavList compact={compact} onNavigate={onNavigate} />
        </Suspense>
      </div>
      <SystemFooter compact={compact} />
    </div>
  );
}

/** Fixed sidebar: full on lg+, icon rail on md, drawer on mobile. */
export function Sidebar() {
  return (
    <>
      <aside className="immersive-slide sticky top-0 hidden h-dvh w-[260px] shrink-0 border-r border-sidebar-border bg-[linear-gradient(180deg,var(--sidebar),oklch(0.128_0.005_60))] lg:block">
        <SidebarBody compact={false} />
      </aside>
      <aside className="immersive-slide sticky top-0 hidden h-dvh w-16 shrink-0 border-r border-sidebar-border bg-sidebar md:block lg:hidden">
        <SidebarBody compact />
      </aside>
    </>
  );
}

export function MobileTopBar() {
  const [open, setOpen] = useState(false);
  return (
    <div className="immersive-slide immersive-slide-up sticky top-0 z-40 flex h-12 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur md:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger
          className="-ml-1 rounded-md p-1.5 hover:bg-accent"
          aria-label="Открыть меню"
        >
          <Menu className="size-5" />
        </SheetTrigger>
        <SheetContent side="left" className="bg-sidebar">
          <SheetTitle>Навигация</SheetTitle>
          <SidebarBody compact={false} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <LogoMark size={26} />
      <span className="text-[13px] font-semibold tracking-tight">
        88 · Командный центр
      </span>
    </div>
  );
}
