import { distanceToSegment, distanceToShape } from '../core/math.js';
import type { JsonValue, Vec2 } from '../core/types.js';

/** Area kept free of vegetation: a circle, a rectangle or a strip along a line. Metres. */
export type AvoidArea =
  | { x: number; z: number; radius: number }
  | { x: number; z: number; width: number; depth: number; rotation?: number }
  | { points: Vec2[]; width: number };

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** Reads the JSON param, ignoring malformed entries. */
export function parseAvoid(value: JsonValue): AvoidArea[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
    if (Array.isArray(v.points)) return isNumber(v.width) && v.points.length > 0 && v.points.every((p) => Array.isArray(p) && isNumber(p[0]) && isNumber(p[1]));
    return isNumber(v.x) && isNumber(v.z) && (isNumber(v.radius) || (isNumber(v.width) && isNumber(v.depth)));
  }) as unknown as AvoidArea[];
}
const distance = (a: AvoidArea, x: number, z: number): number => {
  if ('points' in a) {
    let best = a.points.length === 1 ? Math.hypot(x - a.points[0]![0], z - a.points[0]![1]) : Infinity;
    for (let i = 1; i < a.points.length; i++) best = Math.min(best, distanceToSegment(x, z, a.points[i - 1]!, a.points[i]!).distance);
    return best - a.width / 2;
  }
  if ('radius' in a) return Math.hypot(x - a.x, z - a.z) - a.radius;
  return distanceToShape({ shape: 'rect', x: a.x, z: a.z, width: a.width, depth: a.depth, rotation: a.rotation ?? 0 }, x, z);
};
/** Fast "is this circle clear" test over many areas: long strips are split and everything is binned. */
export class AvoidIndex {
  private readonly bins = new Map<string, AvoidArea[]>();
  constructor(areas: readonly AvoidArea[], private readonly bin = 16, private readonly reach = 6) {
    for (const a of areas) {
      if ('points' in a && a.points.length > 2) for (let i = 1; i < a.points.length; i++) this.add({ points: [a.points[i - 1]!, a.points[i]!], width: a.width });
      else this.add(a);
    }
  }
  private add(a: AvoidArea): void {
    let xs: number[], zs: number[], r: number;
    if ('points' in a) { xs = a.points.map((p) => p[0]); zs = a.points.map((p) => p[1]); r = a.width / 2; } else { xs = [a.x]; zs = [a.z]; r = 'radius' in a ? a.radius : Math.hypot(a.width, a.depth) / 2; }
    r += this.reach;
    for (let i = Math.floor((Math.min(...xs) - r) / this.bin); i <= Math.floor((Math.max(...xs) + r) / this.bin); i++)
      for (let j = Math.floor((Math.min(...zs) - r) / this.bin); j <= Math.floor((Math.max(...zs) + r) / this.bin); j++) {
        const k = `${i},${j}`, list = this.bins.get(k);
        if (list) list.push(a); else this.bins.set(k, [a]);
      }
  }
  /** True when a circle of radius `r` (up to 6 m) touches no area. */
  clear(x: number, z: number, r: number): boolean {
    const list = this.bins.get(`${Math.floor(x / this.bin)},${Math.floor(z / this.bin)}`);
    return !list || list.every((a) => distance(a, x, z) >= Math.min(r, this.reach));
  }
}
