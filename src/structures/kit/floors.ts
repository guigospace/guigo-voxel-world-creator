import type { TextureRef } from '../../core/types.js';
import { Facade, SIDE_ROTATION, type Rect, type Side } from './facade.js';
import type { BuildingKit, Mass } from './building.js';

const UNDER = '#7A5836';
export interface FloorOptions { tex?: TextureRef; ground?: TextureRef; /** Ceiling under the roof, default true. */ ceiling?: boolean; /** Exposed ceiling beams, default true. */ beams?: boolean }
/** Slabs of every storey: textured surface over a plain underside with beams. */
export function floors(k: BuildingKit, m: Mass, o: FloorOptions = {}): void {
  const r = m.inner, b = k.b.part('floors'), tex = o.tex ?? k.style.floor;
  for (let i = 0; i < m.floors; i++) {
    const y = m.y + i * m.storey, t = i ? tex : o.ground ?? tex;
    if (y > 1) b.box([r.x0, y - 2, r.z0], [r.x1, y - 1, r.z1], UNDER);
    b.box([r.x0, y - 1, r.z0], [r.x1, y, r.z1], t);
    if (i && (o.beams ?? true)) beams(k, r, y - 4);
  }
  if (o.ceiling ?? true) { b.box([r.x0, m.top - 1, r.z0], [r.x1, m.top, r.z1], UNDER); if (o.beams ?? true) beams(k, r, m.top - 3); }
}
function beams(k: BuildingKit, r: Rect, y: number): void {
  const along = r.x1 - r.x0 >= r.z1 - r.z0, L = along ? r.x1 - r.x0 : r.z1 - r.z0, n = Math.max(1, Math.floor(L / 14)), gap = Math.floor(L / (n + 1));
  const at = (along ? r.x0 : r.z0) + Math.floor((L - gap * (n - 1)) / 2) - 1, repeat = { count: n, step: (along ? [gap, 0, 0] : [0, 0, gap]) as [number, number, number] };
  k.b.box(along ? [at, y, r.z0] : [r.x0, y, at], along ? [at + 2, y + 2, r.z1] : [r.x1, y + 2, at + 2], '#543A22', { repeat });
}

export interface StairOptions {
  /** Wall the flight leans on. */
  side: Side;
  /** First step along that wall (inner facade u); the flight goes to +u, or -u with `reverse`. */
  u?: number; reverse?: boolean;
  width?: number; from?: number; to?: number;
  /** Voxels per step: 2 = steep (default), 3 = comfortable when the wall allows. */
  run?: number;
}
/** Voxels of wall a flight needs, with landings at both ends. */
export const stairLength = (storey: number, run = 2): number => (storey / 2 - 1) * run + 17;

/** Straight flights stacked between floors, with the opening cut in each slab and railings. Steps are 0.2 m high. */
export function stairs(k: BuildingKit, m: Mass, o: StairOptions): Rect {
  const inner = new Facade(k.b, m.inner, o.side), W = o.width ?? 10, steps = Math.floor(m.storey / 2) - 1, from = o.from ?? 0, to = o.to ?? m.floors - 1;
  const run = o.run ?? (inner.length >= stairLength(m.storey, 3) + 6 ? 3 : 2), len = steps * run, start = o.u ?? 8;
  const span = (a: number, c: number): [number, number] => (o.reverse ? [inner.length - start - c, inner.length - start - a] : [start + a, start + c]);
  const open = 2 * run, tex = k.style.floor, rail = k.style.frame;
  k.b.part('stairs');
  for (let i = from; i < to; i++) {
    const y = m.y + i * m.storey, y1 = y + m.storey, [a, c] = span(open, len);
    inner.carve(a, y1 - 4, -W, c, y1, 0);
    // steps: one operation repeated
    const [s0, s1] = span(0, run);
    inner.box(s0, y - 1, -W, s1, y + 2, 0, tex, { repeat: { count: steps, step: inner.step(o.reverse ? -run : run, 2) } });
    // sloped handrail and railing around the opening
    const uAt = (n: number): number => (o.reverse ? inner.length - start - n : start + n);
    inner.poly([[uAt(run), y + 12], [uAt(len), y + 12 + 2 * (steps - 1)], [uAt(len), y + 13.5 + 2 * (steps - 1)], [uAt(run), y + 13.5]], -W, 1 - W, rail);
    const [p0] = span(run * 2, run * 2 + 1), posts = Math.floor((steps - 2) / 3);
    inner.box(p0, y + 5, -W, p0 + 1, y + 14, 1 - W, rail, { repeat: { count: posts, step: inner.step(o.reverse ? -run * 3 : run * 3, 6) } });
    const rl: [number, number] = [a, c];
    inner.box(rl[0], y1 + 8, -W - 1, rl[1], y1 + 9, -W, rail).box(rl[0], y1, -W - 1, rl[0] + 1, y1 + 8, -W, rail, { repeat: { count: Math.floor((c - a - 1) / 5) + 1, step: inner.step(5) } });
    inner.box(rl[1] - 1, y1, -W - 1, rl[1], y1 + 8, -W, rail);
    if (i === to - 1) { const [e0, e1] = span(open - 1, open); inner.box(e0, y1 + 8, -W, e1, y1 + 9, 0, rail).box(e0, y1, -W, e1, y1 + 8, 1 - W, rail).box(e0, y1, -1 - (W >> 1), e1, y1 + 8, -(W >> 1), rail); }
    const [f0] = span(-4, -3); k.b.anchor(`stairs-${k.wells.length + i - from + 1}`, 'stairs', inner.point(f0, y, -Math.floor(W / 2)), SIDE_ROTATION[o.side]);
  }
  const [a, c] = span(0, len), area = inner.area(a, c, -W - 1, 0);
  k.wells.push({ area, from: m.y + from * m.storey, to: m.y + to * m.storey });
  return area;
}
/** Interior wall 2 voxels thick along x or z with a free doorway; `at` is its first voxel, `door` the centre of the doorway. */
export function partition(k: BuildingKit, r: Rect, axis: 'x' | 'z', at: number, y: number, height: number, door: number | null, tex: TextureRef = k.style.inner): void {
  const b = k.b.part('partitions'), t = 2, w = 5, h = 21, frame = k.style.frame;
  const box = (a0: number, a1: number, y0: number, y1: number, d0: number, d1: number, x: TextureRef | null): void => {
    const from: [number, number, number] = axis === 'x' ? [a0, y0, at + d0] : [at + d0, y0, a0], to: [number, number, number] = axis === 'x' ? [a1, y1, at + d1] : [at + d1, y1, a1];
    if (x) b.box(from, to, x); else b.carve(from, to);
  };
  const [a0, a1] = axis === 'x' ? [r.x0, r.x1] : [r.z0, r.z1];
  box(a0, a1, y, y + height, 0, t, tex);
  if (door === null) return;
  box(door - w - 2, door + w + 2, y, y + h + 2, 0, t, frame);
  box(door - w, door + w + 1, y, y + h, -1, t + 1, null);
}

/** Doorway through the wall shared by two masses. `u` along that side of `m`; `clear` = width of the opening. */
export function passage(k: BuildingKit, m: Mass, side: Side, u: number, floor = 0, clear = 12, height = 22): void {
  const f = new Facade(k.b, m.rect, side), y = m.y + floor * m.storey, u0 = Math.round(u - clear / 2), T = m.wall;
  k.b.part('partitions');
  f.box(u0 - 2, y, -T, u0 + clear + 2, y + height + 2, 0, k.style.frame).carve(u0, y, -T - 1, u0 + clear, y + height, 2);
  k.b.part('floors'); f.box(u0, y - 1, -T, u0 + clear, y, 0, k.style.floor);
}
