"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getAgentDefinition, type AgentId } from "@/lib/agents/registry";
import { AGENT_ACTIVITY_LABEL } from "@/lib/domain/agent-status";
import type { AgentOverview } from "@/lib/data/types";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/store";
import { duration, ease, pop } from "@/lib/motion";
import { CAMERA } from "@/components/office3d/layout";
import {
  fitFov,
  lookAtCamera,
  projectScene,
  quadTransform,
  type SceneProjection,
} from "@/components/office3d/projection";
import {
  createController,
  QUALITY,
  RETURN_KEY,
  type OfficeStore,
  type QualityTier,
  type SceneQuality,
} from "@/components/office3d/controller";
import {
  BOARD_H,
  BOARD_W,
  CommandBoard,
} from "@/components/office3d/command-board";
import { AgentPortrait } from "@/components/office3d/agent-portrait";
import { AgentSheet } from "@/components/office3d/agent-sheet";
import { OFFICE_POSTER, POSTER_ASPECT } from "@/components/office/poster";
import { StatusDot, activityTone } from "@/components/common/status-dot";
import { ActivityBadge } from "@/components/common/status-badge";

const OfficeCanvas = dynamic(() => import("@/components/office3d/scene"), {
  ssr: false,
});

/** Below this container width the office collapses to the board and a roster. */
const WIDE_MIN = 672;
/** Seconds the scene takes to appear over the poster. */
const FADE_IN = 0.4;
const ASPECT = 2;

export function statusLine(agent: AgentOverview, fallback: string): string {
  switch (agent.activity) {
    case "working":
      return (
        agent.activeTask?.currentStep ??
        agent.activeTask?.title ??
        "Выполняет задачу"
      );
    case "queued":
      return `В очереди: ${agent.queuedCount}`;
    case "waiting_approval":
      return "Ждёт вашего решения";
    case "error":
      return "Задача завершилась ошибкой";
    case "disabled":
      return "Отключён";
    default:
      return fallback;
  }
}

/** Remember which desk was opened so the camera can ease back out on return. */
function rememberReturn(id: AgentId) {
  sessionStorage.setItem(RETURN_KEY, JSON.stringify({ id, at: Date.now() }));
}

/* ------------------------------------------------------------------ */
/* Capability detection                                                */
/* ------------------------------------------------------------------ */

type Render =
  | { mode: "pending" }
  | { mode: "poster" }
  | { mode: "webgl"; quality: SceneQuality };

function detectRender(): Render {
  const forced = new URLSearchParams(window.location.search).get("office");
  if (forced === "poster") return { mode: "poster" };
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    if (!gl) return { mode: "poster" };
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = info
      ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
      : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    if (forced === "high" || forced === "balanced" || forced === "low")
      return { mode: "webgl", quality: QUALITY[forced] };
    const software =
      /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
    const nav = navigator as Navigator & { deviceMemory?: number };
    const modest =
      (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
    // Without a GPU the first shader compile blocks the page for seconds:
    // show the rendered still with the live overlay instead.
    if (software) return { mode: "poster" };
    const tier: QualityTier = modest ? "balanced" : "high";
    return { mode: "webgl", quality: QUALITY[tier] };
  } catch {
    return { mode: "poster" };
  }
}

/* ------------------------------------------------------------------ */
/* Overlay pieces                                                      */
/* ------------------------------------------------------------------ */

function HoverCard({ agent }: { agent: AgentOverview }) {
  const def = getAgentDefinition(agent.id)!;
  const t = agent.activeTask;
  return (
    <div className="w-[276px] rounded-[14px] border border-white/[0.08] bg-[#161412]/92 p-3.5 text-left shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <AgentPortrait id={agent.id} className="size-11" />
        <div className="min-w-0 flex-1">
          <div className="font-display text-[15px] leading-tight font-semibold tracking-[-0.01em]">
            {def.name}
          </div>
          <div className="truncate text-[12px] text-muted-foreground">
            {def.role}
          </div>
        </div>
        <ActivityBadge activity={agent.activity} />
      </div>
      {t ? (
        <div className="mt-3 rounded-[10px] border border-white/[0.05] bg-white/[0.03] p-2.5">
          <div className="truncate text-[12.5px] font-medium">{t.title}</div>
          {t.currentStep && (
            <div className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
              {t.currentStep}
            </div>
          )}
          <div className="mt-2 flex items-center gap-2">
            <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div
                className="h-full origin-left rounded-full bg-status-working"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: t.progress / 100 }}
                transition={{ duration: duration.slow, ease: ease.out }}
              />
            </div>
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              {t.progress}%
            </span>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-[12px] leading-snug text-muted-foreground">
          {agent.activity === "idle"
            ? `Свободен. ${def.tagline}.`
            : statusLine(agent, def.tagline)}
        </p>
      )}
      <div className="mt-3 flex items-center justify-between text-[11.5px] text-muted-foreground">
        <span>
          Очередь{" "}
          <b className="font-medium text-foreground tabular-nums">
            {agent.queuedCount}
          </b>
          {agent.pendingApprovals > 0 && (
            <>
              {" · "}решения{" "}
              <b className="font-medium text-status-approval tabular-nums">
                {agent.pendingApprovals}
              </b>
            </>
          )}
        </span>
        <span className="inline-flex items-center gap-0.5 text-foreground">
          Подробнее <ArrowUpRight className="size-3" />
        </span>
      </div>
    </div>
  );
}

/** Compact name tag over a desk: a status dot and the name, nothing more. */
const Plate = memo(function Plate({
  agent,
  hovered,
  completed,
}: {
  agent: AgentOverview;
  hovered: boolean;
  completed: boolean;
}) {
  const def = getAgentDefinition(agent.id)!;
  return (
    <div
      data-testid={`plate-${agent.id}`}
      title={
        completed ? "Задача завершена" : AGENT_ACTIVITY_LABEL[agent.activity]
      }
      // no backdrop blur: over a canvas that redraws every frame it would be
      // re-blurred every frame; the hover state fades in by opacity only
      className="relative flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-[#141311]/85 py-[3px] pr-2.5 pl-2 shadow-[0_6px_18px_-10px_rgba(0,0,0,0.9)]"
    >
      <span
        aria-hidden
        className={cn(
          "absolute -inset-px rounded-full border border-[#95bf47]/40 bg-[#1a1916] transition-opacity duration-200",
          hovered ? "opacity-100" : "opacity-0",
        )}
      />
      <StatusDot
        className="relative"
        tone={completed ? "ok" : activityTone(agent.activity)}
        pulse={agent.activity === "working"}
      />
      <span className="relative font-display text-[11.5px] font-semibold tracking-[-0.005em] whitespace-nowrap">
        {def.name}
      </span>
    </div>
  );
});

/** Click target over a desk (its projected bounds), the agent's link. */
const AgentHit = memo(function AgentHit({
  agent,
  hovered,
  refs,
  onHover,
  onSelect,
}: {
  agent: AgentOverview;
  hovered: boolean;
  refs: Map<AgentId, HTMLAnchorElement>;
  onHover: (id: AgentId | null) => void;
  onSelect: (e: MouseEvent<HTMLElement>, id: AgentId) => void;
}) {
  const def = getAgentDefinition(agent.id);
  if (!def) return null;
  return (
    <Link
      ref={(el) => {
        if (el) refs.set(agent.id, el);
        else refs.delete(agent.id);
      }}
      href={`/agents/${agent.id}`}
      data-testid={`workstation-${agent.id}`}
      data-activity={agent.activity}
      aria-label={`${def.name}, ${def.role} — ${AGENT_ACTIVITY_LABEL[agent.activity]}. Показать подробности`}
      aria-haspopup="dialog"
      onMouseEnter={() => onHover(agent.id)}
      onMouseLeave={() => hovered && onHover(null)}
      onFocus={() => onHover(agent.id)}
      onBlur={() => onHover(null)}
      onClick={(e) => onSelect(e, agent.id)}
      className="absolute top-0 left-0 rounded-[18px] outline-none focus-visible:ring-2 focus-visible:ring-[#95bf47]/60"
    />
  );
});

/**
 * The agent's name over the desk. A nearer desk's hit area can overlap a
 * farther agent's name: the name sits above every hit area, so clicking it
 * opens that agent.
 */
const AgentPlate = memo(function AgentPlate({
  agent,
  hovered,
  completed,
  refs,
  onHover,
  onSelect,
}: {
  agent: AgentOverview;
  hovered: boolean;
  completed: boolean;
  refs: Map<AgentId, HTMLDivElement>;
  onHover: (id: AgentId | null) => void;
  onSelect: (e: MouseEvent<HTMLElement>, id: AgentId) => void;
}) {
  return (
    <div
      ref={(el) => {
        if (el) refs.set(agent.id, el);
        else refs.delete(agent.id);
      }}
      onClick={(e) => onSelect(e, agent.id)}
      onMouseEnter={() => onHover(agent.id)}
      onMouseLeave={() => hovered && onHover(null)}
      className="absolute top-0 left-0 z-30 cursor-pointer"
    >
      <Plate agent={agent} hovered={hovered} completed={completed} />
    </div>
  );
});

/** The Command Board, subscribed to the board's part of the snapshot only. */
function LiveBoard({
  store,
  compact = false,
}: {
  store: OfficeStore;
  compact?: boolean;
}) {
  const screen = useStore(store, (s) => s?.screen);
  const demo = useStore(store, (s) => s?.demo ?? false);
  // the board's clock ticks on its own; it only needs a start time
  const [at] = useState(() => store.get()?.generatedAt ?? "");
  if (!screen) return null;
  return (
    <CommandBoard
      data={screen}
      generatedAt={at}
      demo={demo}
      compact={compact}
    />
  );
}

const NO_AGENTS: AgentOverview[] = [];

/** What a full-screen page draws over the office can do with it. */
export interface OfficeOverlayApi {
  agents: AgentOverview[];
  selected: AgentId | null;
  /** opens the agent's side panel, as a click on their desk does */
  open: (id: AgentId) => void;
}

/* ------------------------------------------------------------------ */
/* Stage                                                               */
/* ------------------------------------------------------------------ */

/**
 * The office: the 3D scene (or its poster) with the live DOM overlay. It
 * reads the snapshot from a store: a poll that changes nothing re-renders
 * nothing here, and a change re-renders only the parts that show it.
 */
export const OfficeStage = memo(function OfficeStage({
  store,
  roster = true,
  fullscreen = false,
  overlay,
}: {
  store: OfficeStore;
  roster?: boolean;
  /** fill the parent (a full-screen page) instead of a 2:1 card */
  fullscreen?: boolean;
  overlay?: (api: OfficeOverlayApi) => ReactNode;
}) {
  const router = useRouter();
  const reduced = useReducedMotion() ?? false;
  const ctl = useMemo(() => createController(), []);
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  // element registries (stable Maps the memoised overlay parts write into)
  const [hits] = useState(() => new Map<AgentId, HTMLAnchorElement>());
  const [plates] = useState(() => new Map<AgentId, HTMLDivElement>());
  const cards = useRef(new Map<AgentId, HTMLDivElement>());

  const [render, setRender] = useState<Render>({ mode: "pending" });
  // reduced motion, or a software renderer: still frames, no camera moves
  const still =
    reduced || (render.mode === "webgl" && render.quality.fps === 0);
  const [wide, setWide] = useState(true);
  // drawn only while on screen and in the foreground tab
  const [onScreen, setOnScreen] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const visible = onScreen && pageVisible;
  const [ready, setReady] = useState(false);
  // how many people have sat down in the 3D scene (they arrive one by one)
  const [seated, setSeated] = useState(0);
  const [hovered, setHovered] = useState<AgentId | null>(null);
  const [focusing, setFocusing] = useState<AgentId | null>(null);
  const [selected, setSelected] = useState<AgentId | null>(null);
  const allAgents = useStore(store, (s) => s?.agents ?? NO_AGENTS);
  const demo = useStore(store, (s) => s?.demo ?? false);
  const agents = useMemo(() => allAgents.slice(0, 6), [allAgents]);
  const selectedAgent = agents.find((a) => a.id === selected) ?? null;

  // tasks that finished while the page was open (working → idle)
  const prev = useRef(new Map<AgentId, string>());
  const [completed, setCompleted] = useState<Set<AgentId>>(new Set());
  useEffect(() => {
    const done: AgentId[] = [];
    for (const a of agents) {
      if (prev.current.get(a.id) === "working" && a.activity === "idle")
        done.push(a.id);
      prev.current.set(a.id, a.activity);
    }
    if (!done.length) return;
    const show = setTimeout(
      () => setCompleted((s) => new Set([...s, ...done])),
      0,
    );
    const hide = setTimeout(
      () =>
        setCompleted((s) => new Set([...s].filter((id) => !done.includes(id)))),
      4500,
    );
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [agents]);

  /** Write projected positions straight to the DOM — no React render per frame. */
  const apply = useCallback(
    (p: SceneProjection) => {
      const order = [...p.stations].sort((a, b) => b.depth - a.depth);
      order.forEach((s, i) => {
        const hit = hits.get(s.id);
        if (hit) {
          hit.style.transform = `translate3d(${s.box.x}px, ${s.box.y}px, 0)`;
          hit.style.width = `${s.box.w}px`;
          hit.style.height = `${s.box.h}px`;
          hit.style.zIndex = String(10 + i);
        }
        const plate = plates.get(s.id);
        if (plate)
          plate.style.transform = `translate3d(${s.plate.x}px, ${s.plate.y}px, 0) translate(-50%, 0)`;
        const card = cards.current.get(s.id);
        if (card)
          card.style.transform = `translate3d(${s.head.x}px, ${s.head.y}px, 0) translate(-50%, -100%)`;
      });
      if (board.current)
        board.current.style.transform = quadTransform(
          BOARD_W,
          BOARD_H,
          p.board,
        );
    },
    [hits, plates],
  );

  // static projection (before WebGL is up, for the poster, and on resize)
  const staticProject = useCallback(() => {
    const el = stage.current;
    if (!el) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    apply(
      projectScene(
        lookAtCamera(
          CAMERA.position,
          CAMERA.target,
          fitFov(CAMERA.fov, w / h),
          w / h,
        ),
        w,
        h,
      ),
    );
  }, [apply]);

  useLayoutEffect(() => {
    ctl.setSink(apply);
    staticProject();
    return () => ctl.setSink(null);
  }, [ctl, apply, staticProject]);

  useEffect(() => {
    // capability check runs once on the client
    const r = detectRender();
    const raw = sessionStorage.getItem(RETURN_KEY);
    if (raw) {
      sessionStorage.removeItem(RETURN_KEY);
      try {
        const { id, at } = JSON.parse(raw) as { id: AgentId; at: number };
        if (Date.now() - at < 120_000) ctl.returnTo(id);
      } catch {}
    }
    const id = requestAnimationFrame(() => setRender(r));
    return () => cancelAnimationFrame(id);
  }, [ctl]);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setWide(el.clientWidth >= WIDE_MIN);
      staticProject();
    });
    ro.observe(el);
    const io = new IntersectionObserver(
      ([e]) => setOnScreen(e.isIntersecting),
      { threshold: 0.02 },
    );
    io.observe(el);
    const onVis = () => setPageVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => {
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [staticProject]);

  const setHover = useCallback(
    (id: AgentId | null) => {
      ctl.hover(id);
      setHovered(id);
      if (id) router.prefetch(`/agents/${id}`);
    },
    [ctl, router],
  );

  /** Back to everyone: the panel closes and the camera eases out (~0.8 s). */
  const closePanel = useCallback(() => {
    setSelected(null);
    ctl.zoomTo(null);
  }, [ctl]);

  const openAgent = useCallback(
    (id: AgentId) => {
      // the same agent again: back to the whole office
      if (selected === id) return closePanel();
      setHovered(null);
      // the camera moves in on the chosen desk while its panel is open
      ctl.zoomTo(id);
      setSelected(id);
      router.prefetch(`/agents/${id}`);
    },
    [ctl, router, selected, closePanel],
  );

  // Esc while zoomed in returns to everyone (and not home: the immersive
  // page skips a handled Escape); in the overview it goes home as before
  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      closePanel();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [selected, closePanel]);

  /** A click on an agent opens the side panel; modified clicks keep the link. */
  const select = useCallback(
    (e: MouseEvent<HTMLElement>, id: AgentId) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      openAgent(id);
    },
    [openAgent],
  );
  const onReady = useCallback(() => setReady(true), []);

  /** «Открыть профиль»: fly to the desk, then open the agent's page. */
  const open = (e: MouseEvent<HTMLAnchorElement>, id: AgentId) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const href = `/agents/${id}`;
    rememberReturn(id);
    setSelected(null);
    setHover(null);
    if (still || render.mode !== "webgl" || !ready) return; // plain navigation
    e.preventDefault();
    setFocusing(id);
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      router.push(href);
    };
    ctl.focusOn(id, go);
    window.setTimeout(go, 1100);
  };

  const showCanvas = render.mode === "webgl" && wide;
  // once the scene has faded in, the poster under it is hidden for good: it
  // must never show through the canvas
  const posterGone =
    showCanvas && ready
      ? {
          visibility: "hidden" as const,
          transition: `visibility 0s ${FADE_IN}s`,
        }
      : undefined;

  return (
    <section
      ref={section}
      aria-label="Офис"
      data-testid="ai-office"
      data-render={render.mode === "webgl" ? render.quality.tier : render.mode}
      data-people={showCanvas ? seated : undefined}
      className={cn(
        "@container overflow-hidden bg-[#0e0d0c]",
        fullscreen
          ? "absolute inset-0"
          : "relative rounded-[22px] border border-white/[0.06] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]",
      )}
    >
      <div
        ref={stage}
        // a click on the empty office (not on a person, plate or control)
        // while zoomed in goes back to everyone
        onClick={(e) => {
          if (!selected) return;
          if ((e.target as HTMLElement).closest("a, button, [role=dialog]"))
            return;
          closePanel();
        }}
        className={cn(
          fullscreen ? "absolute inset-0" : "relative w-full",
          !wide && "hidden",
        )}
        style={fullscreen ? undefined : { aspectRatio: `${ASPECT} / 1` }}
      >
        {fullscreen && (
          // fills the bands above and below the poster on tall screens
          // eslint-disable-next-line @next/next/no-img-element -- decorative
          <img
            src={OFFICE_POSTER}
            alt=""
            aria-hidden
            decoding="async"
            className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl"
            style={posterGone}
          />
        )}
        {/* rendered still: shown at once, the loading state and the no-WebGL
            fallback. The scene fades in over it once its room is drawn, so
            there is never an empty (black) canvas on screen. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- a plain,
            high-priority image is the page's LCP; next/image adds nothing */}
        <img
          src={OFFICE_POSTER}
          alt=""
          aria-hidden
          fetchPriority="high"
          decoding="async"
          className={cn(
            "absolute object-cover",
            fullscreen
              ? // full width, centred: the frame the camera keeps (fitFov)
                "top-1/2 left-0 min-h-full w-full -translate-y-1/2"
              : "inset-0 h-full w-full",
          )}
          style={{
            ...(fullscreen ? { aspectRatio: `${POSTER_ASPECT} / 1` } : null),
            ...posterGone,
          }}
        />
        {showCanvas && (
          <motion.div
            className="absolute inset-0"
            initial={false}
            animate={{ opacity: ready ? 1 : 0 }}
            transition={{ duration: FADE_IN, ease: ease.out }}
          >
            <OfficeCanvas
              store={store}
              ctl={ctl}
              quality={render.quality}
              reduced={still}
              active={visible}
              onReady={onReady}
              onPeople={setSeated}
            />
          </motion.div>
        )}

        {/* Command Board mapped onto the wall screen */}
        <div
          ref={board}
          className="absolute top-0 left-0 origin-top-left"
          style={{ width: BOARD_W, height: BOARD_H }}
        >
          <LiveBoard store={store} />
        </div>

        {/* interactive layer */}
        <motion.div
          className="absolute inset-0"
          animate={{ opacity: focusing ? 0 : 1 }}
          transition={{ duration: duration.fast, ease: ease.exit }}
        >
          {agents.map((agent) => (
            <AgentHit
              key={agent.id}
              agent={agent}
              hovered={hovered === agent.id}
              refs={hits}
              onHover={setHover}
              onSelect={select}
            />
          ))}
          {agents.map((agent) => (
            <AgentPlate
              key={`p-${agent.id}`}
              agent={agent}
              hovered={hovered === agent.id}
              completed={completed.has(agent.id)}
              refs={plates}
              onHover={setHover}
              onSelect={select}
            />
          ))}
          {agents.map((agent) => (
            <div
              key={`c-${agent.id}`}
              ref={(el) => {
                if (el) cards.current.set(agent.id, el);
                else cards.current.delete(agent.id);
              }}
              className="pointer-events-none absolute top-0 left-0 z-40"
            >
              <AnimatePresence>
                {hovered === agent.id && !focusing && !selected && (
                  <motion.div
                    variants={pop}
                    initial={reduced ? false : "hidden"}
                    animate="show"
                    exit="exit"
                    className="pb-3"
                  >
                    <HoverCard agent={agent} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </motion.div>
      </div>

      {/* narrow containers: the board plus a roster */}
      {!wide && (
        <div
          className={cn(
            "space-y-3 p-3",
            fullscreen && "absolute inset-0 overflow-y-auto pt-20 pb-32",
          )}
        >
          <div className="overflow-hidden rounded-[12px]">
            <LiveBoard store={store} compact />
          </div>
          {roster && (
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {agents.map((agent) => {
                const def = getAgentDefinition(agent.id)!;
                return (
                  <li key={agent.id}>
                    <Link
                      href={`/agents/${agent.id}`}
                      onClick={(e) => select(e, agent.id)}
                      aria-haspopup="dialog"
                      className="flex items-center gap-3 rounded-[12px] border border-white/[0.06] bg-white/[0.02] px-2.5 py-2 transition-colors hover:bg-white/[0.05]"
                    >
                      <AgentPortrait id={agent.id} className="size-9" />
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-[13.5px] font-semibold">
                          {def.name}
                        </div>
                        <div className="truncate text-[12px] text-muted-foreground">
                          {statusLine(agent, def.role)}
                        </div>
                      </div>
                      <ActivityBadge activity={agent.activity} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {overlay?.({ agents, selected, open: openAgent })}

      {/* back to the whole office, under «На главную» while zoomed in */}
      <AnimatePresence>
        {selected && !focusing && (
          <motion.button
            key="all"
            type="button"
            onClick={closePanel}
            initial={reduced ? false : { opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: duration.fast, ease: ease.out }}
            data-testid="office-all"
            className={cn(
              "glass absolute z-50 inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] text-foreground/90 transition-colors hover:bg-white/[0.08] hover:text-foreground",
              fullscreen
                ? "top-[60px] left-3 sm:top-[68px] sm:left-4"
                : "top-3 left-3",
            )}
          >
            <ArrowLeft className="size-4" />
            Все сотрудники
          </motion.button>
        )}
      </AnimatePresence>

      <AgentSheet
        agent={selectedAgent}
        demo={demo}
        statusText={(a) =>
          a.activity === "idle"
            ? `Свободен. ${getAgentDefinition(a.id)?.tagline ?? ""}.`
            : statusLine(a, getAgentDefinition(a.id)?.tagline ?? "")
        }
        onClose={closePanel}
        onOpenProfile={(e) => selectedAgent && open(e, selectedAgent.id)}
      />
    </section>
  );
});
