"use client";

import {
  Suspense,
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import {
  Bloom,
  EffectComposer,
  N8AO,
  Noise,
  SMAA,
  ToneMapping,
  Vignette,
} from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import { Grade } from "@/components/office3d/grade";
import {
  AGENTS,
  getAgentDefinition,
  type AgentId,
} from "@/lib/agents/registry";
import type { AgentActivity } from "@/lib/domain/agent-status";
import { useStore } from "@/lib/store";
import {
  CAMERA,
  STATIONS,
  focusFraming,
  zoomFraming,
  type StationLayout,
} from "@/components/office3d/layout";
import { onTextureLoaded } from "@/components/office3d/pbr";
import { Room } from "@/components/office3d/environment";
import { NOT_REFLECTED } from "@/components/office3d/fixtures";
import { Lighting } from "@/components/office3d/lighting";
import { SunBeam, WallClock } from "@/components/office3d/atmosphere";
import {
  Station,
  useStationMaterials,
  type StationMaterials,
} from "@/components/office3d/station";
import { Character, poseFor } from "@/components/office3d/characters";
import {
  SCREEN_KIND,
  paintScreen,
  screenLevel,
} from "@/components/office3d/screens";
import { fitFov, projectScene } from "@/components/office3d/projection";
import { trackRenderer } from "@/components/office3d/renderer-release";
import { StaticMerge } from "@/components/office3d/static-merge";
import {
  QUALITY,
  type OfficeController,
  type OfficeStore,
  type SceneQuality,
} from "@/components/office3d/controller";

/* ------------------------------------------------------------------ */
/* Station + character, lit by the agent's real state                  */
/* ------------------------------------------------------------------ */

const SCREEN_IDLE = new THREE.Color("#141c1c");
const SCREEN_ERROR = new THREE.Color("#4a1d1a");
const SCREEN_OFF = new THREE.Color("#050506");
const MARK_ON = new THREE.Color("#95bf47").multiplyScalar(1.15);
const MARK_DIM = new THREE.Color("#3a3d40");
const WHITE = new THREE.Color("#ffffff");

function paintScreens(
  mats: StationMaterials,
  activity: AgentActivity | undefined,
  accent: string,
) {
  const glow = new THREE.Color(accent).lerp(WHITE, 0.35);
  mats.monitor.color.setScalar(screenLevel(activity));
  switch (activity) {
    case "working":
      mats.screen.color.copy(glow).multiplyScalar(1.25);
      mats.mark.color.copy(MARK_ON);
      break;
    case "queued":
    case "waiting_approval":
      mats.screen.color.copy(glow).multiplyScalar(0.45);
      mats.mark.color.copy(MARK_DIM);
      break;
    case "error":
      mats.screen.color.copy(SCREEN_ERROR);
      mats.mark.color.copy(MARK_DIM);
      break;
    case "disabled":
      mats.screen.color.copy(SCREEN_OFF);
      mats.mark.color.copy(SCREEN_OFF);
      break;
    default:
      mats.screen.color.copy(SCREEN_IDLE);
      mats.mark.color.copy(MARK_DIM);
  }
}

/** Seconds between monitor refreshes while a task runs. */
const SCREEN_REFRESH = 2.4;

function StationNode({
  layout,
  store,
  index,
  reduced,
  present,
  onArrive,
}: {
  layout: StationLayout;
  store: OfficeStore;
  index: number;
  reduced: boolean;
  /** Whether this desk's person may load yet (they arrive one by one). */
  present: boolean;
  onArrive: (index: number) => void;
}) {
  const def = getAgentDefinition(layout.id) ?? AGENTS[index];
  // this desk re-renders only when its own agent's activity changes
  const activity = useStore(
    store,
    (s) => s?.agents.find((a) => a.id === layout.id)?.activity,
  );
  const mats = useStationMaterials();
  const invalidate = useThree((s) => s.invalidate);

  // "completed" is a real transition: a running task just finished
  const prev = useRef(activity);
  const [justCompleted, setJustCompleted] = useState(false);
  useEffect(() => {
    const was = prev.current;
    prev.current = activity;
    if (was === "working" && activity === "idle") {
      setJustCompleted(true);
      const t = setTimeout(() => setJustCompleted(false), 4500);
      return () => clearTimeout(t);
    }
    setJustCompleted(false);
  }, [activity]);

  useEffect(() => {
    paintScreens(mats, activity, def.appearance.accent);
    invalidate();
  }, [mats, activity, def.appearance.accent, invalidate]);

  // the monitor shows the role's kind of work; it moves on only while working
  const kind = SCREEN_KIND[layout.id];
  const working = activity === "working" && !reduced;
  useEffect(() => {
    const display = mats.display;
    if (!display) return;
    let frame = index * 17;
    paintScreen(display, kind, def.appearance.accent, activity, frame);
    invalidate();
    if (!working) return;
    const id = setInterval(() => {
      frame += 1;
      paintScreen(display, kind, def.appearance.accent, activity, frame);
      invalidate();
    }, SCREEN_REFRESH * 1000);
    return () => clearInterval(id);
  }, [mats, kind, def.appearance.accent, activity, working, index, invalidate]);

  const seat = useRef<THREE.Group>(null);
  const swivel = useCallback((angle: number) => {
    if (seat.current) seat.current.rotation.y = angle;
  }, []);
  const neighbour =
    layout.x < -0.5 ? 1 : layout.x > 0.5 ? -1 : index % 2 ? 1 : -1;
  const arrive = useCallback(() => onArrive(index), [onArrive, index]);

  return (
    <Station
      layout={layout}
      mats={mats}
      active={activity === "working"}
      chairColor="#2a2522"
      seatRef={seat}
      seated={
        present && (
          <group position={[0, 0, 0.12]}>
            <Character
              id={layout.id}
              pose={poseFor(activity, justCompleted)}
              seed={index + 1}
              reducedMotion={reduced}
              onSwivel={swivel}
              neighbour={neighbour}
              mug
              onArrive={arrive}
            />
          </group>
        )
      }
    />
  );
}

/* ------------------------------------------------------------------ */
/* Camera rig: hover lean, focus dolly, return transition              */
/* ------------------------------------------------------------------ */

export interface SceneView {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

const HOME_POS = new THREE.Vector3(...CAMERA.position);
const viewProj = new THREE.Matrix4();
const HOME_TGT = new THREE.Vector3(...CAMERA.target);

function CameraRig({
  ctl,
  reduced,
  view,
}: {
  ctl: OfficeController;
  reduced: boolean;
  view?: SceneView;
}) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const rig = useRef({
    pos: new THREE.Vector3(),
    tgt: new THREE.Vector3(),
    wantPos: new THREE.Vector3(),
    wantTgt: new THREE.Vector3(),
    init: false,
    arrived: false,
    lastW: 0,
    lastH: 0,
    lastKey: "",
    lastZoom: null as AgentId | null,
    fastUntil: 0,
  });
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    ctl.setWake(invalidate);
    return () => ctl.setWake(null);
  }, [ctl, invalidate]);

  useFrame((frame, rawDt) => {
    const r = rig.current;
    const dt = Math.min(rawDt, 0.1);
    if (view) {
      r.wantPos.set(...view.position);
      r.wantTgt.set(...view.target);
    } else if (ctl.focus) {
      const s = STATIONS.find((x) => x.id === ctl.focus)!;
      const f = focusFraming(s);
      r.wantPos.set(...f.position);
      r.wantTgt.set(...f.target);
    } else if (ctl.zoom) {
      const s = STATIONS.find((x) => x.id === ctl.zoom)!;
      const f = zoomFraming(s);
      r.wantPos.set(...f.position);
      r.wantTgt.set(...f.target);
    } else {
      r.wantPos.copy(HOME_POS);
      r.wantTgt.copy(HOME_TGT);
      const h = ctl.hovered && STATIONS.find((x) => x.id === ctl.hovered);
      if (h && !reduced) {
        // a slight lean towards the hovered desk, like a camera operator noticing
        r.wantTgt.x += (h.x - r.wantTgt.x) * 0.1;
        r.wantTgt.z += (h.z - r.wantTgt.z) * 0.06;
        r.wantPos.x += h.x * 0.05;
        r.wantPos.z -= 0.18;
      }
    }

    if (!r.init) {
      r.init = true;
      const back = ctl.takeReturn();
      const from =
        back && !reduced && !view
          ? STATIONS.find((x) => x.id === back)
          : undefined;
      if (from) {
        const f = focusFraming(from);
        r.pos.set(...f.position);
        r.tgt.set(...f.target);
      } else {
        r.pos.copy(r.wantPos);
        r.tgt.copy(r.wantTgt);
      }
    }

    // moving in on a desk or back out to everyone takes ~0.8 s (95% of the
    // way); the hover lean is gentler
    if (ctl.zoom !== r.lastZoom) {
      r.lastZoom = ctl.zoom;
      r.fastUntil = frame.clock.elapsedTime + 1.2;
    }
    const k = reduced
      ? 1000
      : ctl.focus
        ? 3.4
        : frame.clock.elapsedTime < r.fastUntil
          ? 3.8
          : 2.2;
    r.pos.x = THREE.MathUtils.damp(r.pos.x, r.wantPos.x, k, dt);
    r.pos.y = THREE.MathUtils.damp(r.pos.y, r.wantPos.y, k, dt);
    r.pos.z = THREE.MathUtils.damp(r.pos.z, r.wantPos.z, k, dt);
    r.tgt.x = THREE.MathUtils.damp(r.tgt.x, r.wantTgt.x, k, dt);
    r.tgt.y = THREE.MathUtils.damp(r.tgt.y, r.wantTgt.y, k, dt);
    r.tgt.z = THREE.MathUtils.damp(r.tgt.z, r.wantTgt.z, k, dt);
    camera.position.copy(r.pos);
    camera.lookAt(r.tgt);
    // a frame taller than the composition opens up instead of cropping desks
    const persp = frame.camera as THREE.PerspectiveCamera;
    const fov = view ? view.fov : fitFov(CAMERA.fov, size.width / size.height);
    if (Math.abs(persp.fov - fov) > 1e-3) {
      persp.fov = fov;
      persp.updateProjectionMatrix();
      r.lastKey = "";
    }

    if (ctl.focus) {
      if (!r.arrived && r.pos.distanceTo(r.wantPos) < 0.12) {
        r.arrived = true;
        ctl.arrived();
      }
    } else r.arrived = false;

    // keep the DOM overlay glued to the scene (only when something moved)
    const key = `${r.pos.x.toFixed(4)},${r.pos.y.toFixed(4)},${r.pos.z.toFixed(4)},${r.tgt.x.toFixed(4)},${r.tgt.z.toFixed(4)}`;
    if (
      ctl.hasSink &&
      (key !== r.lastKey || size.width !== r.lastW || size.height !== r.lastH)
    ) {
      r.lastKey = key;
      r.lastW = size.width;
      r.lastH = size.height;
      camera.updateMatrixWorld();
      viewProj.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      );
      ctl.emit(
        projectScene(
          {
            eye: [camera.position.x, camera.position.y, camera.position.z],
            viewProj: viewProj.elements,
          },
          size.width,
          size.height,
        ),
      );
    }
  });
  return null;
}

/** The two shadow-casting lights and whether the static map needs drawing. */
interface Shadows {
  sun: THREE.DirectionalLight | null;
  people: THREE.DirectionalLight | null;
  bake: boolean;
}

/**
 * Shadow maps are drawn only when needed (by default three redraws every
 * caster into every map before each frame):
 * - the sun's map holds only static geometry: drawn once, and again only
 *   when the room changes (a model arrived, the merge was rebuilt);
 * - the people's map is refreshed ~8 times a second while they move, and
 *   holds only the six people.
 */
const SHADOW_INTERVAL = 1 / 8;
function ShadowCadence({
  state: shadowsRef,
  live,
}: {
  state: React.RefObject<Shadows>;
  live: boolean;
}) {
  const last = useRef(-Infinity);
  useFrame((state) => {
    const shadows = shadowsRef.current;
    const map = state.gl.shadowMap;
    map.autoUpdate = false;
    if (shadows.bake && shadows.sun) {
      shadows.bake = false;
      shadows.sun.shadow.needsUpdate = true;
      map.needsUpdate = true;
    }
    const t = state.clock.elapsedTime;
    if (
      shadows.people &&
      (t - last.current >= SHADOW_INTERVAL || t < last.current) &&
      (live || last.current < 0)
    ) {
      last.current = t;
      map.needsUpdate = true;
    }
  }, -1);
  return null;
}

/** A soft warm pool of light that finds the hovered desk. */
function HoverLight({ ctl }: { ctl: OfficeController }) {
  const light = useRef<THREE.PointLight>(null);
  useFrame((_, dt) => {
    const l = light.current;
    if (!l) return;
    const s = ctl.hovered && STATIONS.find((x) => x.id === ctl.hovered);
    if (s) l.position.set(s.x, 2.1, s.z + 0.2);
    l.intensity = THREE.MathUtils.damp(
      l.intensity,
      s ? 3.2 : 0,
      6,
      Math.min(dt, 0.1),
    );
  });
  return (
    <pointLight
      ref={light}
      color="#ffd8b0"
      intensity={0}
      distance={3.4}
      decay={1.6}
    />
  );
}

/** Frame-capped render loop that only runs while the office is on screen. */
function Ticker({ fps, active }: { fps: number; active: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!active) return;
    let id = 0;
    let last = 0;
    const step = 1000 / fps;
    const loop = (t: number) => {
      id = requestAnimationFrame(loop);
      if (t - last >= step - 1) {
        last = t;
        invalidate();
      }
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [fps, active, invalidate]);
  return null;
}

/** Redraw when a PBR texture arrives (the canvas only renders on demand). */
function TextureRedraw() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => onTextureLoaded(() => invalidate()), [invalidate]);
  return null;
}

/**
 * N8AO turns on its transparency mode by itself when the scene has a blended
 * material: two more scene renders a frame and a walk of the whole tree. The
 * only blended surfaces are the glazing and the light pools and beams, where
 * the soft contact shading makes no visible difference.
 */
const opaqueOnly = (
  pass: { configuration: { transparencyAware: boolean } } | null,
) => {
  if (pass) pass.configuration.transparencyAware = false;
};

/**
 * Post-processing. On the high tier the scene is drawn with MSAA (2×, or 4×
 * once the GPU has shown it holds 60 fps), which also smooths the people's
 * hair (alpha to coverage); the full setting adds a faint film grain. SMAA
 * cleans the edges that are left on every tier.
 */
function Effects({
  ao,
  samples,
  grain,
}: {
  ao: boolean;
  samples: number;
  grain: boolean;
}) {
  return (
    <EffectComposer multisampling={samples} enableNormalPass={false}>
      <N8AO
        ref={opaqueOnly}
        enabled={ao}
        aoRadius={0.55}
        intensity={2.2}
        distanceFalloff={0.6}
        halfRes
        quality="medium"
      />
      <Bloom
        mipmapBlur
        // the glow is soft and wide: a short mip chain is enough
        levels={5}
        intensity={0.55}
        luminanceThreshold={0.92}
        luminanceSmoothing={0.2}
        radius={0.7}
      />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <Grade contrast={0.12} warmth={0.02} />
      <Vignette offset={0.32} darkness={0.38} />
      <Noise
        premultiply={false}
        blendFunction={grain ? BlendFunction.OVERLAY : BlendFunction.SKIP}
        opacity={0.035}
      />
      <SMAA />
    </EffectComposer>
  );
}

/* ------------------------------------------------------------------ */
/* Root                                                                */
/* ------------------------------------------------------------------ */

/** Calls `onFrame` once, after the first frame has been drawn. */
function FirstFrame({ onFrame }: { onFrame: () => void }) {
  const done = useRef(false);
  const cb = useRef(onFrame);
  useEffect(() => void (cb.current = onFrame));
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    setTimeout(() => cb.current(), 0);
  });
  return null;
}

export interface OfficeCanvasProps {
  store: OfficeStore;
  ctl: OfficeController;
  quality?: SceneQuality;
  reduced?: boolean;
  active?: boolean;
  view?: SceneView;
  onReady?: () => void;
  /** How many people have been drawn so far. */
  onPeople?: (count: number) => void;
  /** Extra scene children (the lab's frame statistics). */
  children?: ReactNode;
}

/** The high tier's starting pixel ratio, before the GPU has proved itself. */
const MID_DPR = 1.5;

const OfficeCanvas = memo(function OfficeCanvas({
  store,
  ctl,
  quality = QUALITY.high,
  reduced = false,
  active = true,
  view,
  onReady,
  onPeople,
  children,
}: OfficeCanvasProps) {
  // Adapting to the GPU, one step at a time. The high tier starts at its
  // middle setting (level 0: pixel ratio 1.5, 2× MSAA, no grain) and earns
  // the full one (level -1: the screen's own pixel ratio up to 2, 4× MSAA,
  // film grain) only once the frame rate has held 60 fps. Going down: MSAA
  // off (1), the pixel ratio in quarter steps to its floor, the ambient
  // occlusion (2), the floor's mirror (3); back up in the reverse order.
  const [lo, hi] = quality.dpr;
  const mid = Math.min(hi, MID_DPR);
  const canFull = quality.tier === "high" && hi > mid;
  const [tune, setTune] = useState({ dpr: mid, level: 0 });
  const decline = useCallback(
    () =>
      setTune((t) =>
        t.level < 0
          ? { dpr: mid, level: 0 }
          : t.level < 1
            ? { ...t, level: 1 }
            : t.dpr > lo
              ? { ...t, dpr: Math.max(lo, t.dpr - 0.25) }
              : t.level < 3
                ? { ...t, level: t.level + 1 }
                : t,
      ),
    [lo, mid],
  );
  const incline = useCallback(
    () =>
      setTune((t) =>
        t.level > 1
          ? { ...t, level: t.level - 1 }
          : t.dpr < mid
            ? { ...t, dpr: Math.min(mid, t.dpr + 0.25) }
            : t.level > 0
              ? { ...t, level: 0 }
              : t.level === 0 && canFull
                ? { dpr: hi, level: -1 }
                : t,
      ),
    [mid, hi, canFull],
  );
  const high = quality.tier === "high";
  const samples = high ? (tune.level < 0 ? 4 : tune.level < 1 ? 2 : 0) : 0;
  const fps = reduced ? 6 : quality.fps;
  const bounds = useCallback(
    () => [fps * 0.83, fps * 0.97] as [number, number],
    [fps],
  );
  // Each person compiles its skinned shaders on first draw. Mounting all six
  // with the room stalls a weak GPU (or a software renderer) for seconds, so
  // the room comes first and people sit down one after another.
  const [people, setPeople] = useState(0);
  const shadowState = useRef<Shadows>({ sun: null, people: null, bake: true });
  const onLights = useCallback(
    (sun: THREE.DirectionalLight, live: THREE.DirectionalLight | null) => {
      shadowState.current = { sun, people: live, bake: true };
    },
    [],
  );
  const rebake = useCallback(() => {
    shadowState.current.bake = true;
  }, []);
  const ready = useRef(onReady);
  useEffect(() => void (ready.current = onReady));
  // the room is drawn (not just the empty canvas): the scene can fade in
  // over the poster, and the people start to sit down
  const firstFrame = useCallback(() => {
    setPeople((n) => Math.max(n, 1));
    requestAnimationFrame(() => ready.current?.());
  }, []);
  const arrive = useCallback(
    (index: number) => setPeople((n) => Math.max(n, index + 2)),
    [],
  );
  useEffect(() => {
    onPeople?.(Math.min(Math.max(people - 1, 0), STATIONS.length));
  }, [people, onPeople]);
  return (
    <Canvas
      // off screen or in a background tab nothing is drawn at all; the
      // animations clamp their step, so they pick up where they were
      frameloop={active ? "demand" : "never"}
      shadows={quality.shadows}
      dpr={[lo, tune.dpr]}
      flat={quality.effects}
      gl={{
        // opaque: a transparent material must never punch a see-through
        // hole into the page (the poster lies underneath)
        alpha: false,
        antialias: !quality.effects,
        powerPreference: "high-performance",
        toneMapping: quality.effects
          ? THREE.NoToneMapping
          : THREE.AgXToneMapping,
      }}
      camera={{
        position: view?.position ?? CAMERA.position,
        fov: view?.fov ?? CAMERA.fov,
        near: 0.05,
        far: 80,
      }}
      onCreated={({ camera, gl }) => {
        trackRenderer(gl);
        camera.layers.enable(NOT_REFLECTED);
        camera.lookAt(...(view?.target ?? CAMERA.target));
      }}
      // sizes from layout (offsetWidth), not the box on screen: the office
      // enters with a slight zoom, which must not leak into the canvas size
      resize={{ offsetSize: true }}
      aria-hidden
    >
      <color attach="background" args={["#0e0d0c"]} />
      {quality.tier !== "low" && (
        <PerformanceMonitor
          bounds={bounds}
          onDecline={decline}
          onIncline={incline}
          // settle instead of see-sawing between two settings
          flipflops={6}
        />
      )}
      {quality.fps > 0 && <Ticker fps={fps} active={active} />}
      <TextureRedraw />
      <CameraRig ctl={ctl} reduced={reduced} view={view} />
      <Suspense fallback={null}>
        <StaticMerge onMerged={rebake}>
          <Room
            reflections={quality.reflections && tune.level < 3}
            reduced={reduced}
            lowDetail={quality.tier === "low"}
          />
          <group position={[7.53, 2.95, -2.6]} rotation={[0, -Math.PI / 2, 0]}>
            <WallClock />
          </group>
          {STATIONS.map((s, i) => (
            <StationNode
              key={s.id}
              layout={s}
              index={i}
              store={store}
              reduced={reduced}
              present={i < people}
              onArrive={arrive}
            />
          ))}
        </StaticMerge>
        <FirstFrame onFrame={firstFrame} />
        <Lighting shadows={quality.shadows} onLights={onLights} />
        {quality.shadows && (
          <ShadowCadence state={shadowState} live={!reduced} />
        )}
        <HoverLight ctl={ctl} />
        <SunBeam dust={!reduced && quality.tier !== "low"} />
        {quality.effects && (
          <Effects
            ao={tune.level < 2}
            samples={samples}
            grain={tune.level < 0}
          />
        )}
      </Suspense>
      {children}
    </Canvas>
  );
});

export default OfficeCanvas;
