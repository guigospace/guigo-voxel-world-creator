/** Keyboard, mouse and touch turned into simple values. */
export interface Input {
  /** Right (+1) / left and forward (+1) / back. */
  readonly right: number; readonly forward: number;
  readonly run: boolean;
  /** True once per press. */
  takeJump(): boolean;
  /** True once the mouse has been used to look around. */
  readonly mouseLook: boolean;
  /** Camera movement in pixels and zoom steps since the last call. */
  takeLook(dt: number): { dx: number; dy: number; zoom: number };
}
const STICK = 60;
/** Calmer than a drag on a touch screen. */
const MOUSE = 0.55;
/** Part of the width at each side where a free cursor keeps turning, and how fast in pixels per second. */
const EDGE = 0.04, EDGE_SPEED = 260;

export function createInput(surface: HTMLElement, onKey: (code: string) => void): Input {
  const keys = new Set<string>(), any = (...codes: string[]): number => (codes.some((c) => keys.has(c)) ? 1 : 0);
  const look = { dx: 0, dy: 0, zoom: 0 }, stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0 }, drag = { id: -1, x: 0, y: 0 };
  let jump = false;
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space') jump = true;
    onKey(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  surface.addEventListener('contextmenu', (e) => e.preventDefault());
  surface.addEventListener('wheel', (e) => { e.preventDefault(); look.zoom += Math.sign(e.deltaY); }, { passive: false });
  // moving the mouse turns the camera, no button needed. A click also captures the cursor (Esc gives it back), so it never
  // reaches the end of the screen; where the browser does not allow that, resting it at a side keeps turning
  const captured = (): boolean => document.pointerLockElement === surface;
  let mouse = false, side = 0;
  surface.addEventListener('mousemove', (e) => {
    mouse = true;
    look.dx += e.movementX * MOUSE; look.dy += e.movementY * MOUSE;
    side = captured() ? 0 : e.clientX < innerWidth * EDGE ? -1 : e.clientX > innerWidth * (1 - EDGE) ? 1 : 0;
  });
  surface.addEventListener('mouseleave', () => { side = 0; });
  surface.addEventListener('pointerdown', (e) => {
    if (captured()) return;
    if (e.pointerType === 'mouse') { void Promise.resolve(surface.requestPointerLock?.()).catch(() => {}); return; }
    surface.setPointerCapture(e.pointerId);
    // on touch screens the left half is a stick and the right half turns the camera
    if (e.pointerType === 'touch' && e.clientX < innerWidth / 2 && stick.id < 0) Object.assign(stick, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 });
    else Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY });
  });
  surface.addEventListener('pointermove', (e) => {
    if (e.pointerId === stick.id) {
      const x = (e.clientX - stick.x0) / STICK, y = (stick.y0 - e.clientY) / STICK, k = Math.max(1, Math.hypot(x, y));
      stick.x = x / k; stick.y = y / k;
    } else if (e.pointerId === drag.id) { look.dx += e.clientX - drag.x; look.dy += e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; }
  });
  const release = (e: PointerEvent): void => {
    if (e.pointerId === stick.id) Object.assign(stick, { id: -1, x: 0, y: 0 });
    if (e.pointerId === drag.id) drag.id = -1;
  };
  surface.addEventListener('pointerup', release); surface.addEventListener('pointercancel', release);
  return {
    get right() { return any('KeyD', 'ArrowRight') - any('KeyA', 'ArrowLeft') + stick.x; },
    get forward() { return any('KeyW', 'ArrowUp') - any('KeyS', 'ArrowDown') + stick.y; },
    get run() { return any('ShiftLeft', 'ShiftRight') > 0 || Math.hypot(stick.x, stick.y) > 0.95; },
    get mouseLook() { return mouse; },
    takeJump() { const j = jump; jump = false; return j; },
    takeLook(dt) { const l = { ...look, dx: look.dx + side * EDGE_SPEED * dt }; look.dx = look.dy = look.zoom = 0; return l; },
  };
}
