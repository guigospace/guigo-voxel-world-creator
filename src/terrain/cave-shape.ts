import { rotate2 } from '../core/math.js';
import type { TerrainEdit, Vec2 } from '../core/types.js';
import { LandNoise } from './noise.js';
import { PolylineIndex } from './polyline.js';

export type CaveEdit = Extract<TerrainEdit, { type: 'cave' }>;
/** Floor and ceiling of a cave over one point, in metres. */
export interface CaveSection { floor: number; ceiling: number }

/** Widest that the noise makes a gallery, as a multiple of its radius. */
const REACH = 1.45;
const at = (list: number | readonly number[], i: number): number => (typeof list === 'number' ? list : (list[Math.min(i, list.length - 1)] ?? 2));

/**
 * Shape of natural caves: galleries whose walls, floor and ceiling wander, instead of a tube. Edits with the same `seed` and
 * `origin` are one cave: their floors blend where they meet. The noise lives in the frame of `origin`, so a cave keeps its
 * shape when it is moved or turned.
 */
export class CaveShape {
  private readonly groups: { noise: LandNoise; origin: NonNullable<CaveEdit['origin']>; rough: number; edit: CaveEdit; lines: { edit: CaveEdit; index: PolylineIndex }[] }[] = [];
  constructor(edits: readonly CaveEdit[]) {
    const byKey = new Map<string, (typeof this.groups)[number]>();
    for (const edit of edits) {
      if (!edit.points.length) continue;
      const origin = edit.origin ?? { x: 0, z: 0 }, key = JSON.stringify([edit.seed ?? 1, origin]);
      let g = byKey.get(key);
      if (!g) { g = { noise: new LandNoise((edit.seed ?? 1) + 977), origin, rough: edit.roughness ?? 0.5, edit, lines: [] }; byKey.set(key, g); this.groups.push(g); }
      const widest = Math.max(...edit.points.map((_, i) => at(edit.radius, i)));
      g.lines.push({ edit, index: new PolylineIndex(edit.points.map((p): Vec2 => [p[0], p[2]]), widest * REACH) });
    }
  }
  get lowest(): number { return Math.min(Infinity, ...this.groups.flatMap((g) => g.lines.flatMap((l) => l.edit.points.map((p) => p[1] - 1)))); }
  touches(x0: number, z0: number, x1: number, z1: number): boolean {
    return this.groups.some((g) => g.lines.some(({ index: i }) => i.x0 <= x1 && i.x1 >= x0 && i.z0 <= z1 && i.z1 >= z0));
  }
  /** Sections over a point, one per storey, with the edit that gives the textures. */
  sections(x: number, z: number): (CaveSection & { edit: CaveEdit })[] {
    const out: (CaveSection & { edit: CaveEdit })[] = [];
    for (const g of this.groups) {
      const found: { floor: number; ceiling: number; weight: number; u: number }[] = [];
      let wide = NaN, fine = 0, dome = 0, bumps = 0;
      const scale = g.origin.scale ?? 1;
      for (const { edit, index } of g.lines) for (const i of index.candidates(x, z) ?? []) {
        const a = edit.points[i]!, b = edit.points[i + 1] ?? a, dx = b[0] - a[0], dz = b[2] - a[2], len = dx * dx + dz * dz;
        const t = len ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[2]) * dz) / len)) : 0, d = Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t);
        const ra = at(edit.radius, i), rb = at(edit.radius, i + 1), r = ra + (rb - ra) * t;
        if (d >= r * REACH) continue;
        if (Number.isNaN(wide)) {
          const [lx, lz] = rotate2(x - g.origin.x, z - g.origin.z, -(g.origin.rotation ?? 0)), X = lx / scale, Z = lz / scale;
          wide = g.noise.fbm(X, Z, 6.5, 3) * g.rough; fine = g.noise.fbm(X + 91, Z - 37, 2.6, 2) * g.rough;
          dome = g.noise.fbm(X - 53, Z + 71, 9, 2) * g.rough; bumps = g.noise.fbm(X + 211, Z + 19, 4.5, 2) * g.rough;
        }
        const u = d / (r * Math.min(REACH, Math.max(0.6, 1 + wide * 1.1 + fine * 0.35)));
        if (u >= 1) continue;
        const ha = at(edit.height, i), hb = at(edit.height, i + 1), y = a[1] + (b[1] - a[1]) * t;
        found.push({ floor: y, ceiling: y + (ha + (hb - ha) * t) * Math.sqrt(1 - u ** 3) * (1 + dome * 0.6 + fine * 0.5), weight: (1 - u * u) ** 2 + 1e-4, u });
      }
      found.sort((p, q) => p.floor - q.floor);
      for (let i = 0; i < found.length;) {
        // everything that overlaps in height is one storey
        let ceiling = found[i]!.ceiling, sum = 0, weight = 0, u = 1, j = i;
        for (; j < found.length && found[j]!.floor < ceiling; j++) { const f = found[j]!; ceiling = Math.max(ceiling, f.ceiling); sum += f.floor * f.weight; weight += f.weight; u = Math.min(u, f.u); }
        // the floor is uneven and climbs towards the walls, where rubble gathers
        const edge = Math.max(0, (u - 0.62) / 0.38), floor = sum / weight + (bumps * 0.7 + edge * edge * (1.1 + fine * 1.6)) * scale;
        if (ceiling - floor > 0.7 * scale) out.push({ floor, ceiling, edit: g.edit });
        i = Math.max(j, i + 1);
      }
    }
    return out;
  }
}
