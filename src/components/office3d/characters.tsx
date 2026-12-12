"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { sharpen } from "@/components/office3d/pbr";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { RIGID } from "@/components/office3d/static-merge";
import type { AgentId } from "@/lib/agents/registry";
import type { AgentActivity } from "@/lib/domain/agent-status";
import { DESK, LAPTOP_Z, SEAT } from "@/components/office3d/layout";
import { materials } from "@/components/office3d/materials";
import { rng } from "@/components/office3d/textures";
import { AssetBoundary } from "@/components/office3d/models";

/**
 * Agents are Microsoft Rocketbox avatars (MIT licence, see
 * public/office/CREDITS.md) driven by Rocketbox motion-capture clips. The
 * lower body always stays seated; the upper body crossfades between clips
 * chosen from the agent's real state. On top of the clips come a few
 * procedural touches: gaze, blinking, breathing, typing and the coffee mug.
 */

export type Pose =
  | "idle"
  | "working"
  | "thinking"
  | "error"
  | "disabled"
  | "completed";

/** Map a real backend activity onto a body pose. Nothing here is simulated. */
export function poseFor(
  activity: AgentActivity | undefined,
  justCompleted: boolean,
): Pose {
  if (justCompleted && activity === "idle") return "completed";
  switch (activity) {
    case "working":
      return "working";
    case "queued":
    case "waiting_approval":
      return "thinking";
    case "error":
      return "error";
    case "disabled":
      return "disabled";
    default:
      return "idle";
  }
}

/* ------------------------------------------------------------------ */
/* Assets                                                              */
/* ------------------------------------------------------------------ */

const PEOPLE: Record<AgentId, { file: string; female: boolean }> = {
  "product-hunter": { file: "mira", female: true },
  "market-analyst": { file: "theo", female: false },
  "supplier-manager": { file: "kai", female: false },
  "ad-strategist": { file: "luna", female: true },
  "profit-analyst": { file: "felix", female: false },
  "store-manager": { file: "nora", female: true },
};

const ANIM = { f: "/office/people/anim-f.glb", m: "/office/people/anim-m.glb" };
const avatarPath = (id: AgentId) => `/office/people/${PEOPLE[id].file}.glb`;

/** Clip names in the animation files (see the build script in docs). */
type ClipName =
  | "sit"
  | "sitIdle"
  | "think"
  | "look"
  | "relaxed"
  | "wait"
  | "touchFace"
  | "yawn"
  | "shrug"
  | "lean"
  | "drink"
  | "talk"
  | "talk2"
  | "stretch";

/** Which clip carries each pose. "m" borrows the male set: its hands rest on
 * the desk, where the female seated set keeps them in the lap. */
const POSE_CLIP: Record<Pose, { clip: ClipName; set?: "m" }> = {
  working: { clip: "sit", set: "m" },
  thinking: { clip: "think" },
  idle: { clip: "sitIdle" },
  error: { clip: "touchFace" },
  disabled: { clip: "lean" },
  completed: { clip: "relaxed" },
};

type IdleAction = "stretch" | "coffee" | "swivel" | "window" | "neighbour";
const IDLE_ACTIONS: IdleAction[] = [
  "stretch",
  "coffee",
  "swivel",
  "window",
  "neighbour",
];
const ACTION_CLIP: Record<IdleAction, ClipName> = {
  stretch: "stretch",
  coffee: "drink",
  swivel: "sitIdle",
  window: "look",
  neighbour: "talk",
};
const ACTION_SECONDS: Record<IdleAction, number> = {
  stretch: 5.5,
  coffee: 8,
  swivel: 5.2,
  window: 6.5,
  neighbour: 6,
};
/** Seconds between idle moments: 8–20 s, different for every agent. */
const nextIdleGap = (r: () => number) => 8 + r() * 12;
/** Crossfade between clips, seconds. */
const FADE = 0.5;

const LOWER = /^Bip01(_Pelvis|_[LR]_(Thigh|Calf|Foot|Toe0))?\./;
const isLower = (t: THREE.KeyframeTrack) => LOWER.test(t.name);

/**
 * The seated legs (one clip for everyone, so the hips never move) and the
 * upper half of every clip, per animation set.
 */
function splitClips(anims: THREE.AnimationClip[]) {
  const upper = new Map<string, THREE.AnimationClip>();
  for (const c of anims)
    upper.set(
      c.name,
      new THREE.AnimationClip(
        `${c.name}-upper`,
        c.duration,
        c.tracks.filter((t) => !isLower(t)),
      ),
    );
  const sit = anims.find((c) => c.name === "sitIdle")!;
  const legs = new THREE.AnimationClip(
    "legs",
    sit.duration,
    sit.tracks.filter(isLower),
  );
  return { upper, legs };
}
const clipCache = new WeakMap<
  THREE.AnimationClip[],
  ReturnType<typeof splitClips>
>();
function clipsOf(anims: THREE.AnimationClip[]) {
  let c = clipCache.get(anims);
  if (!c) clipCache.set(anims, (c = splitClips(anims)));
  return c;
}

/* ------------------------------------------------------------------ */
/* Placement                                                           */
/* ------------------------------------------------------------------ */

/** Avatar origin in chair space: the clips' hips land on the seat. */
const AVATAR_OFFSET = new THREE.Vector3(0, -0.07, -0.02);
/**
 * The mug on the desk, in chair space: right of the laptop, near the edge,
 * where the right hand reaches it from the chair (checked for both
 * skeletons: within 86% of the arm's length).
 */
const MUG_REST = new THREE.Vector3(-0.26, DESK.height, 0.25);
/**
 * How the right hand holds the mug, in the hand bone's space (Rocketbox:
 * +x runs along the fingers, +y out of the palm, +z towards the thumb):
 * upright along the thumb side, its body against the palm, the handle
 * towards the fingertips.
 */
const GRIP_POS = new THREE.Vector3(0.06, 0.055, -0.045);
const GRIP_Q = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(0, -1, 0),
  ),
);
/**
 * The drinking clip, in its own seconds: where the action starts (the hand
 * still low), when the hand lifts, when it is back down and where the
 * action ends. Measured from the clips for both sets.
 */
const DRINK = {
  f: { start: 0.6, lift: 1.5, down: 9.1, end: 9.9 },
  m: { start: 1.8, lift: 2.7, down: 10.6, end: 11.4 },
} as const;
const NO_TURN = new THREE.Quaternion();
const ONE = new THREE.Vector3(1, 1, 1);
const mugW = new THREE.Vector3();
const clipW = new THREE.Vector3();
const mugS = new THREE.Vector3();
const mugQ = new THREE.Quaternion();
const mugM = new THREE.Matrix4();
const mugOff = new THREE.Matrix4();
const toRoot = new THREE.Matrix4();
const ramp = THREE.MathUtils.smoothstep;
/**
 * Where the wrists rest while typing, in chair space: just above the
 * laptop's deck, a hand's length (13 cm) short of the middle of its keyboard (the
 * keyboard sits 3 cm behind the laptop's centre).
 */
const KEYS = new THREE.Vector3(
  0,
  DESK.height + 0.045,
  LAPTOP_Z - 0.03 - 0.13 - SEAT.z,
);
/** Half the spread between the two wrists. */
const KEYS_HALF = 0.095;

const WORLD_UP = new THREE.Vector3(0, 1, 0);

const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const right = new THREE.Vector3();
const yawQ = new THREE.Quaternion();
const pitchQ = new THREE.Quaternion();
const headQ = new THREE.Quaternion();
const eyePitchQ = new THREE.Quaternion();
/** Where the camera looks: people outside it skip their animation. */
const view = new THREE.Frustum();
const viewMatrix = new THREE.Matrix4();
const body = new THREE.Sphere(new THREE.Vector3(), 1.1);

/** Rotate a bone by a rotation given in world space. */
const rwParent = new THREE.Quaternion();
const rwBone = new THREE.Quaternion();
function rotateWorld(bone: THREE.Object3D, q: THREE.Quaternion) {
  bone.parent!.getWorldQuaternion(rwParent);
  bone.getWorldQuaternion(rwBone);
  rwBone.premultiply(q).premultiply(rwParent.invert());
  bone.quaternion.copy(rwBone);
  bone.updateMatrixWorld(true);
}

const ikS = new THREE.Vector3();
const ikE = new THREE.Vector3();
const ikW = new THREE.Vector3();
const ikT = new THREE.Vector3();
const ikA = new THREE.Vector3();
const ikB = new THREE.Vector3();
const ikN = new THREE.Vector3();
const ikQ = new THREE.Quaternion();
const ikI = new THREE.Quaternion();
const DOWN = new THREE.Vector3(0, -1, 0);

/**
 * Two-bone reach: bend the elbow so shoulder-to-wrist spans the distance to
 * `target` (world space), then swing the upper arm onto it. The elbow keeps
 * the clip's bend plane, so the arm still looks like the mocap one. `w`
 * blends from the clip pose (0) to the full reach (1).
 */
function reach(arm: Arm, target: THREE.Vector3, w: number) {
  if (w <= 0.001) return;
  arm.upper.getWorldPosition(ikS);
  arm.fore.getWorldPosition(ikE);
  arm.hand.getWorldPosition(ikW);
  const a = ikS.distanceTo(ikE);
  const b = ikE.distanceTo(ikW);
  const d = THREE.MathUtils.clamp(
    ikS.distanceTo(target),
    Math.abs(a - b) + 1e-3,
    a + b - 1e-3,
  );
  // elbow: current and wanted inner angle
  ikA.subVectors(ikS, ikE).normalize();
  ikB.subVectors(ikW, ikE).normalize();
  const now = Math.acos(THREE.MathUtils.clamp(ikA.dot(ikB), -1, 1));
  const want = Math.acos(
    THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1),
  );
  ikN.crossVectors(ikA, ikB);
  if (ikN.lengthSq() < 1e-8) ikN.crossVectors(ikA, DOWN);
  ikN.normalize();
  rotateWorld(arm.fore, ikQ.setFromAxisAngle(ikN, (want - now) * w));
  // shoulder: point the shoulder-to-wrist line at the target
  arm.hand.getWorldPosition(ikW);
  ikA.subVectors(ikW, ikS).normalize();
  ikB.subVectors(target, ikS).normalize();
  ikQ.setFromUnitVectors(ikA, ikB);
  rotateWorld(arm.upper, ikI.identity().slerp(ikQ, w));
}

interface Arm {
  upper: THREE.Object3D;
  fore: THREE.Object3D;
  hand: THREE.Object3D;
  /** Wrist target on the keyboard, in chair space. */
  target: THREE.Vector3;
}

interface Bones {
  head: THREE.Object3D;
  neck: THREE.Object3D;
  spine: THREE.Object3D;
  eyes: THREE.Object3D[];
  lidsTop: THREE.Object3D[];
  hands: THREE.Object3D[];
  handR: THREE.Object3D;
  /** Left and right arm chains, for the typing reach. */
  arms: Arm[];
  lidRest: number[];
  /** Bones the code bends after the clips, with their last clip pose. */
  touched: THREE.Object3D[];
  clipPose: THREE.Quaternion[];
}

function findBones(root: THREE.Object3D): Bones {
  const get = (n: string) => root.getObjectByName(n)!;
  const lidsTop = [get("Bip01_LEyeBlinkTop"), get("Bip01_REyeBlinkTop")];
  return {
    head: get("Bip01_Head"),
    neck: get("Bip01_Neck"),
    spine: get("Bip01_Spine2"),
    eyes: [get("Bip01_LEye"), get("Bip01_REye")],
    lidsTop,
    lidRest: lidsTop.map((b) => b.position.x),
    hands: [get("Bip01_L_Hand"), get("Bip01_R_Hand")],
    handR: get("Bip01_R_Hand"),
    // the agent faces +z, so its left hand works on the +x half of the keys
    arms: (["L", "R"] as const).map((side) => ({
      upper: get(`Bip01_${side}_UpperArm`),
      fore: get(`Bip01_${side}_Forearm`),
      hand: get(`Bip01_${side}_Hand`),
      target: KEYS.clone().setX(side === "L" ? KEYS_HALF : -KEYS_HALF),
    })),
    touched: [],
    clipPose: [],
  };
}

/** Bones bent in code on top of the clips. */
function withTouched(b: Bones): Bones {
  const touched = [
    b.spine,
    b.neck,
    b.head,
    ...b.eyes,
    ...b.arms.flatMap((a) => [a.upper, a.fore]),
    ...b.hands,
  ];
  return { ...b, touched, clipPose: touched.map((o) => o.quaternion.clone()) };
}

/* ------------------------------------------------------------------ */
/* Character                                                           */
/* ------------------------------------------------------------------ */

export interface CharacterProps {
  id: AgentId;
  pose: Pose;
  seed: number;
  reducedMotion: boolean;
  /** Turns the chair the agent sits on (radians) when it swivels. */
  onSwivel?: (angle: number) => void;
  /** Which side the nearest colleague sits on (world x sign). */
  neighbour?: 1 | -1;
  /** Keep a mug on the desk that the agent can drink from. */
  mug?: boolean;
  /** Called once the avatar has been drawn (or has failed to load). */
  onArrive?: () => void;
}

/**
 * Skin and hair, once per loaded avatar: a softer, less plastic skin with a
 * faint sheen, a warm light bounced up from the desk onto faces and hands,
 * and hair cards whose cut-out edges blend through MSAA coverage.
 */
const dressed = new WeakSet<THREE.Object3D>();
const skins = new Map<THREE.Material, THREE.Material>();

const BOUNCE = /* glsl */ `
#include <emissivemap_fragment>
{
  vec3 worldUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  float down = clamp(0.5 - 0.5 * dot(normal, worldUp), 0.0, 1.0);
  totalEmissiveRadiance += vec3(1.0, 0.62, 0.4) * diffuseColor.rgb * down * down * 0.16;
}
`;

function skin(std: THREE.MeshStandardMaterial) {
  let out = skins.get(std);
  if (!out) {
    const m = new THREE.MeshPhysicalMaterial();
    THREE.MeshStandardMaterial.prototype.copy.call(m, std);
    m.defines = { STANDARD: "", PHYSICAL: "" };
    m.roughness = Math.max(std.roughness, 0.82);
    m.specularIntensity = 0.35;
    m.sheen = 0.25;
    m.sheenRoughness = 0.6;
    m.sheenColor = new THREE.Color("#ffc9b0");
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        BOUNCE,
      );
    };
    m.customProgramCacheKey = () => "skin-bounce";
    skins.set(std, (out = m));
  }
  return out;
}

function dress(scene: THREE.Object3D) {
  if (dressed.has(scene)) return;
  dressed.add(scene);
  scene.traverse((c) => {
    const mesh = c as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    sharpen(mat);
    if (mat.alphaTest > 0) mat.alphaToCoverage = true;
    else if (mat.isMeshStandardMaterial && /_(body|head)$/.test(mat.name))
      mesh.material = skin(mat);
  });
}

function Avatar({
  id,
  pose,
  seed,
  reducedMotion,
  onSwivel,
  neighbour = 1,
  mug = false,
  onArrive,
}: CharacterProps) {
  const person = PEOPLE[id];
  const gltf = useGLTF(avatarPath(id), false, true);
  const own = useGLTF(person.female ? ANIM.f : ANIM.m, false, true);
  const male = useGLTF(ANIM.m, false, true);
  const invalidate = useThree((s) => s.invalidate);

  // report after the first frame that draws this avatar (and compiles its
  // shaders) has finished
  const arrived = useRef(false);
  useFrame(() => {
    if (arrived.current) return;
    arrived.current = true;
    setTimeout(() => onArrive?.(), 0);
  });

  const model = useMemo(() => {
    dress(gltf.scene);
    const o = cloneSkinned(gltf.scene);
    o.traverse((c) => {
      const mesh = c as THREE.SkinnedMesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        // skinned bounds follow the bind pose, not the seated one
        mesh.frustumCulled = false;
      }
    });
    return o;
  }, [gltf.scene]);
  const bones = useMemo(() => withTouched(findBones(model)), [model]);

  const anim = useMemo(() => {
    const mixer = new THREE.AnimationMixer(model);
    const ownClips = clipsOf(own.animations);
    const maleClips = clipsOf(male.animations);
    const legs = mixer.clipAction(ownClips.legs);
    legs.play();
    const actions = new Map<string, THREE.AnimationAction>();
    const action = (clip: ClipName, set?: "m") => {
      const key = `${set ?? "own"}:${clip}`;
      let a = actions.get(key);
      if (!a) {
        const src = (set === "m" ? maleClips : ownClips).upper.get(clip)!;
        a = mixer.clipAction(src);
        actions.set(key, a);
      }
      return a;
    };
    return { mixer, action, legs };
  }, [model, own.animations, male.animations]);

  const mugRef = useRef<THREE.Group>(null);
  const rootRef = useRef<THREE.Group>(null);

  const state = useRef({
    random: rng(seed),
    current: null as THREE.AnimationAction | null,
    action: null as IdleAction | null,
    lastAction: null as IdleAction | null,
    actionStart: 0,
    nextAction: 3 + rng(seed * 97)() * 12,
    nextBlink: 1 + rng(seed * 13)() * 3,
    blinkStart: -1,
    gazeYaw: 0,
    gazePitch: 0,
    swivel: 0,
    /** The mug: in the right hand, and how far into its grab or release. */
    mugHeld: false,
    mugT: 1,
    grabPos: new THREE.Vector3(),
    grabQ: new THREE.Quaternion(),
    relPos: MUG_REST.clone(),
    relQ: new THREE.Quaternion(),
    /** 0..1: how far the hands have gone to the keyboard. */
    keys: 0,
    tempo: 0.9 + rng(seed * 7)() * 0.2,
  });

  const drink = DRINK[person.female ? "f" : "m"];
  /** Put the mug down: it eases from where it is back onto its spot. */
  const release = () => {
    const s = state.current;
    const m = mugRef.current;
    s.mugHeld = false;
    s.mugT = 0;
    if (m) {
      s.relPos.copy(m.position);
      s.relQ.copy(m.quaternion);
    }
  };

  /** Fade the upper body into a clip, each agent at its own tempo. */
  const play = (clip: ClipName, set?: "m", fade = FADE, at?: number) => {
    const s = state.current;
    const next = anim.action(clip, set);
    anim.legs.play();
    if (s.current === next && next.isRunning()) return;
    next.reset();
    next.timeScale = s.tempo;
    next.time = at ?? s.random() * next.getClip().duration;
    next.setEffectiveWeight(1);
    next.play();
    if (s.current) s.current.crossFadeTo(next, fade, false);
    s.current = next;
  };

  // state changes: crossfade to the pose's clip; cancel any idle moment
  useEffect(() => {
    const s = state.current;
    s.action = null;
    const { clip, set } = POSE_CLIP[pose];
    play(clip, set, reducedMotion || !s.current ? 0 : FADE);
    // keep drawing through the fade even when the canvas idles
    let n = 0;
    const id = setInterval(() => {
      invalidate();
      if (++n > 14) clearInterval(id);
    }, 50);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pose, anim, reducedMotion, invalidate]);

  useFrame(({ clock, camera }, rawDt) => {
    const dt = reducedMotion ? 0 : Math.min(rawDt, 0.1);
    const s = state.current;
    const t = clock.elapsedTime + seed * 3.1;
    const r = rootRef.current;
    if (!r) return;
    // nobody sees the bones of a person out of the frame: skip the mixer,
    // the IK and the procedural bends until they are back in view
    viewMatrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    view.setFromProjectionMatrix(viewMatrix);
    r.getWorldPosition(body.center);
    body.center.y += 0.8;
    if (!view.intersectsSphere(body)) return;

    // idle moments, only while the agent really has nothing to do
    let swivelGoal = 0;
    let gazeYaw = 0;
    let gazePitch = pose === "working" ? 0.5 : pose === "error" ? 0.25 : 0.05;
    if (pose === "idle" && !reducedMotion) {
      if (!s.action && t > s.nextAction) {
        const options = IDLE_ACTIONS.filter(
          (a) => a !== s.lastAction && (mug || a !== "coffee"),
        );
        s.action = options[Math.floor(s.random() * options.length)];
        s.actionStart = t;
        // the drink always starts from the top, with the hand still low
        play(
          ACTION_CLIP[s.action],
          undefined,
          FADE,
          s.action === "coffee" ? drink.start : undefined,
        );
      }
      if (s.action) {
        // the drink follows its clip's own clock (the mug goes with it)
        const u =
          s.action === "coffee" && s.current
            ? (s.current.time - drink.start) / (drink.end - drink.start)
            : (t - s.actionStart) / ACTION_SECONDS[s.action];
        const ease = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI);
        if (u >= 1) {
          s.lastAction = s.action;
          s.action = null;
          s.nextAction = t + nextIdleGap(s.random);
          play(POSE_CLIP.idle.clip);
        } else if (s.action === "swivel") {
          swivelGoal = Math.sin(u * Math.PI * 2) * 0.45 * ease;
          gazeYaw = -swivelGoal * 0.5;
        } else if (s.action === "window") {
          // the window is on the left wall (−x)
          swivelGoal = -0.45 * ease;
          gazeYaw = -0.55 * ease;
          gazePitch = -0.05;
        } else if (s.action === "neighbour") {
          swivelGoal = 0.35 * neighbour * ease;
          gazeYaw = 0.45 * neighbour * ease;
        } else if (s.action === "coffee") {
          gazePitch = 0;
        } else if (s.action === "stretch") {
          gazePitch = -0.15 * ease;
        }
      }
    }
    // the occasional glance away while working, on each agent's own clock
    if (pose === "working" && !reducedMotion) {
      const glance = Math.sin(t * 0.21 * s.tempo) > 0.93;
      if (glance) gazePitch = 0.05;
    }

    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 3.2);
    s.swivel += (swivelGoal - s.swivel) * k;
    s.gazeYaw += (gazeYaw - s.gazeYaw) * k;
    s.gazePitch += (gazePitch - s.gazePitch) * k;
    onSwivel?.(s.swivel);

    // three only writes a bone when its clip value changes, so undo last
    // frame's procedural bends first, then remember the clip pose
    bones.touched.forEach((b, i) => b.quaternion.copy(bones.clipPose[i]));
    anim.mixer.update(dt);
    bones.touched.forEach((b, i) => bones.clipPose[i].copy(b.quaternion));
    r.updateMatrixWorld(true);

    // breathing: a slow rise of the chest, never in step with the others
    if (!reducedMotion) {
      const breath = Math.sin(t * (1.6 + s.tempo * 0.4)) * 0.012;
      rotateWorld(
        bones.spine,
        tmpQ.setFromAxisAngle(rightAxis(r, right), -breath),
      );
    }

    // gaze: neck and head share the turn, the eyes lead a little
    rightAxis(r, right);
    yawQ.setFromAxisAngle(WORLD_UP, s.gazeYaw * 0.35);
    pitchQ.setFromAxisAngle(right, s.gazePitch * 0.4);
    headQ.copy(yawQ).multiply(pitchQ);
    rotateWorld(bones.neck, headQ);
    rotateWorld(bones.head, headQ);
    const eyeQ = tmpQ
      .setFromAxisAngle(WORLD_UP, s.gazeYaw * 0.3)
      .multiply(eyePitchQ.setFromAxisAngle(right, s.gazePitch * 0.25));
    for (const e of bones.eyes) rotateWorld(e, eyeQ);

    // hands on the keyboard while working: reach for the laptop's keys
    const keysGoal = pose === "working" ? 1 : 0;
    s.keys += (keysGoal - s.keys) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 4));
    if (s.keys > 0.001) {
      for (const arm of bones.arms)
        reach(arm, r.localToWorld(ikT.copy(arm.target)), s.keys);
    }

    // typing: quick, small, out-of-step taps of both hands
    if (pose === "working" && !reducedMotion) {
      bones.hands.forEach((h, i) => {
        const tap =
          Math.max(0, Math.sin(t * (11 + i * 1.7) + i * 2.1)) *
          Math.max(0, Math.sin(t * 1.3 + i)) *
          0.12;
        rotateWorld(h, tmpQ.setFromAxisAngle(right, tap));
      });
    }

    // blinking every 2–6 s; a blink takes about 0.16 s
    if (!reducedMotion) {
      if (t > s.nextBlink && s.blinkStart < 0) s.blinkStart = t;
      let close = 0;
      if (s.blinkStart >= 0) {
        const u = (t - s.blinkStart) / 0.16;
        close = u < 1 ? Math.sin(u * Math.PI) : 0;
        if (u >= 1) {
          s.blinkStart = -1;
          s.nextBlink = t + 2 + s.random() * 4;
        }
      }
      bones.lidsTop.forEach((b, i) => {
        b.position.x = bones.lidRest[i] - close * 0.0105;
      });
    }

    // the mug: the right hand reaches it on the desk, takes it, the clip
    // lifts it to the mouth, and the hand sets it back on the same spot
    const m = mugRef.current;
    if (m) {
      const armR = bones.arms[1];
      if (s.action === "coffee" && s.current) {
        const d = drink;
        const tau = s.current.time;
        // 0: the hand at the mug's spot on the desk, 1: wherever the clip
        // has it (low by the chair, or at the mouth)
        const k =
          tau < d.start + 0.5
            ? 1 - ramp(tau, d.start, d.start + 0.5)
            : tau < d.lift
              ? 0
              : tau < d.down - 0.8
                ? ramp(tau, d.lift, d.lift + 0.8)
                : tau < d.down + 0.1
                  ? 1 - ramp(tau, d.down - 0.8, d.down)
                  : ramp(tau, d.down + 0.1, d.end);
        if (!s.mugHeld && tau >= d.start + 0.5 && tau < d.down) {
          // take it as it stands, then settle it into the grip
          s.mugHeld = true;
          s.mugT = 0;
          mugM
            .multiplyMatrices(
              r.matrixWorld,
              mugOff.compose(m.position, m.quaternion, ONE),
            )
            .premultiply(toRoot.copy(armR.hand.matrixWorld).invert());
          mugM.decompose(s.grabPos, s.grabQ, mugS);
        } else if (s.mugHeld && tau >= d.down) release();
        armR.hand.getWorldPosition(clipW);
        // two passes: the reach turns the hand, which moves the grip
        for (let i = 0; i < 2; i++) {
          armR.hand.getWorldQuaternion(mugQ);
          r.localToWorld(mugW.copy(MUG_REST));
          mugW.sub(tmpV.copy(GRIP_POS).applyQuaternion(mugQ));
          const floor = mugW.y;
          mugW.lerp(clipW, k);
          // a held mug never dips into the desk on its way up or down
          if (s.mugHeld) mugW.y = Math.max(mugW.y, floor);
          if (k > 0.999 && mugW.distanceToSquared(clipW) < 1e-8) break;
          reach(armR, mugW, 1);
        }
      } else if (s.mugHeld) release();
      s.mugT = Math.min(1, s.mugT + (reducedMotion ? 1 : dt / 0.35));
      const e = ramp(s.mugT, 0, 1);
      if (s.mugHeld) {
        tmpV.lerpVectors(s.grabPos, GRIP_POS, e);
        mugQ.slerpQuaternions(s.grabQ, GRIP_Q, e);
        toRoot.copy(r.matrixWorld).invert();
        mugM
          .multiplyMatrices(toRoot, armR.hand.matrixWorld)
          .multiply(mugOff.compose(tmpV, mugQ, ONE));
        mugM.decompose(m.position, m.quaternion, mugS);
      } else {
        m.position.lerpVectors(s.relPos, MUG_REST, e);
        m.quaternion.slerpQuaternions(s.relQ, NO_TURN, e);
      }
    }
  });

  return (
    <group ref={rootRef}>
      <primitive object={model} position={AVATAR_OFFSET} />
      {mug && (
        <group ref={mugRef} position={MUG_REST} userData={RIGID}>
          <Mug />
        </group>
      )}
    </group>
  );
}

/** The axis pointing to the agent's right, in world space. */
const rightQ = new THREE.Quaternion();
/** The person's right, in world space (written into `out`). */
function rightAxis(root: THREE.Object3D, out: THREE.Vector3) {
  return out.set(1, 0, 0).applyQuaternion(root.getWorldQuaternion(rightQ));
}

function Mug() {
  const m = materials();
  return (
    // it travels to the person's hand (its group is rigid); too small for
    // a shadow worth its own pass
    <>
      <mesh position={[0, 0.045, 0]} material={m.ceramicLight}>
        <cylinderGeometry args={[0.038, 0.034, 0.09, 20]} />
      </mesh>
      <mesh
        position={[0.042, 0.048, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={m.ceramicLight}
      >
        <torusGeometry args={[0.022, 0.006, 8, 16]} />
      </mesh>
    </>
  );
}

/** A seated Rocketbox agent; it appears as soon as its files arrive. */
export function Character(props: CharacterProps) {
  return (
    <AssetBoundary onError={props.onArrive}>
      <Suspense fallback={null}>
        <Avatar {...props} />
      </Suspense>
    </AssetBoundary>
  );
}

// start the downloads as soon as the office scene module loads
for (const path of [
  ANIM.f,
  ANIM.m,
  ...Object.keys(PEOPLE).map((id) => avatarPath(id as AgentId)),
])
  useGLTF.preload(path, false, true);
