import type { BlueprintBuilder } from '../core/builder.js';
import type { Rng } from '../core/rng.js';
import type { Blueprint, OpCommon, TextureRef } from '../core/types.js';
import { PARAPET } from './dims.js';
import { around, fill, grown, hollowOut, radialBox, type Plan, type Spot } from './plan.js';
import { shaded, type FortressStyle } from './styles.js';

/** Finished blueprint as plain JSON data (also turns -0 into 0). */
export const finish = (b: BlueprintBuilder): Blueprint => JSON.parse(JSON.stringify(b.done())) as Blueprint;

/** Stone teeth that carry an overhang of 2 voxels ending at height `y`. */
export function corbels(b: BlueprintBuilder, p: Plan, y: number, s: FortressStyle): void {
  const g = grown(p, 2);
  fill(b, g, y - 1, y, s.trim, { mode: 'fill' });
  for (const c of around(p, 4)) {
    radialBox(b, p, c, -1, 1, 1, y - 5, y - 3, s.trim);
    radialBox(b, p, c, -1, 2, 1, y - 3, y - 1, s.trim);
  }
}
/** Parapet with merlons around a deck whose floor is at `y`. Returns the top height. */
export function battlement(b: BlueprintBuilder, p: Plan, y: number, s: FortressStyle): number {
  const g = grown(p, 2), top = y + PARAPET + s.merlon.length, gaps = around(g, 8, 2.5);
  fill(b, g, y, top - 1, s.upper);
  fill(b, g, top - 1, top, s.trim);
  hollowOut(b, p, y, top);
  s.merlon.forEach((inset, i) => {
    for (const c of gaps) radialBox(b, g, c, -4, 2, 1.5 + inset, y + PARAPET + i, y + PARAPET + i + 1, s.wall, { mode: 'carve' });
  });
  // pointed merlons also taper on the inside, otherwise corners of square towers look heavy
  return top;
}
/** Closed top storey with small windows and a pointed roof or dome. Returns the top height. */
export function roofedCrown(b: BlueprintBuilder, p: Plan, y: number, s: FortressStyle, kind: 'cone' | 'dome'): number {
  const g = grown(p, 2), h = 10, x = p.x ?? 0, z = p.z ?? 0, m: OpCommon = p.mirror ? { mirror: p.mirror } : {};
  fill(b, g, y, y + h, s.upper);
  fill(b, grown(p, 3), y + h - 1, y + h, s.trim);
  for (const c of around(g, 11, 3)) opening(b, g, c, y + 3, 5, 1, s.window, s.trim);
  const rise = Math.round(p.r * s.roofRise), y1 = y + h;
  if (kind === 'dome') {
    b.ellipsoid([x - 0.5, y1, z - 0.5], [p.r + 1, Math.round(p.r * 1.15), p.r + 1], s.roof, m);
    b.cylinder([x - 0.5, y1 + Math.round(p.r * 1.15) - 1, z - 0.5], 5, 1.2, s.accent, { radiusTop: 0.6, ...m });
    return y1 + Math.round(p.r * 1.15) + 4;
  }
  if (p.kind === 'square') {
    const rz = p.rz ?? p.r;
    b.roof('hip', [x - p.r - 4, z - rz - 4], [x + p.r + 4, z + rz + 4], y1, 2, shaded(s.roof, 0.85), m);
    b.roof('pyramid', [x - p.r - 2, z - rz - 2], [x + p.r + 2, z + rz + 2], y1 + 1, rise, s.roof, m);
  } else {
    b.cylinder([x - 0.5, y1, z - 0.5], 1, p.r + 4, shaded(s.roof, 0.85), m);
    b.cylinder([x - 0.5, y1 + 1, z - 0.5], 3, p.r + 3.5, s.roof, { radiusTop: p.r + 1.5, ...m });
    b.cylinder([x - 0.5, y1 + 4, z - 0.5], rise - 3, p.r + 1.2, s.roof, { radiusTop: 0.8, ...m });
  }
  b.box([x - 1, y1 + rise - 1, z - 1], [x, y1 + rise + 5, z], s.accent, m);
  return y1 + rise + 5;
}
/** Recess with a framed dark or lit back: arrow slits (half 0.5) and windows. */
export function opening(b: BlueprintBuilder, p: Plan, c: Spot, y: number, height: number, half: number, back: TextureRef, frame?: TextureRef): void {
  if (frame) {
    radialBox(b, p, c, -2, 0.2, half + 1, y - 1, y, frame, { mode: 'paint' });
    radialBox(b, p, c, -2, 0.2, half + 1, y + height, y + height + 1, frame, { mode: 'paint' });
  }
  radialBox(b, p, c, -3.4, -1.2, half + 0.5, y, y + height, back, { mode: 'paint' });
  radialBox(b, p, c, -1.2, 1, half, y, y + height, back, { mode: 'carve' });
}
/** Doorway through a wall `depth` voxels thick, with a cut arch and a trim ring. */
export function doorway(b: BlueprintBuilder, p: Plan, c: Spot, y: number, height: number, half: number, depth: number, trim: TextureRef): void {
  radialBox(b, p, c, -depth, 0.3, half + 1, y, y + height + 1, trim, { mode: 'paint' });
  radialBox(b, p, c, -depth - 0.5, 1.5, half, y, y + height - 2, trim, { mode: 'carve' });
  radialBox(b, p, c, -depth - 0.5, 1.5, half - 1, y + height - 2, y + height, trim, { mode: 'carve' });
}
/** Vertical cloth on the +Z side, hanging from `y` down, front surface at `z`. */
export function hangingCloth(b: BlueprintBuilder, x: number, y: number, z: number, half: number, length: number, s: FortressStyle, more: OpCommon = {}): void {
  b.box([x - half - 1, y, z], [x + half + 1, y + 1, z + 1], s.timber, more);
  b.box([x - half, y - length, z], [x + half, y, z + 1], s.cloth, { ...more, motion: { kind: 'hang' } });
  for (let i = 0; i < half; i++) b.box([x - half + i, y - length - i - 1, z], [x + half - i, y - length - i, z + 1], s.cloth, { ...more, motion: { kind: 'hang' } });
  const c = y - Math.round(length * 0.45), e = Math.max(1, half - 2);
  for (let i = -e; i <= e; i++) { const w = e - Math.abs(i) + 1; b.box([x - w, c + i, z], [x + w, c + i + 1, z + 1], s.accent, { ...more, mode: 'paint' }); }
}
/** Pole with a waving flag, foot at (x, y, z). */
export function flag(b: BlueprintBuilder, x: number, y: number, z: number, height: number, s: FortressStyle, more: OpCommon = {}): void {
  b.box([x, y, z], [x + 1, y + height, z + 1], s.timber, more);
  const top = y + height, wave: OpCommon = { ...more, motion: { kind: 'flag' } };
  b.box([x + 1, top - 6, z], [x + 4, top - 1, z + 1], s.cloth, wave).box([x + 4, top - 7, z + 1], [x + 7, top - 2, z + 2], s.cloth, wave).box([x + 7, top - 6, z], [x + 10, top - 3, z + 1], s.cloth, wave);
}
/** Ladder on the inside of the +Z wall: `z` is the wall surface. */
export function ladder(b: BlueprintBuilder, x: number, z: number, y0: number, y1: number, tex: TextureRef): void {
  b.box([x - 2, y0, z - 1], [x - 1, y1, z], tex).box([x + 1, y0, z - 1], [x + 2, y1, z], tex);
  b.box([x - 1, y0 + 1, z - 1], [x + 1, y0 + 2, z], tex, { repeat: { count: Math.max(1, Math.floor((y1 - y0) / 2)), step: [0, 2, 0] } });
}

/** Single blocks of another tone, so big walls do not look flat. `at` returns a random surface box corner. */
export function weather(b: BlueprintBuilder, rng: Rng, count: number, size: [number, number, number], lo: [number, number, number], hi: [number, number, number], tex: TextureRef): void {
  for (let i = 0; i < count; i++) {
    const x = rng.int(lo[0], hi[0]), y = rng.int(lo[1], hi[1]), z = rng.int(lo[2], hi[2]);
    b.box([x, y, z], [x + size[0], y + size[1], z + size[2]], shaded(tex, rng.pick([0.82, 0.9, 1.09, 1.15])), { mode: 'paint' });
  }
}
/** Broken edges and moss for the ruined style. Bites stay above `floor`; `round` follows a circle instead of a rectangle. */
export function ruin(b: BlueprintBuilder, rng: Rng, decay: number, half: [number, number], top: number, floor: number, round = false): void {
  if (decay <= 0) return;
  b.part('damage');
  const n = Math.round(2 + (decay * (half[0] + half[1])) / 8);
  for (let i = 0; i < n; i++) {
    const side = rng.chance(half[0] / (half[0] + half[1]));
    let sx = side ? rng.range(-half[0], half[0]) : rng.pick([-1, 1]) * half[0], sz = side ? rng.pick([-1, 1]) * half[1] : rng.range(-half[1], half[1]);
    const turn = rng.range(0, Math.PI * 2);
    if (round) { sx = Math.sin(turn) * half[0]; sz = Math.cos(turn) * half[1]; }
    const r = rng.range(4, 5 + decay * 6), y = Math.max(floor + r, top - rng.range(0, 3));
    b.ellipsoid([Math.round(sx), Math.round(y), Math.round(sz)], [r, r, r], 'stone', { mode: 'carve', noise: 0.5, noiseSeed: rng.int(1, 999) });
  }
  for (let i = 0; i < n; i++)
    b.ellipsoid([rng.int(-half[0], half[0]), rng.int(0, floor), rng.pick([-1, 1]) * half[1]], [rng.int(3, 7), rng.int(2, 6), 3], 'moss', { mode: 'paint', noise: 0.8, noiseSeed: i + 1 });
}
