"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { CURRENT_STAGE, NAV_ITEMS, isActivePath } from "@/lib/navigation";
import { LogoMark } from "@/components/layout/logo";
import { StatusDot, healthTone } from "@/components/common/status-dot";
import { useSystemStatus } from "@/components/layout/system-status-provider";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const OVERALL_LABEL = { operational: "Всё работает", degraded: "Частично доступно", down: "Нет базы данных" } as const;

function Brand({ compact }: { compact: boolean }) {
  const { status, error } = useSystemStatus();
  const tone = error ? "error" : healthTone(status?.overall);
  return (
    <div className={cn("flex items-center gap-2.5 px-2", compact && "justify-center px-0")}>
      <div className="relative">
        <LogoMark className="size-8" />
        <StatusDot tone={tone} className="absolute -right-0.5 -bottom-0.5 size-2.5 ring-2 ring-sidebar" />
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[13px] font-semibold tracking-tight">Shopify AI</div>
          <div className="truncate text-[11px] text-muted-foreground">Command Center</div>
        </div>
      )}
    </div>
  );
}

function NavList({ compact, onNavigate }: { compact: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { status } = useSystemStatus();
  const pending = status?.pendingApprovals ?? 0;

  return (
    <nav aria-label="Основная навигация" className="flex flex-col gap-0.5">
      {NAV_ITEMS.map((item) => {
        const active = isActivePath(pathname, item.href);
        const planned = item.stage > CURRENT_STAGE;
        const Icon = item.icon;
        const showPending = item.href === "/approvals" && pending > 0;
        const link = (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors",
              compact && "justify-center px-0",
              active
                ? "bg-sidebar-accent font-medium text-foreground shadow-soft"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
            )}
          >
            <Icon className={cn("size-4 shrink-0", active ? "text-foreground" : "text-muted-foreground/80")} strokeWidth={1.75} />
            {!compact && <span className="truncate">{item.label}</span>}
            {!compact && showPending && (
              <span className="ml-auto rounded-full bg-status-approval px-1.5 text-[10px] font-semibold leading-4 text-white tabular-nums">
                {pending}
              </span>
            )}
            {!compact && !showPending && planned && (
              <span className="ml-auto font-mono text-[10px] text-muted-foreground/60" title={`Реализуется на этапе ${item.stage}`}>
                S{item.stage}
              </span>
            )}
            {compact && showPending && (
              <span className="absolute top-1 right-1 size-1.5 rounded-full bg-status-approval" />
            )}
          </Link>
        );
        if (!compact) return link;
        return (
          <Tooltip key={item.href}>
            <TooltipTrigger asChild>{link}</TooltipTrigger>
            <TooltipContent side="right">
              {item.label}
              {planned ? ` · этап ${item.stage}` : ""}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </nav>
  );
}

function SystemFooter({ compact }: { compact: boolean }) {
  const { status, error } = useSystemStatus();
  const rows = (["ollama", "database", "worker"] as const).map((id) => status?.components.find((c) => c.id === id));
  const labels = { ollama: "Ollama", database: "SQLite", worker: "Worker" } as const;
  const overallTone = error ? "error" : healthTone(status?.overall);

  if (compact) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Link href="/settings#system" className="flex h-9 items-center justify-center rounded-lg hover:bg-sidebar-accent/60">
            <StatusDot tone={overallTone} pulse={overallTone === "error"} />
            <span className="sr-only">Статус системы</span>
          </Link>
        </TooltipTrigger>
        <TooltipContent side="right">
          {error ?? (status ? OVERALL_LABEL[status.overall] : "Проверка…")}
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Link
      href="/settings#system"
      className="block rounded-xl border border-sidebar-border bg-sidebar-accent/70 p-2.5 transition-colors hover:bg-sidebar-accent"
    >
      <div className="space-y-1.5">
        {(["ollama", "database", "worker"] as const).map((id, i) => {
          const c = rows[i];
          return (
            <div key={id} className="flex items-center gap-2 text-[12px]">
              <StatusDot tone={c ? healthTone(c.state) : "neutral"} />
              <span className="w-12 shrink-0 text-muted-foreground">{labels[id]}</span>
              <span className="truncate text-foreground/80">{c?.summary ?? (error ? "Нет данных" : "Проверка…")}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-2.5 flex items-center gap-2 border-t border-sidebar-border pt-2 text-[12px]">
        <StatusDot tone={overallTone} pulse={overallTone === "error"} />
        <span className="font-medium">
          {error ? "Сервер недоступен" : status ? OVERALL_LABEL[status.overall] : "Проверка системы…"}
        </span>
      </div>
    </Link>
  );
}

function SidebarBody({ compact, onNavigate }: { compact: boolean; onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col gap-5 px-3 py-4">
      <Brand compact={compact} />
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
        <NavList compact={compact} onNavigate={onNavigate} />
      </div>
      <SystemFooter compact={compact} />
    </div>
  );
}

/** Persistent sidebar: full on lg+, icon rail on md, sheet drawer on mobile. */
export function Sidebar() {
  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 border-r border-sidebar-border bg-sidebar lg:block">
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
        <SheetContent side="left">
          <SheetTitle>Навигация</SheetTitle>
          <SidebarBody compact={false} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <LogoMark className="size-6" />
      <span className="text-[13px] font-semibold tracking-tight">Shopify AI Command Center</span>
    </div>
  );
}
