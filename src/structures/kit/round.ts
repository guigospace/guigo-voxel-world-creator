import type { TextureRef, Vec2 } from '../../core/types.js';
import type { BuildingKit, Mass } from './building.js';

/** Round tapered tower centred on (x, z). Radii and heights in voxels. */
export interface RoundTower {
  x: number; z: number;
  y0: number; y1: number;
  r0: number; r1: number;
  wall: number;
  /** Square around the base: gives `door` and `windowAt` their facades. */
  mass: Mass;
  radiusAt(y: number): number;
}
/** Walls of a round tower: textured outside, plain inside. */
export function roundTower(k: BuildingKit, o: { x?: number; z?: number; y1: number; r0: number; r1: number; wall?: number; tex?: TextureRef; storey?: number; floors?: number }): RoundTower {
  const x = o.x ?? 0, z = o.z ?? 0, wall = o.wall ?? 3, b = k.b.part('walls'), h = o.y1;
  b.cylinder([x, 0, z], h, o.r0 - 1, k.style.inner, { radiusTop: o.r1 - 1, hollow: wall - 1 }).cylinder([x, 0, z], h, o.r0, o.tex ?? k.style.wall, { radiusTop: o.r1, hollow: 1.6 });
  const mass = k.mass({ id: 'tower', virtual: true, rect: { x0: x - o.r0, z0: z - o.r0, x1: x + o.r0 + 1, z1: z + o.r0 + 1 }, wall: wall + 4, ...(o.storey ? { storey: o.storey } : {}), floors: o.floors ?? 1 });
  return { x, z, y0: 0, y1: h, r0: o.r0, r1: o.r1, wall, mass, radiusAt: (y) => o.r0 + ((o.r1 - o.r0) * y) / Math.max(1, h - 1) };
}
/** Disc slab whose walking surface is `y`. */
export function roundFloor(k: BuildingKit, t: RoundTower, y: number, tex: TextureRef = k.style.floor): void {
  const r = t.radiusAt(y) - t.wall + 0.5;
  k.b.part('floors');
  if (y > 1) k.b.cylinder([t.x, y - 2, t.z], 1, r, '#7A5836');
  k.b.cylinder([t.x, y - 1, t.z], 1, r, tex);
}
const sector = (x: number, z: number, r0: number, r1: number, a0: number, a1: number): Vec2[] => {
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 15)), pts: Vec2[] = [], at = (r: number, a: number): Vec2 => [round(x + 0.5 + r * Math.sin((a * Math.PI) / 180)), round(z + 0.5 + r * Math.cos((a * Math.PI) / 180))];
  for (let i = 0; i <= n; i++) pts.push(at(r1, a0 + ((a1 - a0) * i) / n));
  for (let i = n; i >= 0; i--) pts.push(at(r0, a0 + ((a1 - a0) * i) / n));
  return pts;
};
const round = (n: number): number => Math.round(n * 100) / 100;

/**
 * Spiral stairs along the inner wall from `y0` to `y1` (0.2 m steps), opening every slab in `slabs` on the way.
 * `angle` is where the first step starts (0 = front). Returns the angle where it arrives.
 */
export function spiralStairs(k: BuildingKit, t: RoundTower, o: { y0: number; y1: number; angle?: number; width?: number; perStep?: number; slabs?: readonly number[]; tex?: TextureRef }): number {
  const w = o.width ?? 9, da = o.perStep ?? 22.5, steps = Math.round((o.y1 - o.y0) / 2), tex = o.tex ?? k.style.floor, start = o.angle ?? 60, b = k.b.part('stairs');
  const wedge = (i: number): [number, number] => [start + i * da, start + (i + 1) * da];
  for (const slab of o.slabs ?? []) for (let i = 0; i < steps - 1; i++) {
    const top = o.y0 + 2 * (i + 1);
    if (top > slab - 24 && top < slab) { const [a0, a1] = wedge(i), r = t.radiusAt(slab) - t.wall; b.extrude('y', sector(t.x, t.z, r - w - 0.5, r + 0.3, a0, a1), slab - 2, slab, 'dirt', { mode: 'carve' }); }
  }
  for (let i = 0; i < steps; i++) {
    const top = o.y0 + 2 * (i + 1), [a0, a1] = wedge(i), r = t.radiusAt(top) - t.wall;
    if (i < steps - 1) b.extrude('y', sector(t.x, t.z, r - w, r + 0.8, a0 - 1, a1 + 1), top - 2, top, tex);
    const am = (((a0 + a1) / 2) * Math.PI) / 180;
    if (i % 2 && i < steps - 1) { const x = Math.round(t.x + (r - w) * Math.sin(am)), z = Math.round(t.z + (r - w) * Math.cos(am)); b.box([x, top, z], [x + 1, top + 9, z + 1], k.style.frame); }
  }
  return (start + steps * da) % 360;
}
/** Conical or bell-shaped roof with eaves, returns the apex height. */
export function coneRoof(k: BuildingKit, x: number, z: number, y: number, radius: number, height: number, tex: TextureRef = k.style.roof, finial: TextureRef | null = 'gold'): number {
  const flare = Math.round(height * 0.18), mid = radius * 0.72, b = k.b.part('roof');
  b.cylinder([x, y, z], flare, radius, tex, { radiusTop: mid, hollow: 5 }).cylinder([x, y + flare, z], height - flare, mid, tex, { radiusTop: 0.6, hollow: 4 });
  if (finial) b.box([x, y + height, z], [x + 1, y + height + 7, z + 1], finial).cells([[x + 1, y + height + 2, z], [x - 1, y + height + 2, z], [x, y + height + 2, z + 1], [x, y + height + 2, z - 1]], finial);
  return y + height;
}
