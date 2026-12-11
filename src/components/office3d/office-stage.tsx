"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import * as THREE from "three";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { getAgentDefinition, type AgentId } from "@/lib/agents/registry";
import { AGENT_ACTIVITY_LABEL } from "@/lib/domain/agent-status";
import type { AgentOverview, OfficeSnapshot } from "@/lib/data/types";
import { cn } from "@/lib/utils";
import { duration, ease, pop } from "@/lib/motion";
import { CAMERA } from "@/components/office3d/layout";
import {
  projectScene,
  quadTransform,
  type SceneProjection,
} from "@/components/office3d/projection";
import {
  createController,
  QUALITY,
  RETURN_KEY,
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
import { StatusDot, activityTone } from "@/components/common/status-dot";
import { ActivityBadge } from "@/components/common/status-badge";

const OfficeCanvas = dynamic(() => import("@/components/office3d/scene"), {
  ssr: false,
});

/** Below this container width the office collapses to the board and a roster. */
const WIDE_MIN = 672;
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
                className="h-full rounded-full bg-status-working"
                initial={{ width: 0 }}
                animate={{ width: `${t.progress}%` }}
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
function Plate({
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
      className={cn(
        "flex items-center gap-1.5 rounded-full border py-[3px] pr-2.5 pl-2 shadow-[0_6px_18px_-10px_rgba(0,0,0,0.9)] backdrop-blur-md transition-[border-color,background-color] duration-200",
        hovered
          ? "border-[#95bf47]/40 bg-[#1a1916]/90"
          : "border-white/[0.07] bg-[#141311]/70",
      )}
    >
      <StatusDot
        tone={completed ? "ok" : activityTone(agent.activity)}
        pulse={agent.activity === "working"}
      />
      <span className="font-display text-[11.5px] font-semibold tracking-[-0.005em] whitespace-nowrap">
        {def.name}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stage                                                               */
/* ------------------------------------------------------------------ */

export function OfficeStage({
  snapshot,
  roster = true,
}: {
  snapshot: OfficeSnapshot;
  roster?: boolean;
}) {
  const router = useRouter();
  const reduced = useReducedMotion() ?? false;
  const ctl = useMemo(() => createController(), []);
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const hits = useRef(new Map<AgentId, HTMLAnchorElement>());
  const plates = useRef(new Map<AgentId, HTMLDivElement>());
  const cards = useRef(new Map<AgentId, HTMLDivElement>());

  const [render, setRender] = useState<Render>({ mode: "pending" });
  // reduced motion, or a software renderer: still frames, no camera moves
  const still =
    reduced || (render.mode === "webgl" && render.quality.fps === 0);
  const [wide, setWide] = useState(true);
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);
  // how many people have sat down in the 3D scene (they arrive one by one)
  const [seated, setSeated] = useState(0);
  const [hovered, setHovered] = useState<AgentId | null>(null);
  const [focusing, setFocusing] = useState<AgentId | null>(null);
  const [selected, setSelected] = useState<AgentId | null>(null);
  const agents = snapshot.agents.slice(0, 6);
  const selectedAgent = agents.find((a) => a.id === selected) ?? null;

  // tasks that finished while the page was open (working → idle)
  const prev = useRef(new Map<AgentId, string>());
  const [completed, setCompleted] = useState<Set<AgentId>>(new Set());
  useEffect(() => {
    const done: AgentId[] = [];
    for (const a of snapshot.agents) {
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
  }, [snapshot.agents]);

  /** Write projected positions straight to the DOM — no React render per frame. */
  const apply = useCallback((p: SceneProjection) => {
    const order = [...p.stations].sort((a, b) => b.depth - a.depth);
    order.forEach((s, i) => {
      const hit = hits.current.get(s.id);
      if (hit) {
        hit.style.transform = `translate3d(${s.box.x}px, ${s.box.y}px, 0)`;
        hit.style.width = `${s.box.w}px`;
        hit.style.height = `${s.box.h}px`;
        hit.style.zIndex = String(10 + i);
      }
      const plate = plates.current.get(s.id);
      if (plate)
        plate.style.transform = `translate3d(${s.plate.x}px, ${s.plate.y}px, 0) translate(-50%, 0)`;
      const card = cards.current.get(s.id);
      if (card)
        card.style.transform = `translate3d(${s.head.x}px, ${s.head.y}px, 0) translate(-50%, -100%)`;
    });
    if (board.current)
      board.current.style.transform = quadTransform(BOARD_W, BOARD_H, p.board);
  }, []);

  // static projection (before WebGL is up, for the poster, and on resize)
  const staticProject = useCallback(() => {
    const el = stage.current;
    if (!el) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    const cam = new THREE.PerspectiveCamera(CAMERA.fov, w / h, 0.05, 80);
    cam.position.set(...CAMERA.position);
    cam.lookAt(...CAMERA.target);
    cam.updateProjectionMatrix();
    apply(projectScene(cam, w, h));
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
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), {
      threshold: 0.02,
    });
    io.observe(el);
    const onVis = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => {
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [staticProject]);

  const setHover = (id: AgentId | null) => {
    ctl.hover(id);
    setHovered(id);
    if (id) router.prefetch(`/agents/${id}`);
  };

  /** A click on an agent opens the side panel; modified clicks keep the link. */
  const select = (e: MouseEvent<HTMLElement>, id: AgentId) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    setHovered(null);
    // the camera leans towards the chosen desk while its panel is open
    ctl.hover(id);
    setSelected(id);
    router.prefetch(`/agents/${id}`);
  };

  const closePanel = () => {
    setSelected(null);
    ctl.hover(null);
  };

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

  return (
    <section
      ref={section}
      aria-label="Офис"
      data-testid="ai-office"
      data-render={render.mode === "webgl" ? render.quality.tier : render.mode}
      data-people={showCanvas ? seated : undefined}
      className="@container relative overflow-hidden rounded-[22px] border border-white/[0.06] bg-[#0e0d0c] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]"
    >
      <div
        ref={stage}
        className={cn("relative w-full", !wide && "hidden")}
        style={{ aspectRatio: `${ASPECT} / 1` }}
      >
        {/* rendered still: loading state and the no-WebGL fallback */}
        <motion.div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url(/office/poster.webp)" }}
          initial={false}
          animate={{ opacity: showCanvas && ready ? 0 : 1 }}
          transition={{ duration: duration.slow, ease: ease.out }}
          aria-hidden
        />
        {showCanvas && (
          <div className="absolute inset-0">
            <OfficeCanvas
              snapshot={snapshot}
              ctl={ctl}
              quality={render.quality}
              reduced={still}
              active={visible}
              onReady={() => setReady(true)}
              onPeople={setSeated}
            />
          </div>
        )}

        {/* Command Board mapped onto the wall screen */}
        <div
          ref={board}
          className="absolute top-0 left-0 origin-top-left"
          style={{ width: BOARD_W, height: BOARD_H }}
        >
          <CommandBoard
            data={snapshot.screen}
            generatedAt={snapshot.generatedAt}
            demo={snapshot.demo}
          />
        </div>

        {/* interactive layer */}
        <motion.div
          className="absolute inset-0"
          animate={{ opacity: focusing ? 0 : 1 }}
          transition={{ duration: duration.fast, ease: ease.exit }}
        >
          {agents.map((agent) => {
            const def = getAgentDefinition(agent.id);
            if (!def) return null;
            return (
              <Link
                key={agent.id}
                ref={(el) => {
                  if (el) hits.current.set(agent.id, el);
                  else hits.current.delete(agent.id);
                }}
                href={`/agents/${agent.id}`}
                data-testid={`workstation-${agent.id}`}
                data-activity={agent.activity}
                aria-label={`${def.name}, ${def.role} — ${AGENT_ACTIVITY_LABEL[agent.activity]}. Показать подробности`}
                aria-haspopup="dialog"
                onMouseEnter={() => setHover(agent.id)}
                onMouseLeave={() => hovered === agent.id && setHover(null)}
                onFocus={() => setHover(agent.id)}
                onBlur={() => setHover(null)}
                onClick={(e) => select(e, agent.id)}
                className="absolute top-0 left-0 rounded-[18px] outline-none focus-visible:ring-2 focus-visible:ring-[#95bf47]/60"
              />
            );
          })}
          {agents.map((agent) => (
            <div
              key={`p-${agent.id}`}
              ref={(el) => {
                if (el) plates.current.set(agent.id, el);
                else plates.current.delete(agent.id);
              }}
              // a nearer desk's hit area can overlap a farther agent's name: the
              // name sits above every hit area, so clicking it opens that agent
              onClick={(e) => select(e, agent.id)}
              onMouseEnter={() => setHover(agent.id)}
              onMouseLeave={() => hovered === agent.id && setHover(null)}
              className="absolute top-0 left-0 z-30 cursor-pointer"
            >
              <Plate
                agent={agent}
                hovered={hovered === agent.id}
                completed={completed.has(agent.id)}
              />
            </div>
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
        <div className="space-y-3 p-3">
          <div className="overflow-hidden rounded-[12px]">
            <CommandBoard
              data={snapshot.screen}
              generatedAt={snapshot.generatedAt}
              demo={snapshot.demo}
              compact
            />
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

      <AgentSheet
        agent={selectedAgent}
        demo={snapshot.demo}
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
}
