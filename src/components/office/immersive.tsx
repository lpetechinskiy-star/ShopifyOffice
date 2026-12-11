"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Maximize2, Minimize2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { ease } from "@/lib/motion";

/** Seconds the office takes to come in (a slight zoom and a fade). */
const ENTER = 0.8;
/** Seconds it takes to go: the sidebar slides back in at the same time. */
const LEAVE = 0.45;
const HOME = "/";

const ImmersiveContext = createContext<{ leave: () => void } | null>(null);

export function useImmersive() {
  return useContext(ImmersiveContext) ?? { leave: () => {} };
}

/**
 * The office as a full-screen layer over the app. While it is mounted the
 * sidebar is slid out (html[data-immersive], see globals.css); leaving fades
 * the office, slides the sidebar back and only then changes the route.
 */
export function ImmersiveLayer({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const reduce = useReducedMotion() ?? false;
  const [leaving, setLeaving] = useState(false);
  const left = useRef(false);

  useLayoutEffect(() => {
    const html = document.documentElement;
    html.dataset.immersive = "";
    return () => {
      delete html.dataset.immersive;
    };
  }, []);

  useEffect(() => {
    router.prefetch(HOME);
  }, [router]);

  const leave = useCallback(() => {
    if (left.current) return;
    left.current = true;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    // the sidebar starts sliding back while the office fades
    delete document.documentElement.dataset.immersive;
    setLeaving(true);
    window.setTimeout(() => router.push(HOME), reduce ? 0 : LEAVE * 1000);
  }, [router, reduce]);

  // Esc goes home, unless a panel or dialog takes it first
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.fullscreenElement) return;
      if (document.querySelector('[role="dialog"]')) return;
      leave();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [leave]);

  return (
    <ImmersiveContext.Provider value={{ leave }}>
      <motion.div
        data-testid="office-immersive"
        className="fixed inset-0 z-[45] overflow-hidden bg-[#0e0d0c]"
        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.04 }}
        animate={
          leaving
            ? { opacity: 0, scale: reduce ? 1 : 1.02 }
            : { opacity: 1, scale: 1 }
        }
        transition={{
          duration: leaving ? LEAVE : reduce ? 0.2 : ENTER,
          ease: leaving ? ease.exit : ease.out,
        }}
      >
        {children}
      </motion.div>
    </ImmersiveContext.Provider>
  );
}

/** Translucent dark control with a blur and a thin light edge. */
export const GLASS =
  "glass rounded-full text-[13px] text-foreground/90 transition-colors hover:text-foreground hover:bg-white/[0.08]";

export function BackHome() {
  const { leave } = useImmersive();
  return (
    <Link
      href={HOME}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        leave();
      }}
      data-testid="office-back"
      className={cn(GLASS, "inline-flex h-10 items-center gap-2 px-4")}
    >
      <ArrowLeft className="size-4" />
      <span className="hidden sm:inline">На главную</span>
    </Link>
  );
}

const onFullscreenChange = (cb: () => void) => {
  document.addEventListener("fullscreenchange", cb);
  return () => document.removeEventListener("fullscreenchange", cb);
};
const never = () => () => {};

export function FullscreenToggle() {
  const on = useSyncExternalStore(
    onFullscreenChange,
    () => Boolean(document.fullscreenElement),
    () => false,
  );
  const supported = useSyncExternalStore(
    never,
    () => document.fullscreenEnabled !== false,
    () => true,
  );
  if (!supported) return null;
  const Icon = on ? Minimize2 : Maximize2;
  return (
    <button
      type="button"
      onClick={() => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen().catch(() => {});
      }}
      data-testid="office-fullscreen"
      className={cn(GLASS, "inline-flex h-10 items-center gap-2 px-4")}
    >
      <Icon className="size-4" />
      <span className="hidden sm:inline">
        {on ? "Выйти из полноэкранного" : "Во весь экран"}
      </span>
    </button>
  );
}

/** Soft dark gradients at the top and bottom so the glass controls read. */
export function EdgeShades() {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 z-30 h-36 bg-gradient-to-b from-black/60 to-transparent"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-44 bg-gradient-to-t from-black/70 to-transparent"
      />
    </>
  );
}
