import type { Rng } from '../../core/rng.js';
import type { ComposeContext, Vec3 } from '../../core/types.js';

type Ground = NonNullable<ComposeContext['ground']>;
/** Point of a gallery: position on the floor, half width and height of the hollow there. */
export interface Stop { at: Vec3; radius: number; height: number }
export interface Hall { x: number; y: number; z: number; radius: number; height: number; /** Heading of the gallery that comes in, in radians. */ heading: number; end: boolean }
export interface CaveRoute { galleries: Stop[][]; halls: Hall[] }
export interface Obstacle { x: number; z: number; radius: number }
export interface RouteOptions { length: number; width: number; branches: number; avoid: readonly Obstacle[] }

const STEP = 2;
/** Rock wanted over the ceiling, in metres. */
const CRUST = 2.2;
/** Steepest floor (metres per metre) that is walked without effort. */
const SLOPE = 0.24;

/** Half width and height along a gallery: narrow stretches between halls. */
function profile(rng: Rng, length: number, width: number, mouth: boolean): { size(d: number): [radius: number, height: number]; halls: { d: number; radius: number; height: number }[] } {
  const halls: { d: number; radius: number; height: number }[] = [];
  const hall = (d: number, big: number): void => { const radius = width * big * rng.range(1.05, 1.35); halls.push({ d, radius, height: radius * rng.range(0.85, 1.15) + 1.2 }); };
  if (mouth) for (let d = rng.range(15, 19); d < length - 13; d += rng.range(15, 22)) hall(d, rng.range(1.7, 2.5));
  hall(length - (mouth ? 6 : 4.5), mouth ? 2.9 : 1.8);
  const pinch = rng.range(0, 6);
  return {
    halls,
    size(d) {
      const wave = Math.sin(d * 0.42 + pinch) * 0.5 + 0.5, open = mouth ? Math.max(0, 1 - d / 7) * 0.4 : 0;
      let radius = width * (0.82 + wave * 0.3 + open), height = 2.7 + wave * 0.9 + open * 2.2;
      for (const h of halls) {
        const k = 1 - ((d - h.d) / (h.radius * 1.05)) ** 2;
        if (k > 0) { radius = Math.max(radius, h.radius * Math.sqrt(k)); height = Math.max(height, height + (h.height - height) * k ** 0.6); }
      }
      return [radius, height];
    },
  };
}

/** One try at walking into the rock. Every step needs enough ground over the ceiling and distance to what was dug before. */
function walk(ground: Ground, rng: Rng, start: Vec3, heading: number, length: number, width: number, o: RouteOptions, dug: readonly { stop: Stop; free: number }[]): { stops: Stop[]; halls: Hall[] } {
  const mouth = !dug.length, { size, halls: planned } = profile(rng, length, width, mouth), stops: Stop[] = [], halls: Hall[] = [], sea = ground.waterLevel;
  let [x, y, z] = start, dir = heading, bend = rng.range(-1, 1), slope = 0;
  const cover = (px: number, pz: number, r: number): number => {
    let low = ground.height(px, pz);
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; low = Math.min(low, ground.height(px + Math.sin(a) * r, pz + Math.cos(a) * r)); }
    return low;
  };
  const push = (d: number): void => { const [radius, height] = size(d); stops.push({ at: [x, y, z], radius, height }); };
  push(0);
  for (let d = STEP; d <= length; d += STEP) {
    const [radius, height] = size(d), straight = mouth && d <= 6;
    if (rng.chance(0.3)) bend = rng.range(-1, 1);
    let best: { x: number; y: number; z: number; dir: number; slope: number } | null = null, bestCost = Infinity;
    for (const turn of straight ? [0] : [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6]) {
      const a = dir + turn, nx = x + Math.sin(a) * STEP, nz = z + Math.cos(a) * STEP;
      const edge = radius * 1.45 + 3;
      if (![0, 1, 2, 3].every((k) => ground.inBounds(nx + Math.sin(a + (k * Math.PI) / 2) * edge, nz + Math.cos(a + (k * Math.PI) / 2) * edge))) continue;
      if (o.avoid.some((q) => Math.hypot(nx - q.x, nz - q.z) < q.radius + radius + 2)) continue;
      if (dug.some((q) => d > q.free && Math.hypot(nx - q.stop.at[0], nz - q.stop.at[2]) < q.stop.radius + radius * 1.2 + 1.8)) continue;
      if (stops.some((q, i) => (stops.length - i) * STEP > q.radius + radius + 5 && Math.hypot(nx - q.at[0], nz - q.at[2]) < q.radius + radius + 2.5)) continue;
      const roof = cover(nx, nz, radius * 1.15), need = mouth ? Math.min(CRUST, (d - 8) * 0.4) : CRUST;
      for (const s of straight ? [0] : [-SLOPE, -SLOPE / 2, 0, SLOPE / 2, SLOPE]) {
        const ny = y + s * STEP;
        if (sea !== null && ny < sea + 0.8) continue;
        if (roof - ny - height < need && !(mouth && d <= 8)) continue;
        const cost = Math.abs(turn - bend * 0.35) * 2 + Math.abs(s - slope) * 5 + Math.abs(s) * 1.5 + Math.max(0, 5 - (roof - ny - height)) * 0.25 + rng.next() * 0.5;
        if (cost < bestCost) { bestCost = cost; best = { x: nx, y: ny, z: nz, dir: a, slope: s }; }
      }
    }
    if (!best) break;
    ({ x, y, z, dir, slope } = best);
    push(d);
    for (const h of planned) if (Math.abs(h.d - d) < STEP / 2 + 1e-9 && !halls.some((q) => q.x === x && q.z === z)) halls.push({ x, y, z, radius: h.radius, height: h.height, heading: dir, end: h === planned[planned.length - 1] });
  }
  return { stops, halls };
}

/** Finds galleries that go into the hillside from the origin towards -Z. Null when there is not enough rock. */
export function planCave(ground: Ground, rng: Rng, o: RouteOptions): CaveRoute | null {
  const lengthOf = (s: readonly Stop[]): number => (s.length - 1) * STEP;
  let main: ReturnType<typeof walk> | null = null;
  // a shorter cave is better than one cut in the middle of a gallery
  for (const part of [1, 0.75, 0.55]) {
    const want = Math.max(20, Math.round((o.length * part) / STEP) * STEP);
    for (let i = 0; i < 14 && !main; i++) { const t = walk(ground, rng.fork(`main-${part}-${i}`), [0, 0, 2], Math.PI, want, o.width, o, []); if (lengthOf(t.stops) >= want) main = t; }
    if (main) break;
  }
  if (!main) return null;
  const galleries = [main.stops], halls = [...main.halls];
  for (let b = 0; b < o.branches; b++) {
    const r = rng.fork(`branch-${b}`);
    let best: ReturnType<typeof walk> | null = null;
    for (let i = 0; i < 16 && !best; i++) {
      const from = r.int(4, Math.max(4, main.stops.length - 5)), s = main.stops[from]!, next = main.stops[from + 1]!, dir = Math.atan2(next.at[0] - s.at[0], next.at[2] - s.at[2]), want = r.int(5, 9) * STEP;
      const dug = galleries.flatMap((g) => g.map((stop) => { const near = Math.hypot(stop.at[0] - s.at[0], stop.at[2] - s.at[2]); return { stop, free: near < s.radius + 7 ? s.radius + stop.radius + 5 : 0 }; }));
      const t = walk(ground, r.fork(`try-${i}`), s.at, dir + r.pick([-1, 1]) * r.range(1.1, 1.75), want, o.width * 0.8, { ...o, branches: 0 }, dug);
      if (lengthOf(t.stops) >= want) best = t;
    }
    if (best) { galleries.push(best.stops); halls.push(...best.halls); }
  }
  return { galleries, halls };
}
