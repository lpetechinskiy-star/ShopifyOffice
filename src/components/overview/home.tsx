"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Variants,
} from "framer-motion";
import {
  ArrowRight,
  Baby,
  Box,
  Car,
  ChefHat,
  Dumbbell,
  FlaskConical,
  Gem,
  HeartPulse,
  Home,
  Lamp,
  PawPrint,
  Plus,
  Shirt,
  Smartphone,
  Sparkles,
  Sprout,
  type LucideIcon,
} from "lucide-react";
import { usePolling } from "@/hooks/use-polling";
import { getAgentDefinition } from "@/lib/agents/registry";
import { ACTION_NOUN, said } from "@/lib/agents/speech";
import { count, plural } from "@/lib/format";
import type { AgentOverview } from "@/lib/data/types";
import type {
  BestFind,
  FeedEvent,
  HomeSnapshot,
  PriceOrigin,
} from "@/lib/data/home-types";
import { cn } from "@/lib/utils";
import { isStale, sourceDate } from "@/lib/domain/sourced";
import { ease } from "@/lib/motion";
import { AgentOrb, agentColor } from "@/components/common/agent-orb";
import { ErrorPanel } from "@/components/common/error-panel";
import { useDemoMode } from "@/components/office/demo-mode";
import { buildDemoHome } from "@/components/overview/demo-home";
import { MissionForm } from "@/components/overview/mission-form";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ProductThumb } from "@/components/products/product-image";

const POLL_MS = 5_000;

/* ------------------------------------------------------------------ */
/* Shared pieces                                                        */
/* ------------------------------------------------------------------ */

const rise: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: ease.out } },
};

const CARD =
  "rounded-[18px] border border-white/[0.06] bg-[oklch(1_0_0/0.022)]";

function DemoTag({ on }: { on: boolean }) {
  if (!on) return null;
  return (
    <span className="rounded-[4px] bg-status-approval/15 px-1.5 text-[10px] leading-4 font-semibold tracking-wider text-status-approval uppercase">
      Демо
    </span>
  );
}

function PanelHead({
  title,
  href,
  action,
  demo,
}: {
  title: string;
  href?: string;
  action?: string;
  demo: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
      <h2 className="flex items-center gap-2 font-display text-[15px] font-semibold tracking-[-0.01em]">
        {title}
        <DemoTag on={demo} />
      </h2>
      {href && (
        <Link
          href={href}
          className="inline-flex items-center gap-1 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
        >
          {action} <ArrowRight className="size-3.5" />
        </Link>
      )}
    </div>
  );
}

function money(value: number | null, currency: string): string {
  if (value === null) return "—";
  try {
    return new Intl.NumberFormat("ru-RU", {
      style: "currency",
      currency,
      maximumFractionDigits: value < 100 ? 2 : 0,
    }).format(value);
  } catch {
    return value.toFixed(2);
  }
}

/** A best-find price with its source and date; «нет данных» without one. */
function SourcedPrice({ value, currency, origin }: { value: number | null; currency: string; origin: PriceOrigin | null | undefined }) {
  if (origin === undefined) return <>{money(value, currency)}</>; // demo
  if (value === null || origin === null) return <span className="text-[12px] text-muted-foreground">нет данных</span>;
  return (
    <span title={`${origin.platform} · ${sourceDate(origin.at)}`} className="inline-flex flex-col items-end">
      <a href={origin.url} target="_blank" rel="noreferrer noopener" className="hover:underline" onClick={(e) => e.stopPropagation()}>
        {money(value, currency)}
      </a>
      <span className="text-[10.5px] text-muted-foreground">
        {sourceDate(origin.at)}
        {isStale(origin.at) && <span className="ml-1 text-status-approval">устарело</span>}
      </span>
    </span>
  );
}

function pct(value: number | null): string {
  return value === null ? "—" : `${Math.round(value * 100)}%`;
}

/** How long ago, briefly: «5 мин», «3 ч», «2 дн». */
function age(iso: string, now: number): string {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (min < 1) return "меньше минуты";
  if (min < 60) return `${min} мин`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} ч`;
  const d = Math.round(h / 24);
  return `${d} ${plural(d, "день", "дня", "дней")}`;
}

/** A 7-day line with a soft fill; gaps where a day has no value. */
function Sparkline({
  values,
  color,
  className,
}: {
  values: (number | null)[];
  color: string;
  className?: string;
}) {
  const id = useId();
  const nums = values.filter((v): v is number => v !== null);
  const max = Math.max(...nums, 0);
  const min = Math.min(...nums, 0);
  const span = max - min || 1;
  const pts = values.map((v, i) =>
    v === null
      ? null
      : ([
          (i / Math.max(1, values.length - 1)) * 100,
          30 - ((v - min) / span) * 26,
        ] as const),
  );
  const line = pts
    .map((p, i) =>
      p ? `${i && pts[i - 1] ? "L" : "M"}${p[0].toFixed(2)},${p[1].toFixed(2)}` : "",
    )
    .join("");
  const first = pts.find(Boolean);
  const last = [...pts].reverse().find(Boolean);
  const area =
    first && last && nums.length > 1
      ? `${line}L${last[0]},32L${first[0]},32Z`
      : "";
  return (
    <svg
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      className={cn("h-9 w-full overflow-visible", className)}
      aria-hidden
    >
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.28" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {area && <path d={area} fill={`url(#${id})`} />}
      {nums.length > 0 && (
        <path
          d={line}
          fill="none"
          stroke={color}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {last && (
        <circle cx={last[0]} cy={last[1]} r="2.2" fill={color}>
          <title>сегодня</title>
        </circle>
      )}
    </svg>
  );
}

const CATEGORY_ICON: [RegExp, LucideIcon][] = [
  [/пит|собак|кош|pet|dog|cat/i, PawPrint],
  [/кух|посуд|kitchen|cook/i, ChefHat],
  [/здоров|осанк|медиц|health|massage|масс/i, HeartPulse],
  [/спорт|фитнес|sport|fitness|gym/i, Dumbbell],
  [/красот|уход|косм|beauty|skin|hair/i, Sparkles],
  [/дет|baby|kid|игруш|toy/i, Baby],
  [/электрон|гаджет|телефон|tech|gadget|phone/i, Smartphone],
  [/свет|ламп|light|lamp/i, Lamp],
  [/авто|машин|car|auto/i, Car],
  [/сад|растен|garden|plant/i, Sprout],
  [/одежд|обув|fashion|cloth|wear/i, Shirt],
  [/украш|jewel|аксесс/i, Gem],
  [/дом|интерьер|home|house|декор/i, Home],
];
const SQUARE_COLORS = ["#9ecd58", "#6aa8f0", "#e9b44c", "#4fc1a6", "#e58fb0", "#a99af0"];

function CategoryIcon({ category }: { category: string | null }) {
  const Icon =
    (category && CATEGORY_ICON.find(([re]) => re.test(category))?.[1]) || Box;
  let h = 0;
  for (const ch of category ?? "") h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const c = SQUARE_COLORS[h % SQUARE_COLORS.length];
  return (
    <span
      className="grid size-9 shrink-0 place-items-center rounded-[10px]"
      style={{ background: `${c}1f`, color: c, boxShadow: `inset 0 0 0 1px ${c}33` }}
      aria-hidden
    >
      <Icon className="size-[17px]" strokeWidth={1.7} />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Header                                                            */
/* ------------------------------------------------------------------ */

function DemoSwitch({
  demo,
  setDemo,
}: {
  demo: boolean;
  setDemo: (on: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-[12px] text-muted-foreground">
      <FlaskConical className="size-3.5" />
      Демо
      <Switch
        checked={demo}
        onCheckedChange={setDemo}
        data-testid="demo-toggle"
      />
    </label>
  );
}

function NewMission() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-[13.5px] font-medium text-primary-foreground shadow-[0_8px_24px_-12px_oklch(0.79_0.155_128/0.7)] transition-transform hover:-translate-y-px"
        data-testid="new-mission"
      >
        <Plus className="size-4" /> Новая миссия
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-[min(460px,94vw)] overflow-y-auto bg-[#141311] p-5"
        aria-describedby={undefined}
      >
        <SheetTitle>Новая миссия</SheetTitle>
        <MissionForm className="mt-6 border-0 bg-transparent p-0 shadow-none" />
      </SheetContent>
    </Sheet>
  );
}

function Header({
  data,
  demo,
  setDemo,
}: {
  data: HomeSnapshot | null;
  demo: boolean;
  setDemo: (on: boolean) => void;
}) {
  const [now] = useState(() => new Date());
  const date = now
    .toLocaleDateString("ru-RU", {
      weekday: "short",
      day: "numeric",
      month: "long",
      year: "numeric",
    })
    .toUpperCase();
  const working = data?.agents.filter((a) => a.activity === "working").length ?? 0;
  const pending = data?.approvals.pending ?? 0;
  const found = data?.found.total ?? 0;
  return (
    <motion.header
      variants={rise}
      className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5"
    >
      <div className="min-w-0">
        <div
          className="mb-3 font-mono text-[11.5px] tracking-[0.12em] text-muted-foreground/75"
          suppressHydrationWarning
        >
          {date}
        </div>
        <h1
          className="font-display text-[clamp(28px,3.2vw,42px)] leading-[1.04] font-semibold tracking-[-0.035em] text-balance"
          data-testid="home-title"
        >
          {!data ? (
            <Skeleton className="h-[1em] w-[min(420px,70vw)] rounded-lg" />
          ) : found > 0 ? (
            <>
              Команда нашла <span className="text-brand">{found}</span>{" "}
              {plural(found, "товар", "товара", "товаров")}
            </>
          ) : (
            "Команда готова к работе"
          )}
        </h1>
        <p className="mt-2.5 text-[14px] text-muted-foreground" data-testid="home-subtitle">
          {data ? (
            <>
              {working
                ? `${count(working, "агент", "агента", "агентов")} ${plural(working, "работает", "работают", "работают")}`
                : "Сейчас никто не работает"}
              <span className="mx-2 text-muted-foreground/40">·</span>
              <span className={cn(pending > 0 && "text-status-approval")}>
                {pending
                  ? `${count(pending, "запрос", "запроса", "запросов")} ${plural(pending, "ждёт", "ждут", "ждут")} решения`
                  : "Ничего не ждёт решения"}
              </span>
              {demo && (
                <span className="ml-2 align-middle">
                  <DemoTag on />
                </span>
              )}
            </>
          ) : (
            <Skeleton className="inline-block h-4 w-64" />
          )}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <DemoSwitch demo={demo} setDemo={setDemo} />
        <Link
          href="/office"
          data-testid="open-office"
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/[0.14] px-4 text-[13.5px] text-foreground/90 transition-colors hover:border-white/[0.26] hover:bg-white/[0.04]"
        >
          Открыть офис
        </Link>
        <NewMission />
      </div>
    </motion.header>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Stat cards                                                        */
/* ------------------------------------------------------------------ */

function StatCard({
  id,
  label,
  value,
  note,
  tone,
  demo,
  children,
}: {
  id: string;
  label: string;
  value: React.ReactNode;
  note: React.ReactNode;
  tone?: "warn";
  demo: boolean;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      variants={rise}
      data-testid={`stat-${id}`}
      className={cn(CARD, "flex h-[150px] flex-col p-4 pb-3")}
    >
      <div className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
        {label}
        <DemoTag on={demo} />
      </div>
      <div className="mt-1.5 flex items-end justify-between gap-3">
        <div
          className={cn(
            "font-display text-[30px] leading-none font-semibold tracking-[-0.03em] tabular-nums",
            tone === "warn" && "text-status-approval",
          )}
          data-testid={`stat-${id}-value`}
        >
          {value}
        </div>
        <div className="pb-0.5 text-right text-[12px] text-muted-foreground">
          {note}
        </div>
      </div>
      <div className="mt-auto">{children}</div>
    </motion.div>
  );
}

function AgentBars({ agents }: { agents: AgentOverview[] }) {
  return (
    <div className="flex h-9 items-end gap-1.5" data-testid="agent-bars">
      {agents.map((a) => {
        const on = a.activity === "working";
        const c = agentColor(a.id);
        return (
          <span
            key={a.id}
            title={getAgentDefinition(a.id)?.name}
            data-on={on || undefined}
            // working: bright in the agent's colour; otherwise a dark grey bar
            className="h-2 flex-1 rounded-full transition-[background-color,box-shadow] duration-500"
            style={{
              backgroundColor: on ? c : "#2e2a27",
              boxShadow: on ? `0 0 12px -2px ${c}` : undefined,
            }}
          />
        );
      })}
    </div>
  );
}

function StatCards({ data, now }: { data: HomeSnapshot; now: number }) {
  const working = data.agents.filter((a) => a.activity === "working").length;
  const today = data.found.today;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        id="found"
        label="Найдено товаров"
        value={data.found.total}
        note={
          <span className={cn(today > 0 && "text-brand")}>
            {today > 0 ? `+${today}` : "0"} со вчера
          </span>
        }
        demo={data.demo}
      >
        <Sparkline values={data.found.series} color="#9ecd58" />
      </StatCard>
      <StatCard
        id="margin"
        label="Средняя маржа"
        value={pct(data.margin.avg)}
        note={
          data.margin.counted
            ? `по ${data.margin.counted} ${plural(data.margin.counted, "товару", "товарам", "товарам")}`
            : "нет товаров с ценами"
        }
        demo={data.demo}
      >
        <Sparkline values={data.margin.series} color="#4fc1a6" />
      </StatCard>
      <StatCard
        id="approvals"
        label="Ждут решения"
        value={data.approvals.pending}
        tone={data.approvals.pending > 0 ? "warn" : undefined}
        note={
          data.approvals.oldestAt ? (
            <span suppressHydrationWarning>
              самое старое — {age(data.approvals.oldestAt, now)}
            </span>
          ) : (
            "ничего не ждёт"
          )
        }
        demo={data.demo}
      >
        <Sparkline values={data.approvals.series} color="#e9b44c" />
      </StatCard>
      <StatCard
        id="agents"
        label="Агенты в работе"
        value={
          <>
            {working}
            <span className="text-[18px] text-muted-foreground/60">
              {" "}
              / {data.agents.length || 6}
            </span>
          </>
        }
        note={working ? "заняты задачами" : "сейчас никто не работает"}
        demo={data.demo}
      >
        <AgentBars agents={data.agents} />
      </StatCard>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Best finds + team                                                 */
/* ------------------------------------------------------------------ */

const DEMAND_LEVEL: Record<string, number> = { low: 1, medium: 2, high: 3 };
const DEMAND_TEXT: Record<string, string> = {
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
};

function Demand({ find }: { find: BestFind }) {
  const level = DEMAND_LEVEL[find.demand] ?? 0;
  if (!level) return <span className="text-muted-foreground/60">—</span>;
  return (
    <div
      className="flex items-center gap-2"
      title={`${DEMAND_TEXT[find.demand]}${find.demandBasis === "hypothesis" ? " (гипотеза)" : ""}`}
    >
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/[0.07]">
        <div
          className={cn(
            "h-full rounded-full bg-brand",
            find.demandBasis === "hypothesis" && "opacity-50",
          )}
          style={{ width: `${(level / 3) * 100}%` }}
        />
      </div>
    </div>
  );
}

function BestFinds({ data }: { data: HomeSnapshot }) {
  const router = useRouter();
  return (
    <motion.section
      variants={rise}
      className={cn(CARD, "min-h-[392px] min-w-0")}
      data-testid="best-finds"
    >
      <PanelHead
        title="Лучшие находки"
        href="/products"
        action="Все товары"
        demo={data.demo}
      />
      {data.best.length === 0 ? (
        <EmptyState>Пока нет находок — запустите миссию</EmptyState>
      ) : (
        <div className="overflow-x-auto px-2 pb-3">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead>
              <tr className="text-[11.5px] text-muted-foreground/75">
                <th className="px-3 py-2 font-normal">Товар</th>
                <th className="px-3 py-2 text-right font-normal">Закупка</th>
                <th className="px-3 py-2 text-right font-normal">Продажа</th>
                <th className="px-3 py-2 text-right font-normal">Маржа</th>
                <th className="px-3 py-2 font-normal">Спрос</th>
                <th className="px-3 py-2 font-normal">Нашёл</th>
              </tr>
            </thead>
            <tbody>
              {data.best.map((p) => {
                const href = `/products/${p.id}`;
                const who = p.agentId ? getAgentDefinition(p.agentId) : null;
                return (
                  <tr
                    key={p.id}
                    onClick={() => !data.demo && router.push(href)}
                    className="group cursor-pointer border-t border-white/[0.045] transition-colors hover:bg-white/[0.03]"
                  >
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-3">
                        <ProductThumb
                          src={p.thumb ?? null}
                          alt=""
                          className={p.thumb ? undefined : "bg-transparent"}
                          fallback={<CategoryIcon category={p.category} />}
                        />
                        <div className="min-w-0">
                          {data.demo ? (
                            <span className="block truncate font-medium">
                              {p.name}
                            </span>
                          ) : (
                            <Link
                              href={href}
                              className="block truncate font-medium group-hover:text-foreground"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {p.name}
                            </Link>
                          )}
                          <div className="truncate text-[12px] text-muted-foreground">
                            {p.category ?? "Без категории"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      <SourcedPrice value={p.costPrice} currency={p.currency} origin={p.costSource} />
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      <SourcedPrice value={p.retailPrice} currency={p.currency} origin={p.retailSource} />
                    </td>
                    <td
                      className={cn(
                        "px-3 py-2.5 text-right font-medium tabular-nums",
                        p.margin !== null && p.margin > 0.4 && "text-brand",
                      )}
                    >
                      {pct(p.margin)}
                    </td>
                    <td className="px-3 py-2.5">
                      <Demand find={p} />
                    </td>
                    <td className="px-3 py-2.5">
                      {who ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="size-2 rounded-full"
                            style={{ background: agentColor(p.agentId) }}
                          />
                          {who.name}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/60">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </motion.section>
  );
}

function TeamStatus({ agent }: { agent: AgentOverview }) {
  const id = agent.id;
  if (agent.activity === "working" && agent.activeTask)
    return (
      <div className="mt-1.5 flex items-center gap-2.5">
        <span className="min-w-0 flex-1 truncate text-[12.5px] text-foreground/80">
          {agent.activeTask.title}
        </span>
        <span className="font-mono text-[11.5px] text-muted-foreground tabular-nums">
          {agent.activeTask.progress}%
        </span>
      </div>
    );
  if (agent.activity === "waiting_approval" || agent.pendingApprovals > 0)
    return (
      <Link
        href="/approvals"
        className="mt-1.5 block text-[12.5px] text-status-approval hover:underline"
      >
        Ждёт вашего решения
      </Link>
    );
  if (agent.queuedCount > 0 || agent.activity === "queued")
    return (
      <div className="mt-1.5 text-[12.5px] text-muted-foreground">
        В очереди: {Math.max(1, agent.queuedCount)}
      </div>
    );
  if (agent.activity === "disabled")
    return (
      <div className="mt-1.5 text-[12.5px] text-muted-foreground/60">
        {said(id, "Отключён", "Отключена")}
      </div>
    );
  if (agent.activity === "error")
    return (
      <div className="mt-1.5 text-[12.5px] text-status-error">
        Ошибка в последней задаче
      </div>
    );
  return (
    <div className="mt-1.5 text-[12.5px] text-muted-foreground">
      {said(id, "Свободен", "Свободна")}
    </div>
  );
}

function Team({ data }: { data: HomeSnapshot }) {
  return (
    <motion.section
      variants={rise}
      className={cn(CARD, "min-h-[392px] min-w-0")}
      data-testid="team"
    >
      <PanelHead title="Команда" href="/office" action="В офис" demo={data.demo} />
      <ul className="px-2 pb-3">
        {data.agents.map((a) => {
          const def = getAgentDefinition(a.id)!;
          const working = a.activity === "working";
          return (
            <li key={a.id}>
              <Link
                href={`/agents/${a.id}`}
                className="flex items-start gap-3 rounded-[12px] px-3 py-2.5 transition-colors hover:bg-white/[0.03]"
                data-testid={`team-${a.id}`}
              >
                <AgentOrb
                  id={a.id}
                  working={working}
                  dim={a.activity === "disabled"}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-[14px] font-semibold">
                      {def.name}
                    </span>
                    <span className="truncate text-[12px] text-muted-foreground/70">
                      {def.role}
                    </span>
                  </div>
                  <TeamStatus agent={a} />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </motion.section>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Live feed + product path                                          */
/* ------------------------------------------------------------------ */

function feedText(e: FeedEvent): React.ReactNode {
  const name = e.agentId
    ? (getAgentDefinition(e.agentId)?.name ?? "Агент")
    : "Координатор";
  const who = (
    <b className="font-semibold" style={{ color: agentColor(e.agentId) }}>
      {name}
    </b>
  );
  switch (e.kind) {
    case "found":
      return (
        <>
          {who} {said(e.agentId, "нашёл", "нашла")} «{e.subject}»
        </>
      );
    case "approval":
      return (
        <>
          {who} {said(e.agentId, "подготовил", "подготовила")}{" "}
          {ACTION_NOUN[e.action ?? ""] ?? "действие"}
          {e.pending ? (
            <span className="text-status-approval">
              {" "}
              — нужно подтверждение
            </span>
          ) : (
            <span className="text-muted-foreground"> — решено</span>
          )}
        </>
      );
    case "done":
      return (
        <>
          {who} {said(e.agentId, "завершил", "завершила")} «{e.subject}»
        </>
      );
    case "failed":
      return (
        <>
          {who}: <span className="text-status-error">ошибка</span> в «
          {e.subject}»
        </>
      );
  }
}

function clock(iso: string, now: number): string {
  const d = new Date(iso);
  const sameDay = new Date(now).toDateString() === d.toDateString();
  return sameDay
    ? d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}

function LiveFeed({ data, now }: { data: HomeSnapshot; now: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      variants={rise}
      className={cn(CARD, "min-h-[330px] min-w-0")}
      data-testid="live-feed"
    >
      <PanelHead title="Живая лента" demo={data.demo} />
      {data.feed.length === 0 ? (
        <EmptyState>
          Событий пока нет. Здесь появятся находки, готовые задачи и запросы на
          подтверждение.
        </EmptyState>
      ) : (
        <ol className="px-2 pb-3">
          <AnimatePresence initial={false}>
            {data.feed.map((e) => (
              <motion.li
                key={e.id}
                layout={!reduce}
                initial={reduce ? false : { opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4, ease: ease.out }}
              >
                <Link
                  href={e.href}
                  className={cn(
                    "flex items-start gap-3 rounded-[10px] px-3 py-2 text-[13px] transition-colors hover:bg-white/[0.03]",
                    e.kind === "approval" && e.pending && "hover:bg-status-approval/[0.06]",
                  )}
                >
                  <span
                    className="w-11 shrink-0 pt-px font-mono text-[11.5px] text-muted-foreground/70 tabular-nums"
                    suppressHydrationWarning
                  >
                    {clock(e.at, now)}
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">
                    {feedText(e)}
                  </span>
                </Link>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      )}
    </motion.section>
  );
}

function ProductPath({ data }: { data: HomeSnapshot }) {
  const max = Math.max(1, ...data.pipeline.map((s) => s.value));
  const empty = data.pipeline.every((s) => s.value === 0);
  return (
    <motion.section
      variants={rise}
      className={cn(CARD, "min-h-[330px] min-w-0")}
      data-testid="product-path"
    >
      <PanelHead
        title="Путь товара"
        href="/products"
        action="Товары"
        demo={data.demo}
      />
      <div className="relative px-5 pb-5">
        <div className="grid h-[200px] grid-cols-5 items-end gap-2.5">
          {data.pipeline.map((s, i) => (
            <div
              key={s.key}
              className="flex h-full flex-col justify-end"
              data-testid={`path-${s.key}`}
            >
              <div className="mb-1.5 text-center font-display text-[18px] font-semibold tabular-nums">
                {s.value}
              </div>
              <motion.div
                className="origin-bottom rounded-t-[8px] rounded-b-[4px]"
                style={{
                  height: `${Math.max(4, (s.value / max) * 100)}%`,
                  background: `linear-gradient(180deg, oklch(0.79 0.155 128 / ${0.85 - i * 0.12}), oklch(0.79 0.155 128 / ${0.25 - i * 0.03}))`,
                }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.7, delay: 0.25 + i * 0.06, ease: ease.out }}
              />
            </div>
          ))}
        </div>
        <div className="mt-2.5 grid grid-cols-5 gap-2.5">
          {data.pipeline.map((s) => (
            <div
              key={s.key}
              className="text-center text-[11.5px] leading-tight text-muted-foreground"
            >
              {s.label}
            </div>
          ))}
        </div>
        {empty && (
          <p className="mt-3 text-center text-[12.5px] text-muted-foreground">
            Пока пусто — товары появятся здесь после первой миссии.
          </p>
        )}
      </div>
    </motion.section>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-5 mb-5 grid min-h-[200px] place-items-center rounded-[14px] border border-dashed border-white/[0.08] px-6 text-center text-[13px] text-muted-foreground">
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

const skeletonBlock = (h: string) => (
  <div className={cn(CARD, h, "p-4")}>
    <Skeleton className="h-4 w-32 bg-white/[0.05]" />
  </div>
);

/** Same boxes and heights as the loaded page, so nothing jumps. */
export function HomeSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <Skeleton className="mb-3 h-3.5 w-48 bg-white/[0.05]" />
          <Skeleton className="h-10 w-[min(420px,70vw)] bg-white/[0.05]" />
          <Skeleton className="mt-3 h-4 w-64 bg-white/[0.05]" />
        </div>
        <Skeleton className="h-10 w-72 rounded-full bg-white/[0.05]" />
      </div>
      <BodySkeleton />
    </div>
  );
}

function BodySkeleton() {
  const block = skeletonBlock;
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i}>{block("h-[150px]")}</div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        {block("min-h-[392px]")}
        {block("min-h-[392px]")}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {block("min-h-[330px]")}
        {block("min-h-[330px]")}
      </div>
    </>
  );
}

function useHomeFeed(initial: HomeSnapshot | null) {
  const [demo, setDemo] = useDemoMode();
  const [tick, setTick] = useState(0);
  const live = usePolling<HomeSnapshot>(
    demo ? null : "/api/home",
    POLL_MS,
    initial,
  );
  useEffect(() => {
    if (!demo) return;
    const id = setInterval(() => setTick((t) => t + 1), 2_000);
    return () => clearInterval(id);
  }, [demo]);
  const data = useMemo(
    () => (demo ? buildDemoHome(tick) : live.data),
    [demo, tick, live.data],
  );
  return { data, demo, setDemo, live };
}

export function HomeLive({ initial }: { initial: HomeSnapshot | null }) {
  const { data, demo, setDemo, live } = useHomeFeed(initial);
  const reduce = useReducedMotion();
  // one clock for relative times: the moment the figures were counted
  const now = data ? Date.parse(data.generatedAt) : 0;

  return (
    <motion.div
      initial={reduce ? false : "hidden"}
      animate="show"
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }}
      className="space-y-5"
      data-testid="home"
    >
      <Header data={data} demo={demo} setDemo={setDemo} />
      {!demo && live.error && (
        <ErrorPanel
          title={data ? "Данные не обновляются" : "Не удалось загрузить данные"}
          message={live.error}
          hint={live.hint}
          onRetry={() => void live.reload()}
        />
      )}
      {data ? (
        <>
          <StatCards data={data} now={now} />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <BestFinds data={data} />
            <Team data={data} />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <LiveFeed data={data} now={now} />
            <ProductPath data={data} />
          </div>
        </>
      ) : (
        !live.error && <BodySkeleton />
      )}
    </motion.div>
  );
}
