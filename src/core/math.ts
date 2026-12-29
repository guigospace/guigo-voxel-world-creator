import type { Shape2D, Vec2, Vec3 } from './types.js';

export const clamp = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Rotates [x, z] by `degrees` with the scene convention: 0 keeps +Z, 90 turns +Z into +X. */
export function rotate2(x: number, z: number, degrees: number): Vec2 {
  const q = ((degrees % 360) + 360) % 360;
  if (q === 0) return [x, z];
  if (q === 90) return [z, -x];
  if (q === 180) return [-x, -z];
  if (q === 270) return [-z, x];
  const a = (q * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [x * c + z * s, -x * s + z * c];
}
export function distanceToSegment(px: number, pz: number, a: Vec2, b: Vec2): { distance: number; t: number } {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = dx * dx + dz * dz;
  const t = len ? clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / len, 0, 1) : 0;
  return { distance: Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t), t };
}
export function insidePolygon2(px: number, pz: number, pts: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i]!, [xj, zj] = pts[j]!;
    if (zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
/** Distance in metres from the point to the shape: 0 inside. */
export function distanceToShape(shape: Shape2D, x: number, z: number): number {
  switch (shape.shape) {
    case 'circle': return Math.max(0, Math.hypot(x - shape.x, z - shape.z) - shape.radius);
    case 'rect': {
      const [lx, lz] = rotate2(x - shape.x, z - shape.z, -(shape.rotation ?? 0));
      return Math.hypot(Math.max(0, Math.abs(lx) - shape.width / 2), Math.max(0, Math.abs(lz) - shape.depth / 2));
    }
    case 'polygon': {
      // one pass for both questions: this runs once per ground column
      const pts = shape.points, n = pts.length;
      if (!n) return Infinity;
      let best = Infinity, inside = false, bx = pts[n - 1]![0], bz = pts[n - 1]![1];
      for (let i = 0; i < n; i++) {
        const p = pts[i]!, ax = p[0], az = p[1], dx = bx - ax, dz = bz - az, qx = x - ax, qz = z - az, len = dx * dx + dz * dz;
        if (az > z !== bz > z && x < (dx * qz) / dz + ax) inside = !inside;
        let t = len ? (qx * dx + qz * dz) / len : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = qx - dx * t, ez = qz - dz * t, d = ex * ex + ez * ez;
        if (d < best) best = d;
        bx = ax; bz = az;
      }
      return inside ? 0 : Math.sqrt(best);
    }
  }
}
/** Rectangle with fully rounded sides (superellipse), a little uneven when `seed` is given: natural-looking clearings. */
export function roundedArea(x: number, z: number, width: number, depth: number, rotation = 0, seed?: number): Shape2D {
  const points: Vec2[] = [], n = 28, a = seed === undefined ? 0 : (seed % 97) / 15, r2 = (v: number): number => Math.round(v * 100) / 100 + 0;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), wobble = seed === undefined ? 1 : 1 + 0.035 * Math.sin(3 * t + a) + 0.025 * Math.sin(5 * t + a * 2.3);
    const [px, pz] = rotate2(Math.sign(c) * Math.abs(c) ** 0.7 * (width / 2) * wobble, Math.sign(s) * Math.abs(s) ** 0.7 * (depth / 2) * wobble, rotation);
    points.push([r2(x + px), r2(z + pz)]);
  }
  return { shape: 'polygon', points };
}
export function shapeCenter(shape: Shape2D): Vec2 {
  if (shape.shape !== 'polygon') return [shape.x, shape.z];
  const n = shape.points.length || 1;
  return [shape.points.reduce((s, p) => s + p[0], 0) / n, shape.points.reduce((s, p) => s + p[1], 0) / n];
}
/** Rigid transform (rotation around Y, uniform scale, then translation). */
export interface Transform { position: Vec3; rotation: number; scale: number }
export const IDENTITY: Transform = { position: [0, 0, 0], rotation: 0, scale: 1 };
export function applyTransform(t: Transform, p: Vec3): Vec3 {
  const [x, z] = rotate2(p[0] * t.scale, p[2] * t.scale, t.rotation);
  return [x + t.position[0], p[1] * t.scale + t.position[1], z + t.position[2]];
}
export function combineTransform(parent: Transform, child: Transform): Transform {
  return { position: applyTransform(parent, child.position), rotation: (((parent.rotation + child.rotation) % 360) + 360) % 360, scale: parent.scale * child.scale };
}
export function transformShape(t: Transform, s: Shape2D): Shape2D {
  if (s.shape === 'polygon') return { shape: 'polygon', points: s.points.map(([x, z]) => { const p = applyTransform(t, [x, 0, z]); return [p[0], p[2]] as Vec2; }) };
  const p = applyTransform(t, [s.x, 0, s.z]);
  if (s.shape === 'circle') return { ...s, x: p[0], z: p[2], radius: s.radius * t.scale };
  return { ...s, x: p[0], z: p[2], width: s.width * t.scale, depth: s.depth * t.scale, rotation: (s.rotation ?? 0) + t.rotation };
}
