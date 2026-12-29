import { distanceToSegment, insidePolygon2, rotate2 } from '../../core/math.js';
import type { Vec2 } from '../../core/types.js';
import type { Obb } from './types.js';

export const round = (v: number, step = 0.01): number => { const r = Math.round(v / step) * step; return Math.abs(r) < 1e-9 ? 0 : Number(r.toFixed(4)); };
export const roundPoint = (p: Vec2, step = 0.01): Vec2 => [round(p[0], step), round(p[1], step)];
export const dist = (a: Vec2, b: Vec2): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const mix = (a: Vec2, b: Vec2, t: number): Vec2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Rotation (degrees, scene convention) that looks along the direction. */
export const headingOf = (dx: number, dz: number): number => ((Math.atan2(dx, dz) * 180) / Math.PI + 360) % 360;

export function obbCorners(o: Obb): Vec2[] {
  const w = o.width / 2, d = o.depth / 2;
  return ([[-w, -d], [w, -d], [w, d], [-w, d]] as Vec2[]).map(([x, z]) => { const p = rotate2(x, z, o.rotation); return [p[0] + o.x, p[1] + o.z]; });
}
/** Point of the rectangle's local space in the outer space. */
export function obbPoint(o: Obb, x: number, z: number): Vec2 { const p = rotate2(x, z, o.rotation); return [p[0] + o.x, p[1] + o.z]; }

/** Exact separating-axis test. `gap` is the clearance required between both (negative allows a small overlap). */
export function obbOverlap(a: Obb, b: Obb, gap = 0): boolean {
  const dx = b.x - a.x, dz = b.z - a.z, reach = (Math.hypot(a.width, a.depth) + Math.hypot(b.width, b.depth)) / 2 + Math.max(0, gap);
  if (dx * dx + dz * dz > reach * reach) return false;
  const axes = [rotate2(1, 0, a.rotation), rotate2(0, 1, a.rotation), rotate2(1, 0, b.rotation), rotate2(0, 1, b.rotation)];
  const half = (o: Obb, i: number, ax: Vec2): number => {
    const u = axes[i]!, v = axes[i + 1]!;
    return (o.width / 2) * Math.abs(u[0] * ax[0] + u[1] * ax[1]) + (o.depth / 2) * Math.abs(v[0] * ax[0] + v[1] * ax[1]);
  };
  return axes.every((ax) => Math.abs(dx * ax[0] + dz * ax[1]) < half(a, 0, ax) + half(b, 2, ax) + gap - 1e-6);
}
export function pointInObb(o: Obb, p: Vec2): boolean {
  const [x, z] = rotate2(p[0] - o.x, p[1] - o.z, -o.rotation);
  return Math.abs(x) <= o.width / 2 && Math.abs(z) <= o.depth / 2;
}
/** Rectangle covering a street segment. */
export function segmentObb(a: Vec2, b: Vec2, width: number, extend = 0): Obb {
  return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, width, depth: dist(a, b) + extend * 2, rotation: headingOf(b[0] - a[0], b[1] - a[1]) };
}

// ---------------------------------------------------------------- polygons

export function polygonArea(p: readonly Vec2[]): number { return Math.abs(signedArea(p)); }
function signedArea(p: readonly Vec2[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!; s += a[0] * b[1] - b[0] * a[1]; }
  return s / 2;
}
export function centroid(p: readonly Vec2[]): Vec2 {
  const area = signedArea(p);
  if (Math.abs(area) < 1e-6) return [p.reduce((s, q) => s + q[0], 0) / (p.length || 1), p.reduce((s, q) => s + q[1], 0) / (p.length || 1)];
  let x = 0, z = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!, b = p[(i + 1) % p.length]!, k = a[0] * b[1] - b[0] * a[1];
    x += (a[0] + b[0]) * k; z += (a[1] + b[1]) * k;
  }
  return [x / (6 * area), z / (6 * area)];
}
/** Keeps the part of a convex polygon where (p - origin) . normal <= limit. */
export function clipHalfPlane(poly: readonly Vec2[], origin: Vec2, normal: Vec2, limit = 0): Vec2[] {
  const side = (p: Vec2): number => (p[0] - origin[0]) * normal[0] + (p[1] - origin[1]) * normal[1] - limit, out: Vec2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!, sa = side(a), sb = side(b);
    if (sa <= 0) out.push(a);
    if ((sa < 0 && sb > 0) || (sa > 0 && sb < 0)) out.push(mix(a, b, sa / (sa - sb)));
  }
  return out;
}
/** Shrinks a convex polygon; `margin` can be different for each edge. Empty when nothing is left. */
export function insetPolygon(poly: readonly Vec2[], margin: number | ((a: Vec2, b: Vec2) => number)): Vec2[] {
  const ccw = signedArea(poly) > 0; let out: Vec2[] = poly.slice();
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!, len = dist(a, b);
    if (len < 1e-6) continue;
    const n: Vec2 = ccw ? [(b[1] - a[1]) / len, -(b[0] - a[0]) / len] : [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    out = clipHalfPlane(out, a, n, -(typeof margin === 'number' ? margin : margin(a, b)));
    if (out.length < 3) return [];
  }
  return out.map((p) => roundPoint(p));
}
/** Common area of two convex polygons. */
export function intersectConvex(a: readonly Vec2[], b: readonly Vec2[]): Vec2[] {
  const turn = signedArea(b) > 0 ? 1 : -1; let out: Vec2[] = a.slice();
  b.forEach((p, i) => { const q = b[(i + 1) % b.length]!; if (out.length > 2) out = clipHalfPlane(out, p, [(q[1] - p[1]) * turn, -(q[0] - p[0]) * turn]); });
  return out.length > 2 ? out.map((p) => roundPoint(p)) : [];
}
export const insidePolygon = (poly: readonly Vec2[], p: Vec2): boolean => insidePolygon2(p[0], p[1], poly);
export function distanceToEdges(poly: readonly Vec2[], p: Vec2): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) best = Math.min(best, distanceToSegment(p[0], p[1], poly[i]!, poly[(i + 1) % poly.length]!).distance);
  return best;
}
/** Convex rounded rectangle: exponent 2 is an ellipse, 4 a soft rectangle, large values a rectangle. */
export function superellipse(width: number, depth: number, exponent: number, steps = 32): Vec2[] {
  return Array.from({ length: steps }, (_, i) => superellipsePoint(width, depth, exponent, (i / steps) * Math.PI * 2));
}
/** Point of the border in the direction of `angle` (radians, 0 = +Z, PI/2 = +X). */
export function superellipsePoint(width: number, depth: number, exponent: number, angle: number): Vec2 {
  const s = Math.sin(angle), c = Math.cos(angle);
  const r = (Math.abs(s / (width / 2)) ** exponent + Math.abs(c / (depth / 2)) ** exponent) ** (-1 / exponent);
  return roundPoint([s * r, c * r]);
}
export const rectPolygon = (width: number, depth: number, x = 0, z = 0): Vec2[] =>
  [[x - width / 2, z - depth / 2], [x + width / 2, z - depth / 2], [x + width / 2, z + depth / 2], [x - width / 2, z + depth / 2]];

// ---------------------------------------------------------------- polylines

export const lineLength = (p: readonly Vec2[]): number => p.reduce((s, q, i) => (i ? s + dist(p[i - 1]!, q) : 0), 0);
export function pointAlong(p: readonly Vec2[], along: number): { point: Vec2; direction: Vec2 } {
  let left = Math.max(0, along);
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!, b = p[i]!, len = dist(a, b);
    if (left <= len || i === p.length - 1) return { point: mix(a, b, len ? Math.min(1, left / len) : 0), direction: len ? [(b[0] - a[0]) / len, (b[1] - a[1]) / len] : [0, 1] };
    left -= len;
  }
  return { point: p[0] ?? [0, 0], direction: [0, 1] };
}
export function distanceToLine(points: readonly Vec2[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) best = Math.min(best, distanceToSegment(x, z, points[i - 1]!, points[i]!).distance);
  return best;
}
