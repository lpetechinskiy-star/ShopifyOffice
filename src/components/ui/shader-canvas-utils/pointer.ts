/**
 * One shared pointer source for every ambient effect (cursor glow, shader
 * backdrops). A single passive listener on window, attached only while
 * something is subscribed, so effects never stack their own handlers.
 * Consumers read the latest position inside their own animation frames;
 * subscribers are only woken so they can restart a paused loop.
 */

export interface PointerState {
  x: number;
  y: number;
  /** a mouse/pen pointer is over the document */
  inside: boolean;
  /** at least one position has been seen */
  known: boolean;
}

type Listener = (p: PointerState) => void;

const state: PointerState = { x: 0, y: 0, inside: false, known: false };
const listeners = new Set<Listener>();

function emit() {
  for (const l of listeners) l(state);
}

function onMove(e: PointerEvent) {
  if (e.pointerType === "touch") return;
  state.x = e.clientX;
  state.y = e.clientY;
  state.inside = true;
  state.known = true;
  emit();
}

function onLeave() {
  if (!state.inside) return;
  state.inside = false;
  emit();
}

function onOut(e: MouseEvent) {
  // relatedTarget is null when the pointer leaves the window itself
  if (!e.relatedTarget) onLeave();
}

function attach() {
  window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("mouseout", onOut, { passive: true });
  window.addEventListener("blur", onLeave);
}

function detach() {
  window.removeEventListener("pointermove", onMove);
  document.removeEventListener("mouseout", onOut);
  window.removeEventListener("blur", onLeave);
}

export function subscribePointer(listener: Listener): () => void {
  if (listeners.size === 0) attach();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) detach();
  };
}

export function readPointer(): Readonly<PointerState> {
  return state;
}
