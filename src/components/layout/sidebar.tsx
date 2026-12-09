"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { APP_VERSION, NAV_GROUP_LABEL, NAV_ITEMS, isActivePath, type NavGroup } from "@/lib/navigation";
import { LogoMark } from "@/components/layout/logo";
import { StatusDot, healthTone } from "@/components/common/status-dot";
import { useSystemStatus } from "@/components/layout/system-status-provider";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const OVERALL_LABEL = { operational: "Все системы работают", degraded: "Требует внимания", down: "База данных недоступна" } as const;
const COMPONENT_LABEL = { ollama: "Ollama", database: "SQLite", worker: "Worker", browser: "Playwright" } as const;
const GROUPS: NavGroup[] = ["workspace", "commerce", "operations"];

function Brand({ compact }: { compact: boolean }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2.5 rounded-lg px-1.5 py-1", compact && "justify-center px-0")}>
      <LogoMark className="size-8 shrink-0" />
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[14px] font-semibold tracking-tight">Shopify AI</div>
          <div className="truncate text-[12px] text-muted-foreground">Command Center</div>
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

function NavItems({ compact, onNavigate, pathname }: { compact: boolean; onNavigate?: () => void; pathname: string | null }) {
  const { status } = useSystemStatus();
  const counters: Record<string, { value: number; tone: "approval" | "working" } | undefined> = {
    "/approvals": status?.pendingApprovals ? { value: status.pendingApprovals, tone: "approval" } : undefined,
    "/tasks": status?.runningTasks ? { value: status.runningTasks, tone: "working" } : undefined,
  };

  return (
    <nav aria-label="Основная навигация" className="flex flex-col gap-4">
      {GROUPS.map((group) => (
        <div key={group}>
          {!compact && <div className="mb-1 px-2.5 text-[11px] font-medium tracking-wide text-muted-foreground/70 uppercase">{NAV_GROUP_LABEL[group]}</div>}
          <div className="flex flex-col gap-0.5">
            {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
              const active = pathname !== null && isActivePath(pathname, item.href);
              const Icon = item.icon;
              const counter = counters[item.href];
              const link = (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] transition-colors",
                    compact && "justify-center px-0",
                    active ? "bg-sidebar-accent font-medium text-foreground" : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                  )}
                >
                  {active && <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-brand" aria-hidden />}
                  <Icon className={cn("size-[17px] shrink-0", active ? "text-brand" : "text-muted-foreground/80")} strokeWidth={1.75} />
                  {!compact && <span className="truncate">{item.label}</span>}
                  {!compact && counter && (
                    <span
                      className={cn(
                        "ml-auto rounded-full px-1.5 text-[11px] leading-5 font-semibold tabular-nums",
                        counter.tone === "approval" ? "bg-status-approval/15 text-status-approval" : "bg-status-working/15 text-status-working",
                      )}
                    >
                      {counter.value}
                    </span>
                  )}
                  {compact && counter && <span className={cn("absolute top-1.5 right-1.5 size-1.5 rounded-full", counter.tone === "approval" ? "bg-status-approval" : "bg-status-working")} />}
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
    </nav>
  );
}

function SystemFooter({ compact }: { compact: boolean }) {
  const { status, error } = useSystemStatus();
  const overallTone = error ? "error" : healthTone(status?.overall);
  const overallLabel = error ? "Сервер недоступен" : status ? OVERALL_LABEL[status.overall] : "Проверка системы…";

  if (compact) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Link href="/settings#system" className="flex h-9 items-center justify-center rounded-lg hover:bg-sidebar-accent/60">
            <StatusDot tone={overallTone} pulse={overallTone === "error"} />
            <span className="sr-only">Статус системы</span>
          </Link>
        </TooltipTrigger>
        <TooltipContent side="right">{overallLabel}</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Link href="/settings#system" className="block rounded-xl border border-sidebar-border bg-sidebar-accent/50 p-3 transition-colors hover:bg-sidebar-accent" data-testid="sidebar-system">
      <div className="mb-2 flex items-center gap-2 text-[12px] font-medium">
        <StatusDot tone={overallTone} pulse={overallTone === "error"} />
        {overallLabel}
      </div>
      <div className="space-y-1.5">
        {(["ollama", "database", "worker", "browser"] as const).map((id) => {
          const c = status?.components.find((x) => x.id === id);
          return (
            <div key={id} className="flex items-center gap-2 text-[12px]" title={c?.hint}>
              <StatusDot tone={c ? healthTone(c.state) : "neutral"} className="size-1.5" />
              <span className="w-[68px] shrink-0 text-muted-foreground">{COMPONENT_LABEL[id]}</span>
              <span className="truncate text-foreground/80">{c?.summary ?? (error ? "Нет данных" : "…")}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-2.5 border-t border-sidebar-border pt-2 font-mono text-[11px] text-muted-foreground/70">v{APP_VERSION} · локально</div>
    </Link>
  );
}

function SidebarBody({ compact, onNavigate }: { compact: boolean; onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col gap-5 px-3 py-4">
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
      <aside className="sticky top-0 hidden h-dvh w-[252px] shrink-0 border-r border-sidebar-border bg-sidebar lg:block">
        <SidebarBody compact={false} />
      </aside>
      <aside className="sticky top-0 hidden h-dvh w-16 shrink-0 border-r border-sidebar-border bg-sidebar md:block lg:hidden">
        <SidebarBody compact />
      </aside>
    </>
  );
}

export function MobileTopBar() {
  const [open, setOpen] = useState(false);
  return (
    <div className="sticky top-0 z-40 flex h-12 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur md:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger className="-ml-1 rounded-md p-1.5 hover:bg-accent" aria-label="Открыть меню">
          <Menu className="size-5" />
        </SheetTrigger>
        <SheetContent side="left" className="bg-sidebar">
          <SheetTitle>Навигация</SheetTitle>
          <SidebarBody compact={false} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <LogoMark className="size-6" />
      <span className="text-[13px] font-semibold tracking-tight">Shopify AI Command Center</span>
    </div>
  );
}
