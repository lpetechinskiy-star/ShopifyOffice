import * as THREE from "three";

/**
 * Lets a torn-down office renderer be garbage-collected.
 *
 * The office shares module-level resources between canvases (materials(),
 * the texture cache, cached geometries). Every WebGLRenderer that draws one
 * of them adds a 'dispose' listener to it, and three.js only removes that
 * listener when the resource itself is disposed. The shared resources live
 * for the whole session, so each renderer that was ever created stayed
 * reachable through them: its scene, its canvas, and through closures the
 * overlay DOM of the page it belonged to. About 1 MB of heap and a WebGL
 * context were kept per visit to Overview or AI Office.
 *
 * `trackRenderer` records the 'dispose' listeners a renderer adds while it
 * works and removes exactly those when the renderer is disposed (React Three
 * Fiber disposes it when the canvas is finally unmounted). Nothing else about
 * rendering or resource sharing changes.
 */

// three's generic listener signatures don't fit a pass-through wrapper
type Dispatcher = {
  addEventListener(type: string, listener: unknown): void;
  removeEventListener(type: string, listener: unknown): void;
};
type Entry = { target: Dispatcher; listener: unknown };

let recording: Entry[] | null = null;

// Patched once at module load, deliberately not inside trackRenderer: a
// closure created there would keep that first renderer's scope alive.
const proto = THREE.EventDispatcher.prototype as unknown as Dispatcher;
const addListener = proto.addEventListener;
proto.addEventListener = function (this: Dispatcher, type: string, listener: unknown) {
  if (recording && type === "dispose") recording.push({ target: this, listener });
  return addListener.call(this, type, listener);
};

/** Renderer entry points during which three.js registers 'dispose' listeners. */
const ENTRY_POINTS = [
  "render",
  "compile",
  "compileAsync",
  "setRenderTarget",
  "initTexture",
  "initRenderTarget",
  "copyTextureToTexture",
  "copyFramebufferToTexture",
] as const;

export function trackRenderer(gl: THREE.WebGLRenderer) {
  const entries: Entry[] = [];
  const target = gl as unknown as Record<string, unknown>;

  for (const name of ENTRY_POINTS) {
    const original = target[name];
    if (typeof original !== "function") continue;
    target[name] = function (this: unknown, ...args: unknown[]) {
      const previous = recording;
      recording = entries;
      try {
        return original.apply(this, args);
      } finally {
        recording = previous;
      }
    };
  }

  const dispose = gl.dispose;
  gl.dispose = function (this: THREE.WebGLRenderer) {
    dispose.call(this);
    for (const { target: t, listener } of entries) t.removeEventListener("dispose", listener);
    entries.length = 0;
  };
}
