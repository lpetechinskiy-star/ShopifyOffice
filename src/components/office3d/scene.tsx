"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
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
  SMAA,
  ToneMapping,
  Vignette,
} from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { AGENTS, getAgentDefinition } from "@/lib/agents/registry";
import type { AgentActivity } from "@/lib/domain/agent-status";
import type { OfficeSnapshot } from "@/lib/data/types";
import {
  CAMERA,
  STATIONS,
  focusFraming,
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
import { projectScene } from "@/components/office3d/projection";
import { trackRenderer } from "@/components/office3d/renderer-release";
import {
  QUALITY,
  type OfficeController,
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
  activity,
  index,
  reduced,
  present,
  onArrive,
}: {
  layout: StationLayout;
  activity: AgentActivity | undefined;
  index: number;
  reduced: boolean;
  /** Whether this desk's person may load yet (they arrive one by one). */
  present: boolean;
  onArrive: (index: number) => void;
}) {
  const def = getAgentDefinition(layout.id) ?? AGENTS[index];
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
  });

  useFrame((_, rawDt) => {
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

    const k = reduced ? 1000 : ctl.focus ? 3.4 : 2.2;
    r.pos.x = THREE.MathUtils.damp(r.pos.x, r.wantPos.x, k, dt);
    r.pos.y = THREE.MathUtils.damp(r.pos.y, r.wantPos.y, k, dt);
    r.pos.z = THREE.MathUtils.damp(r.pos.z, r.wantPos.z, k, dt);
    r.tgt.x = THREE.MathUtils.damp(r.tgt.x, r.wantTgt.x, k, dt);
    r.tgt.y = THREE.MathUtils.damp(r.tgt.y, r.wantTgt.y, k, dt);
    r.tgt.z = THREE.MathUtils.damp(r.tgt.z, r.wantTgt.z, k, dt);
    camera.position.copy(r.pos);
    camera.lookAt(r.tgt);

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
      ctl.emit(projectScene(camera, size.width, size.height));
    }
  });
  return null;
}

/**
 * The only shadow caster is a fixed directional light and the people move
 * slowly, so the 2048² shadow map is refreshed ~8 times a second instead of
 * every frame (by default three redraws every shadow-casting mesh into it
 * before each main pass). Measured: ~15–20% fewer draw calls per frame, no
 * visible difference.
 */
const SHADOW_INTERVAL = 1 / 8;
function ShadowCadence() {
  const last = useRef(-Infinity);
  useFrame((state) => {
    const map = state.gl.shadowMap;
    map.autoUpdate = false;
    const t = state.clock.elapsedTime;
    if (t - last.current >= SHADOW_INTERVAL || t < last.current) {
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

function Effects() {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO
        aoRadius={0.55}
        intensity={2.2}
        distanceFalloff={0.6}
        halfRes
        quality="medium"
      />
      <Bloom
        mipmapBlur
        intensity={0.55}
        luminanceThreshold={0.92}
        luminanceSmoothing={0.2}
        radius={0.7}
      />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <Vignette offset={0.32} darkness={0.38} />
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
  snapshot: OfficeSnapshot;
  ctl: OfficeController;
  quality?: SceneQuality;
  reduced?: boolean;
  active?: boolean;
  view?: SceneView;
  onReady?: () => void;
  /** How many people have been drawn so far. */
  onPeople?: (count: number) => void;
}

export default function OfficeCanvas({
  snapshot,
  ctl,
  quality = QUALITY.high,
  reduced = false,
  active = true,
  view,
  onReady,
  onPeople,
}: OfficeCanvasProps) {
  const [dpr, setDpr] = useState(quality.dpr[1]);
  // Each person compiles its skinned shaders on first draw. Mounting all six
  // with the room stalls a weak GPU (or a software renderer) for seconds, so
  // the room comes first and people sit down one after another.
  const [people, setPeople] = useState(0);
  const arrive = useCallback(
    (index: number) => setPeople((n) => Math.max(n, index + 2)),
    [],
  );
  useEffect(() => {
    onPeople?.(Math.min(Math.max(people - 1, 0), STATIONS.length));
  }, [people, onPeople]);
  const activity = useMemo(
    () => new Map(snapshot.agents.map((a) => [a.id, a.activity])),
    [snapshot.agents],
  );
  return (
    <Canvas
      frameloop="demand"
      shadows={quality.shadows}
      dpr={[quality.dpr[0], dpr]}
      flat={quality.effects}
      gl={{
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
        // two frames so the first lit image is on screen before the poster fades
        requestAnimationFrame(() => requestAnimationFrame(() => onReady?.()));
      }}
      aria-hidden
    >
      <color attach="background" args={["#0e0d0c"]} />
      {quality.tier !== "low" && (
        <PerformanceMonitor
          onDecline={() => setDpr((d) => Math.max(quality.dpr[0], d - 0.25))}
          onIncline={() => setDpr((d) => Math.min(quality.dpr[1], d + 0.25))}
        />
      )}
      {quality.fps > 0 && (
        <Ticker fps={reduced ? 6 : quality.fps} active={active} />
      )}
      <TextureRedraw />
      <CameraRig ctl={ctl} reduced={reduced} view={view} />
      <Suspense fallback={null}>
        <Room
          reflections={quality.reflections}
          reduced={reduced}
          lowDetail={quality.tier === "low"}
        />
        <FirstFrame onFrame={() => setPeople((n) => Math.max(n, 1))} />
        <Lighting shadows={quality.shadows} />
        {quality.shadows && <ShadowCadence />}
        <HoverLight ctl={ctl} />
        <SunBeam dust={!reduced && quality.tier !== "low"} />
        <group position={[7.53, 2.95, -2.6]} rotation={[0, -Math.PI / 2, 0]}>
          <WallClock />
        </group>
        {STATIONS.map((s, i) => (
          <StationNode
            key={s.id}
            layout={s}
            index={i}
            activity={activity.get(s.id)}
            reduced={reduced}
            present={i < people}
            onArrive={arrive}
          />
        ))}
        {quality.effects && <Effects />}
      </Suspense>
    </Canvas>
  );
}
