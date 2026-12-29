import type { BlueprintBuilder } from '../core/builder.js';
import type { OpCommon, TextureRef, Vec2 } from '../core/types.js';

/** Floor plan of a tower or block, in voxels. `square` may be a rectangle (`r` along X, `rz` along Z). */
export interface Plan {
  kind: 'round' | 'square' | 'octagon';
  r: number; rz?: number;
  x?: number; z?: number;
  mirror?: 'x' | 'z' | 'xz';
}
/** Point on the outline: outward direction in degrees, sideways offset and distance from the centre. */
export interface Spot { angle: number; offset: number; dist: number }

const extra = (p: Plan, more: OpCommon = {}): OpCommon => ({ ...(p.mirror ? { mirror: p.mirror } : {}), ...more });
export const grown = (p: Plan, by: number): Plan => ({ ...p, r: p.r + by, ...(p.rz === undefined ? {} : { rz: p.rz + by }) });

function octagon(p: Plan): Vec2[] {
  const R = p.r / Math.cos(Math.PI / 8);
  return Array.from({ length: 8 }, (_, i): Vec2 => {
    const a = ((i + 0.5) * Math.PI) / 4;
    return [round(R * Math.sin(a) + (p.x ?? 0)), round(R * Math.cos(a) + (p.z ?? 0))];
  });
}
const round = (v: number): number => Math.round(v * 1000) / 1000;

/** Solid prism over the plan. */
export function fill(b: BlueprintBuilder, p: Plan, y0: number, y1: number, tex: TextureRef, more: OpCommon = {}): void {
  if (y1 <= y0) return;
  const x = p.x ?? 0, z = p.z ?? 0, rz = p.rz ?? p.r, e = extra(p, more);
  if (p.kind === 'square') b.box([x - p.r, y0, z - rz], [x + p.r, y1, z + rz], tex, e);
  else if (p.kind === 'round') b.cylinder([x - 0.5, y0, z - 0.5], y1 - y0, p.r, tex, e);
  else b.extrude('y', octagon(p), y0, y1, tex, e);
}
export const hollowOut = (b: BlueprintBuilder, p: Plan, y0: number, y1: number): void => fill(b, p, y0, y1, 'stone', { mode: 'carve' });

/** Rectangle leaving the outline outwards: covers distances `d0`..`d1` (relative to the outline) and `half` voxels to each side. */
export function radial(p: Plan, s: Spot, d0: number, d1: number, half: number): Vec2[] {
  const a = (s.angle * Math.PI) / 180, dx = Math.sin(a), dz = Math.cos(a), x = p.x ?? 0, z = p.z ?? 0;
  const at = (d: number, o: number): Vec2 => [round(x + dx * (s.dist + d) + dz * (s.offset + o)), round(z + dz * (s.dist + d) - dx * (s.offset + o))];
  return [at(d0, -half), at(d1, -half), at(d1, half), at(d0, half)];
}
/** Extruded `radial` rectangle. */
export function radialBox(b: BlueprintBuilder, p: Plan, s: Spot, d0: number, d1: number, half: number, y0: number, y1: number, tex: TextureRef, more: OpCommon = {}): void {
  if (y1 > y0) b.extrude('y', radial(p, s, d0, d1, half), y0, y1, tex, extra(p, more));
}
/** Spot in a direction; for square plans the direction should be a multiple of 90. */
export function spot(p: Plan, angle: number, offset = 0): Spot {
  const a = (((angle % 360) + 360) % 360), side = Math.round(a / 90) % 4;
  if (p.kind !== 'square') return { angle: a, offset, dist: p.r };
  return { angle: a, offset, dist: side % 2 ? p.r : p.rz ?? p.r };
}
/** Evenly spaced spots around the outline, about `spacing` voxels apart. On square plans the corners stay free by `corner` voxels. */
export function around(p: Plan, spacing: number, corner = 0): Spot[] {
  if (p.kind !== 'square') {
    const n = Math.max(6, Math.round((2 * Math.PI * p.r) / spacing / 4) * 4);
    return Array.from({ length: n }, (_, i) => spot(p, (i * 360) / n));
  }
  return [0, 90, 180, 270].flatMap((angle) => {
    const half = angle % 180 ? p.rz ?? p.r : p.r, room = 2 * (half - corner), n = Math.max(1, Math.round(room / spacing)), step = room / n;
    return Array.from({ length: n }, (_, i) => spot(p, angle, -half + corner + step * (i + 0.5)));
  });
}
