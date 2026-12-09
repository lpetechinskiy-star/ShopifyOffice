"use client";

import { useEffect, useRef } from "react";
import { cn } from "./shader-canvas-utils/cn";
import { usePrefersReducedMotion } from "./shader-canvas-utils/motion";
import { readPointer, subscribePointer } from "./shader-canvas-utils/pointer";

/*
 * Ambient green light for dark hero areas.
 *
 * The shader only ever *adds* light: it outputs premultiplied colour with
 * alpha equal to the light amount, so the page's own graphite background is
 * what shows everywhere else. Together with a CSS mask on the wrapper that
 * means no rectangular edge, ever. Colours come from CSS tokens
 * (--ambient-glow, --ambient-deep) so the effect follows the theme.
 *
 * Cost control: rendered at a fraction of device resolution, capped at
 * `fps`, paused off-screen and in hidden tabs, a single still frame under
 * prefers-reduced-motion, and the GL context is released whenever the
 * component's effects are torn down (unmount, or a route hidden by
 * <Activity>). Without WebGL the static CSS fallback stays in place.
 */

const VERTEX = /* glsl */ `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAGMENT = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes;
uniform float uUnit;       // buffer pixels per pattern unit (UNIT css px)
uniform float uTime;
uniform vec2 uPointer;     // pattern units, same space as p
uniform float uPointerAmt; // 0..1, eased presence of the cursor
uniform vec2 uFocus;       // where the light mass lives (uv, y up)
uniform float uIntensity;
uniform vec3 uGlow;
uniform vec3 uDeep;

// 2D simplex noise (Ashima Arts / Ian McEwan, MIT): smooth, no lattice artefacts
vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  // pattern space is tied to CSS pixels, so a short header and a tall hero
  // show the same scale of light
  vec2 p = gl_FragCoord.xy / uUnit;
  vec2 focusP = uFocus * uRes / uUnit;
  float t = uTime * 0.05;
  // the cursor gently bends the flow around itself instead of lighting it up
  vec2 toP = p - uPointer;
  float near = exp(-dot(toP, toP) * 5.0) * uPointerAmt;
  p += toP * near * 0.18;
  // stretched sideways: long, slow shapes of light rather than smoke
  vec2 s = p * vec2(0.7, 1.4);
  vec2 warp = vec2(snoise(s * 0.6 + vec2(t * 0.8, 0.0)), snoise(s * 0.6 + vec2(4.1, -t * 0.6))) * 0.55;
  float n = 0.62 * snoise(s + warp + vec2(t * 0.5, -t * 0.25)) + 0.38 * snoise(s * 2.0 + warp * 1.4 - vec2(0.0, t * 0.7));
  float f = 0.5 + 0.5 * n;
  // only the upper part of the field turns into light
  float ribbons = smoothstep(0.42, 0.95, f);
  // keep the mass of light around the focus point, away from body text
  vec2 fd = (p - focusP) * vec2(0.62, 1.0);
  float focus = exp(-dot(fd, fd) * 2.2);
  float light = ribbons * mix(0.07, 1.0, focus) + focus * 0.17;
  // soft shoulder: highlights roll off instead of clipping
  light = 1.0 - exp(-light * 1.45);
  light += near * 0.035;
  vec3 col = mix(uDeep, uGlow, smoothstep(0.1, 0.8, light));
  float a = clamp(light * uIntensity, 0.0, 1.0);
  // fine grain against banding in the dark gradient
  a = clamp(a + (grain(gl_FragCoord.xy + fract(uTime)) - 0.5) / 160.0, 0.0, 1.0);
  gl_FragColor = vec4(col * a, a);
}
`;

/** CSS pixels per pattern unit. */
const UNIT = 420;

const DEFAULT_GLOW: Rgb = [0.55, 0.72, 0.36];
const DEFAULT_DEEP: Rgb = [0.16, 0.3, 0.17];

type Rgb = [number, number, number];

/** Resolve any CSS colour (oklch tokens included) to 0..1 sRGB via a 1px 2D canvas. */
const colorCache = new Map<string, Rgb>();

function resolveColor(value: string, fallback: Rgb): Rgb {
  const v = value.trim();
  if (!v) return fallback;
  const cached = colorCache.get(v);
  if (cached) return cached;
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return fallback;
  ctx.fillStyle = "#000";
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  const rgb: Rgb = [r / 255, g / 255, b / 255];
  colorCache.set(v, rgb);
  return rgb;
}

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.warn("[ShaderCanvas]", gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export interface ShaderCanvasProps {
  className?: string;
  /** Fraction of device pixels to render. Soft light needs little resolution. */
  resolution?: number;
  /** Frame-rate cap while animating. */
  fps?: number;
  /** Overall strength of the light, 0..1. */
  intensity?: number;
  /** Where the light gathers, in 0..1 coordinates of the element (x right, y down). */
  focus?: [number, number];
  /** Let the flow bend around the cursor. */
  interactive?: boolean;
}

export function ShaderCanvas({
  className,
  resolution = 0.5,
  fps = 30,
  intensity = 0.55,
  focus = [0.78, 0.25],
  interactive = true,
}: ShaderCanvasProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const [fx, fy] = focus;

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    // A fresh canvas per run: a context released on cleanup can't be revived,
    // and <Activity> re-runs this effect when a hidden route is shown again.
    const canvas = document.createElement("canvas");
    canvas.className = "ambient-shader__canvas";
    wrap.appendChild(canvas);

    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });
    if (!gl) {
      wrap.dataset.state = "fallback";
      canvas.remove();
      return;
    }

    const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!vs || !fs || !program) {
      wrap.dataset.state = "fallback";
      canvas.remove();
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      wrap.dataset.state = "fallback";
      canvas.remove();
      return;
    }
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const u = (name: string) => gl.getUniformLocation(program, name);
    const uRes = u("uRes");
    const uUnit = u("uUnit");
    const uTime = u("uTime");
    const uPointer = u("uPointer");
    const uPointerAmt = u("uPointerAmt");
    const uFocus = u("uFocus");
    const uIntensity = u("uIntensity");
    const uGlow = u("uGlow");
    const uDeep = u("uDeep");

    const styles = getComputedStyle(wrap);
    gl.uniform3fv(uGlow, resolveColor(styles.getPropertyValue("--ambient-glow"), DEFAULT_GLOW));
    gl.uniform3fv(uDeep, resolveColor(styles.getPropertyValue("--ambient-deep"), DEFAULT_DEEP));
    gl.uniform2f(uFocus, fx, 1 - fy);
    gl.clearColor(0, 0, 0, 0);

    // each backdrop starts at its own phase, so pages don't repeat one shape
    let time = 10 + Math.random() * 90;
    let width = 1;
    let height = 1;
    let px = 0.5;
    let py = 0.5;
    let pointerAmt = 0;
    let inView = false;
    let raf = 0;
    let last = 0;
    let disposed = false;
    const frameMs = 1000 / Math.max(1, fps);

    const draw = () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uUnit, UNIT * (canvas.width / width));
      gl.uniform1f(uTime, time);
      gl.uniform2f(uPointer, (px * width) / UNIT, (py * height) / UNIT);
      gl.uniform1f(uPointerAmt, pointerAmt);
      // on narrow blocks the light can't move away from the text, so it dims
      gl.uniform1f(uIntensity, intensity * Math.min(1, Math.max(0.5, width / 960)));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (wrap.dataset.state !== "ready") wrap.dataset.state = "ready";
    };

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const scale = Math.min(window.devicePixelRatio || 1, 2) * resolution;
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      if (reduced || !raf) draw();
    };

    const tick = (now: number) => {
      raf = 0;
      if (disposed || !inView || document.hidden) return;
      raf = requestAnimationFrame(tick);
      const elapsed = now - last;
      if (elapsed < frameMs - 1) return;
      last = now;
      time += Math.min(elapsed, 100) / 1000;

      if (interactive) {
        const p = readPointer();
        const rect = wrap.getBoundingClientRect();
        // y up, matching gl_FragCoord
        const tx = (p.x - rect.left) / rect.width;
        const ty = 1 - (p.y - rect.top) / rect.height;
        const over = p.known && p.inside && tx > -0.15 && tx < 1.15 && ty > -0.3 && ty < 1.3;
        const k = 1 - Math.exp(-elapsed / 420);
        if (p.known) {
          px += (tx - px) * k;
          py += (ty - py) * k;
        }
        pointerAmt += ((over ? 1 : 0) - pointerAmt) * (1 - Math.exp(-elapsed / 600));
      }
      draw();
    };

    const start = () => {
      if (reduced || raf || disposed || !inView || document.hidden) return;
      last = performance.now() - frameMs;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView) start();
        else stop();
      },
      { rootMargin: "64px" },
    );
    io.observe(wrap);

    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);
    // keeps the shared pointer listener alive while this backdrop exists
    const unsubscribe = interactive && !reduced ? subscribePointer(() => {}) : () => {};

    const onLost = (e: Event) => {
      e.preventDefault();
      stop();
      wrap.dataset.state = "fallback";
    };
    canvas.addEventListener("webglcontextlost", onLost);

    resize();

    return () => {
      disposed = true;
      stop();
      ro.disconnect();
      io.disconnect();
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
      delete wrap.dataset.state;
    };
  }, [reduced, resolution, fps, intensity, fx, fy, interactive]);

  return (
    <div
      ref={wrapRef}
      aria-hidden
      className={cn("ambient-shader pointer-events-none select-none", className)}
      style={{ "--ambient-fx": `${fx * 100}%`, "--ambient-fy": `${fy * 100}%` } as React.CSSProperties}
    >
      <div className="ambient-shader__fallback" />
    </div>
  );
}
