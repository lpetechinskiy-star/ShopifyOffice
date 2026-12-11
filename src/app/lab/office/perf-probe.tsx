"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";

export interface PerfStats {
  fps: number;
  calls: number;
  triangles: number;
  textures: number;
  geometries: number;
  programs: number;
}

/**
 * Development-only frame statistics for the lab: frames per second and what
 * one whole frame costs (every pass of the effect composer, the floor
 * reflection and shadow maps included). three resets its counters at each
 * render() call, so they are reset here once per frame instead.
 */
export function PerfProbe({ onStats }: { onStats: (s: PerfStats) => void }) {
  const get = useThree((s) => s.get);
  const last = useRef({ calls: 0, triangles: 0 });
  const fps = useRef({ frames: 0, since: 0, value: 0 });

  useEffect(() => {
    const { gl, scene } = get();
    gl.info.autoReset = false;
    // inspection hook for capture scripts (the lab only runs in development)
    (window as unknown as { __office: unknown }).__office = { gl, scene };
    return () => {
      gl.info.autoReset = true;
    };
  }, [get]);

  // first in the frame: what the previous frame drew, then start counting
  useFrame(({ gl }) => {
    last.current = {
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
    };
    gl.info.reset();
    const f = fps.current;
    f.frames++;
    const now = performance.now();
    if (now - f.since >= 500) {
      f.value = (f.frames * 1000) / (now - f.since);
      f.frames = 0;
      f.since = now;
      onStats({
        fps: f.value,
        calls: last.current.calls,
        triangles: last.current.triangles,
        textures: gl.info.memory.textures,
        geometries: gl.info.memory.geometries,
        programs: gl.info.programs?.length ?? 0,
      });
    }
  }, -1000);
  return null;
}

export function PerfOverlay({ stats }: { stats: PerfStats | null }) {
  if (!stats) return null;
  return (
    <div
      data-testid="perf"
      data-calls={stats.calls}
      data-triangles={stats.triangles}
      style={{
        position: "fixed",
        top: 8,
        right: 8,
        zIndex: 200,
        padding: "6px 9px",
        borderRadius: 8,
        background: "rgba(10,10,10,0.78)",
        color: "#d8f5b0",
        font: "11px/1.45 ui-monospace, monospace",
        pointerEvents: "none",
        whiteSpace: "pre",
      }}
    >
      {`${stats.fps.toFixed(0).padStart(3)} fps\n${stats.calls} calls\n${(stats.triangles / 1000).toFixed(0)}k tris\n${stats.textures} tex · ${stats.geometries} geo · ${stats.programs} prog`}
    </div>
  );
}
