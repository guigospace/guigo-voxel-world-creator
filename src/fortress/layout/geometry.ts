import { distanceToSegment, insidePolygon2, rotate2 } from '../../core/math.js';
import type { Vec2 } from '../../core/types.js';

/**
 * Wall outlines are closed lists of vertices that start at the front-left corner and go front-right, back-right, back-left.
 * Edge i joins vertex i to vertex i + 1; edge 0 is always the front (+Z).
 */
export type Outline = Vec2[];

const DEG = 180 / Math.PI;
export const wrap = (a: number): number => ((((a + 180) % 360) + 360) % 360) - 180;
export const tidy = (v: number, digits = 4): number => { const k = 10 ** digits, r = Math.round(v * k) / k; return r === 0 ? 0 : r; };

/** Rotation (degrees) that makes a piece on the edge a-b face outwards. */
export const edgeRotation = (a: Vec2, b: Vec2): number => tidy(((Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * DEG) + 360) % 360, 6);
export const edgeLength = (a: Vec2, b: Vec2): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const pointOn = (a: Vec2, b: Vec2, distance: number): Vec2 => { const l = edgeLength(a, b) || 1; return [a[0] + ((b[0] - a[0]) * distance) / l, a[1] + ((b[1] - a[1]) * distance) / l]; };

export const rectangle = (width: number, depth: number): Outline => { const w = width / 2, d = depth / 2; return [[-w, d], [w, d], [w, -d], [-w, -d]]; };

/** Rectangle with its corners cut by an arc of `cut` metres made of `chords` straight walls. The four sides stay centred. */
export function cutRectangle(width: number, depth: number, cut: number, chords: number): Outline {
  const w = width / 2, d = depth / 2, out: Outline = [];
  const corner = (cx: number, cz: number, from: number): void => {
    for (let i = 0; i <= chords; i++) { const a = (from + (90 * i) / chords) / DEG; out.push([tidy(cx + Math.sin(a) * cut), tidy(cz + Math.cos(a) * cut)]); }
  };
  corner(w - cut, d - cut, 0); corner(w - cut, -d + cut, 90); corner(-w + cut, -d + cut, 180); corner(-w + cut, d - cut, 270);
  return [out[out.length - 1]!, ...out.slice(0, -1)];
}
/** Regular polygon with a flat front edge. `radii` multiplies each vertex radius; the front two should stay equal. */
export function polygon(sides: number, width: number, depth: number, radii: readonly number[] = []): Outline {
  const step = 360 / sides;
  return Array.from({ length: sides }, (_, i): Vec2 => {
    const a = (-step / 2 + i * step) / DEG, k = radii[i] ?? 1;
    return [tidy((Math.sin(a) * width * k) / 2), tidy((Math.cos(a) * depth * k) / 2)];
  });
}
/** Star fort: replaces each corner by an arrow-shaped bastion of `reach` metres. Every joint is a vertex. */
export function starOutline(base: Outline, shoulder: number, reach: number): Outline {
  const n = base.length, out: Outline = [];
  for (let i = 0; i < n; i++) {
    const p = base[i]!, before = base[(i + n - 1) % n]!, after = base[(i + 1) % n]!, l = Math.hypot(p[0], p[1]);
    out.push(pointOn(p, before, shoulder), [p[0] + (p[0] / l) * reach, p[1] + (p[1] / l) * reach], pointOn(p, after, shoulder));
  }
  // edge 0 must be the front: it starts at the second shoulder of vertex 0
  return [...out.slice(2), ...out.slice(0, 2)].map(([x, z]): Vec2 => [tidy(x), tidy(z)]);
}
/** Moves every edge by `by` metres along its normal (negative = inwards). For outlines without very sharp corners. */
export function offsetOutline(o: Outline, by: number): Outline {
  const n = o.length;
  return o.map((p, i): Vec2 => {
    const r0 = (edgeRotation(o[(i + n - 1) % n]!, p)) / DEG, r1 = edgeRotation(p, o[(i + 1) % n]!) / DEG;
    const nx = Math.sin(r0) + Math.sin(r1), nz = Math.cos(r0) + Math.cos(r1), l2 = (nx * nx + nz * nz) / 2 || 1;
    return [tidy(p[0] + (nx * by) / l2), tidy(p[1] + (nz * by) / l2)];
  });
}
export const outlineBounds = (o: Outline): { x0: number; x1: number; z0: number; z1: number } => ({
  x0: Math.min(...o.map((p) => p[0])), x1: Math.max(...o.map((p) => p[0])), z0: Math.min(...o.map((p) => p[1])), z1: Math.max(...o.map((p) => p[1])),
});
export function distanceToOutline(o: Outline, x: number, z: number): number {
  return Math.min(...o.map((p, i) => distanceToSegment(x, z, p, o[(i + 1) % o.length]!).distance));
}
export const insideOutline = (o: Outline, x: number, z: number): boolean => insidePolygon2(x, z, o);

/** Rotated rectangle on the ground. */
export interface Slot { x: number; z: number; width: number; depth: number; rotation: number }
export function slotCorners(s: Slot, grow = 0): Vec2[] {
  const w = s.width / 2 + grow, d = s.depth / 2 + grow;
  return ([[-w, d], [w, d], [w, -d], [-w, -d]] as Vec2[]).map(([x, z]) => { const q = rotate2(x, z, s.rotation); return [q[0] + s.x, q[1] + s.z]; });
}
/** Separating axis test between two rotated rectangles, `gap` metres apart. */
export function slotsOverlap(a: Slot, b: Slot, gap = 0): boolean {
  const ca = slotCorners(a, gap), cb = slotCorners(b);
  for (const c of [ca, cb]) for (let i = 0; i < 2; i++) {
    const ax = c[i + 1]![0] - c[i]![0], az = c[i + 1]![1] - c[i]![1];
    const pa = ca.map((p) => p[0] * ax + p[1] * az), pb = cb.map((p) => p[0] * ax + p[1] * az);
    if (Math.max(...pa) <= Math.min(...pb) + 1e-6 || Math.max(...pb) <= Math.min(...pa) + 1e-6) return false;
  }
  return true;
}
