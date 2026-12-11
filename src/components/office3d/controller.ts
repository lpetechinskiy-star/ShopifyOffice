import type { AgentId } from "@/lib/agents/registry";
import type { SceneProjection } from "@/components/office3d/projection";
import type { OfficeSnapshot } from "@/lib/data/types";
import type { Store } from "@/lib/store";

/** The live office snapshot, shared by the overlay and the 3D scene. */
export type OfficeStore = Store<OfficeSnapshot | null>;

/**
 * Mutable bridge between the DOM overlay and the WebGL scene. Hover and
 * focus are written by the overlay and read every frame by the camera rig,
 * which never re-renders React for camera motion.
 */
export class OfficeController {
  hovered: AgentId | null = null;
  focus: AgentId | null = null;
  /** Start the camera at this agent's framing and ease home (return transition). */
  private returnFrom: AgentId | null = null;
  private arrive: (() => void) | null = null;
  private sinkFn: ((p: SceneProjection) => void) | null = null;

  hover(id: AgentId | null) {
    this.hovered = id;
  }

  /** Dolly towards an agent; `onArrive` fires once the camera has settled. */
  focusOn(id: AgentId, onArrive: () => void) {
    this.hovered = null;
    this.focus = id;
    this.arrive = onArrive;
  }

  arrived() {
    this.arrive?.();
  }

  returnTo(id: AgentId | null) {
    this.returnFrom = id;
  }

  takeReturn() {
    const id = this.returnFrom;
    this.returnFrom = null;
    return id;
  }

  setSink(fn: ((p: SceneProjection) => void) | null) {
    this.sinkFn = fn;
  }

  get hasSink() {
    return this.sinkFn !== null;
  }

  emit(p: SceneProjection) {
    this.sinkFn?.(p);
  }
}

export function createController() {
  return new OfficeController();
}

export type QualityTier = "high" | "balanced" | "low";

export interface SceneQuality {
  tier: QualityTier;
  dpr: [number, number];
  effects: boolean;
  shadows: boolean;
  reflections: boolean;
  /** Animation frame cap; 0 = still frames redrawn only on state changes. */
  fps: number;
}

export const QUALITY: Record<QualityTier, SceneQuality> = {
  high: {
    tier: "high",
    // the screen's own pixel ratio (the canvas clamps to devicePixelRatio),
    // 2 on a Retina display; lowered only when the frame rate drops
    dpr: [1, 2],
    effects: true,
    shadows: true,
    reflections: true,
    // smooth motion on a capable GPU; PerformanceMonitor lowers dpr first
    fps: 60,
  },
  balanced: {
    tier: "balanced",
    dpr: [1, 1.25],
    effects: true,
    shadows: true,
    reflections: false,
    fps: 30,
  },
  low: {
    tier: "low",
    dpr: [0.75, 0.75],
    effects: false,
    shadows: false,
    reflections: false,
    // software rendering: still frames, redrawn only when a status changes
    fps: 0,
  },
};

/** Session key used to play the camera back out after visiting an agent. */
export const RETURN_KEY = "office:return";
