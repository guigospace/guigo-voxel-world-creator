import type { Vec2 } from '../core/types.js';

export interface Nearest { distance: number; segment: number; t: number }
const BIN = 8;

/** Finds the closest segment of a long polyline fast, for points up to `reach` metres away. */
export class PolylineIndex {
  readonly x0: number; readonly z0: number; readonly x1: number; readonly z1: number;
  private readonly bins = new Map<number, number[]>();
  private readonly hit: Nearest = { distance: 0, segment: 0, t: 0 };

  constructor(readonly points: readonly Vec2[], readonly reach: number) {
    const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
    const lo = (v: number[]): number => v.reduce((a, b) => Math.min(a, b), Infinity), hi = (v: number[]): number => v.reduce((a, b) => Math.max(a, b), -Infinity);
    this.x0 = lo(xs) - reach; this.x1 = hi(xs) + reach; this.z0 = lo(zs) - reach; this.z1 = hi(zs) + reach;
    for (let i = 0; i < Math.max(1, points.length - 1); i++) {
      const a = points[i], b = points[i + 1] ?? a;
      if (!a || !b) continue;
      for (let bx = Math.floor((Math.min(a[0], b[0]) - reach) / BIN); bx <= Math.floor((Math.max(a[0], b[0]) + reach) / BIN); bx++)
        for (let bz = Math.floor((Math.min(a[1], b[1]) - reach) / BIN); bz <= Math.floor((Math.max(a[1], b[1]) + reach) / BIN); bz++) {
          const k = this.key(bx, bz), list = this.bins.get(k);
          if (list) list.push(i); else this.bins.set(k, [i]);
        }
    }
  }
  private key(bx: number, bz: number): number { return (bx + 100_000) * 200_003 + bz + 100_000; }
  /** Segments that may be within reach of the point. */
  candidates(x: number, z: number): readonly number[] | undefined { return this.bins.get(this.key(Math.floor(x / BIN), Math.floor(z / BIN))); }
  /** Reused result object, or null beyond `reach`. */
  nearest(x: number, z: number): Nearest | null {
    const list = this.candidates(x, z);
    if (!list) return null;
    let best = this.reach * this.reach, seg = -1, bt = 0;
    for (const i of list) {
      const a = this.points[i]!, b = this.points[i + 1] ?? a, dx = b[0] - a[0], dz = b[1] - a[1], len = dx * dx + dz * dz;
      let t = len ? ((x - a[0]) * dx + (z - a[1]) * dz) / len : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, d = ex * ex + ez * ez;
      if (d <= best) { best = d; seg = i; bt = t; }
    }
    if (seg < 0) return null;
    this.hit.distance = Math.sqrt(best); this.hit.segment = seg; this.hit.t = bt;
    return this.hit;
  }
}

/** Points every `step` metres along the line, ends and corners kept. */
export function resample(points: readonly Vec2[], step: number): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!, b = points[i + 1]!, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  const last = points[points.length - 1];
  if (last) out.push([last[0], last[1]]);
  return out;
}
/** Rounds the corners (Chaikin), keeping both ends. */
export function smoothLine(points: readonly Vec2[], passes = 2): Vec2[] {
  let p = points.slice();
  for (let i = 0; i < passes && p.length > 2; i++) {
    const q: Vec2[] = [p[0]!];
    for (let k = 0; k < p.length - 1; k++) {
      const a = p[k]!, b = p[k + 1]!;
      if (k > 0) q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      if (k < p.length - 2) q.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    q.push(p[p.length - 1]!); p = q;
  }
  return p;
}
/** Moving average that keeps both ends exactly where they are. */
export function smoothProfile(values: readonly number[], radius: number): number[] {
  const n = values.length, sum = [0];
  for (const v of values) sum.push(sum[sum.length - 1]! + v);
  return values.map((_, i) => { const r = Math.min(radius, i, n - 1 - i); return (sum[i + r + 1]! - sum[i - r]!) / (2 * r + 1); });
}
