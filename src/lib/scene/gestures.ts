// Gestes : tap = extraire, appui maintenu ou glissé = tourner la planète,
// pincement ou molette = zoom. Chaque doigt est suivi séparément pour que
// taper à plusieurs doigts compte autant de taps.
export interface GestureHandlers {
  tap(x: number, y: number): void;
  /** Le joueur tient la planète (prise en main visible). */
  grab(active: boolean): void;
  rotate(dx: number, dy: number): void;
  /** Lâcher : vitesse en pixels par seconde. */
  release(vx: number, vy: number): void;
  zoom(factor: number): void;
}

const HOLD_MS = 230;
const DRAG_PX = 9;
const VELOCITY_WINDOW_MS = 90;

interface Finger {
  x: number;
  y: number;
  readonly startX: number;
  readonly startY: number;
  mode: 'pending' | 'turn';
  timer: ReturnType<typeof setTimeout>;
  trail: { x: number; y: number; at: number }[];
}

export function bindGestures(element: HTMLElement, handlers: GestureHandlers): () => void {
  const fingers = new Map<number, Finger>();
  const turning = () => [...fingers.values()].filter((f) => f.mode === 'turn');

  const startTurn = (finger: Finger) => {
    if (finger.mode === 'turn') return;
    clearTimeout(finger.timer);
    finger.mode = 'turn';
    handlers.grab(true);
  };

  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    element.setPointerCapture(e.pointerId);
    const finger: Finger = {
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      mode: 'pending',
      timer: setTimeout(() => startTurn(finger), HOLD_MS),
      trail: [],
    };
    fingers.set(e.pointerId, finger);
  };

  const move = (e: PointerEvent) => {
    const finger = fingers.get(e.pointerId);
    if (!finger) return;
    const dx = e.clientX - finger.x;
    const dy = e.clientY - finger.y;
    if (finger.mode === 'pending' && Math.hypot(e.clientX - finger.startX, e.clientY - finger.startY) > DRAG_PX) startTurn(finger);
    if (finger.mode === 'pending') return;
    const others = turning().filter((f) => f !== finger);
    if (others[0]) {
      const before = Math.hypot(finger.x - others[0].x, finger.y - others[0].y);
      const after = Math.hypot(e.clientX - others[0].x, e.clientY - others[0].y);
      if (before > 10 && after > 10) handlers.zoom(after / before);
    } else {
      handlers.rotate(dx, dy);
    }
    finger.x = e.clientX;
    finger.y = e.clientY;
    finger.trail.push({ x: e.clientX, y: e.clientY, at: e.timeStamp });
    finger.trail = finger.trail.filter((p) => e.timeStamp - p.at < VELOCITY_WINDOW_MS);
  };

  const end = (e: PointerEvent, cancelled: boolean) => {
    const finger = fingers.get(e.pointerId);
    if (!finger) return;
    clearTimeout(finger.timer);
    fingers.delete(e.pointerId);
    if (finger.mode === 'pending') {
      if (!cancelled) handlers.tap(e.clientX, e.clientY);
      return;
    }
    if (turning().length > 0) return;
    const first = finger.trail.find((p) => e.timeStamp - p.at < VELOCITY_WINDOW_MS);
    const seconds = first ? Math.max(0.016, (e.timeStamp - first.at) / 1000) : 1;
    handlers.release(first ? (finger.x - first.x) / seconds : 0, first ? (finger.y - first.y) / seconds : 0);
    handlers.grab(false);
  };

  const up = (e: PointerEvent) => end(e, false);
  const cancel = (e: PointerEvent) => end(e, true);
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    handlers.zoom(Math.exp(-e.deltaY * 0.0012));
  };
  const block = (e: Event) => e.preventDefault();

  element.addEventListener('pointerdown', down);
  element.addEventListener('pointermove', move);
  element.addEventListener('pointerup', up);
  element.addEventListener('pointercancel', cancel);
  element.addEventListener('wheel', wheel, { passive: false });
  element.addEventListener('contextmenu', block);
  return () => {
    fingers.forEach((f) => clearTimeout(f.timer));
    element.removeEventListener('pointerdown', down);
    element.removeEventListener('pointermove', move);
    element.removeEventListener('pointerup', up);
    element.removeEventListener('pointercancel', cancel);
    element.removeEventListener('wheel', wheel);
    element.removeEventListener('contextmenu', block);
  };
}
