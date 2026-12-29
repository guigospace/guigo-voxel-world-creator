import { rotate2 } from '../core/math.js';
import type { Rng } from '../core/rng.js';
import type { Footprint, JsonValue, Vec2 } from '../core/types.js';
import type { NavGrid } from './nav-grid.js';
import { SITE_RULES } from './site-rules.js';

export interface Site {
  /** Node id, unique in the document. */
  id: string; asset: string; name?: string; params: Record<string, JsonValue>;
  x: number; z: number; rotation: number;
  /** Unrotated footprint. */
  width: number; depth: number;
  settlement: boolean;
  /** Ground range inside the footprint, share under water and median level. */
  relief: number; wet: number; level: number;
  /** Entrances in the model's own axes: position on the footprint edge and outward direction in degrees. */
  gates: { x: number; z: number; rotation: number }[];
}
/** Size along world X and Z after rotation (multiples of 90). */
export const siteExtent = (s: { width: number; depth: number; rotation: number }): Vec2 => {
  const [x1, z1] = rotate2(s.width / 2, s.depth / 2, s.rotation), [x2, z2] = rotate2(s.width / 2, -s.depth / 2, s.rotation);
  return [2 * Math.max(Math.abs(x1), Math.abs(x2)), 2 * Math.max(Math.abs(z1), Math.abs(z2))];
};
export interface GatePoint { site: Site; x: number; z: number; dx: number; dz: number }
/** Entrances in world metres with their outward direction. */
export const siteGates = (s: Site): GatePoint[] => s.gates.map((g) => { const [x, z] = rotate2(g.x, g.z, s.rotation), [dx, dz] = rotate2(0, 1, g.rotation + s.rotation); return { site: s, x: s.x + x, z: s.z + z, dx, dz }; });

const ROTATIONS = [0, 90, 180, 270] as const;
export interface Survey { relief: number; level: number; wet: number }
/** Heights under a rectangle (plus margin). */
export function survey(grid: NavGrid, x: number, z: number, w: number, d: number, margin = 3): Survey {
  const hw = w / 2 + margin, hd = d / 2 + margin, sx = Math.max(grid.cell, (2 * hw) / 14), sz = Math.max(grid.cell, (2 * hd) / 14), hs: number[] = [];
  let wet = 0, n = 0;
  for (let a = -hw; a <= hw + 1e-6; a += sx) for (let b = -hd; b <= hd + 1e-6; b += sz) { const i = grid.at(x + a, z + b); hs.push(grid.height[i]!); wet += grid.wet[i]!; n++; }
  hs.sort((p, q) => p - q);
  return { relief: hs[Math.floor((n - 1) * 0.97)]! - hs[Math.floor((n - 1) * 0.03)]!, level: hs[n >> 1]!, wet: wet / n };
}

export interface SiteQuery { asset: string; footprint: Footprint; settlement: boolean; rotation?: number; first: boolean; expected: number }
/** Best free place for a footprint, or null when nothing fits. Lower cost = flatter, drier, better spread and in a liked biome. */
export function findSite(grid: NavGrid, taken: readonly Site[], q: SiteQuery, rng: Rng): { x: number; z: number; rotation: number; survey: Survey } | null {
  const rule = SITE_RULES[q.asset] ?? {}, { width: W, depth: D } = grid, step = Math.max(5, Math.min(W, D) / 44), { width: w, depth: d } = q.footprint, ideal = Math.sqrt((W * D) / (q.expected + 1));
  const rotations = q.rotation !== undefined ? [q.rotation] : rule.shore ? ROTATIONS : w === d ? [0] : [0, 90];
  let best: { x: number; z: number; rotation: number; survey: Survey } | null = null, bestCost = Infinity;
  for (const rotation of rotations) {
    const [ew, ed] = siteExtent({ width: w, depth: d, rotation }), edge = q.settlement ? 8 : 4, mx = W / 2 - ew / 2 - edge, mz = D / 2 - ed / 2 - edge;
    if (mx < 0 || mz < 0) continue;
    for (let gx = -Math.floor(mx / step); gx <= mx / step; gx++) for (let gz = -Math.floor(mz / step); gz <= mz / step; gz++) {
      const x = Math.round(gx * step) + 0, z = Math.round(gz * step) + 0, roll = rng.next();
      let cost = roll * 1.5, near = Infinity, clash = false;
      for (const s of taken) {
        const [sw, sd] = siteExtent(s), gapX = Math.abs(x - s.x) - (ew + sw) / 2, gapZ = Math.abs(z - s.z) - (ed + sd) / 2;
        if (Math.max(gapX, gapZ) < 10) { clash = true; break; }
        near = Math.min(near, Math.hypot(Math.max(0, gapX), Math.max(0, gapZ)));
      }
      if (clash) continue;
      if (near < ideal * 0.8) cost += (1 - near / (ideal * 0.8)) * 5;
      if (q.first) cost += (Math.hypot(x, z) / Math.max(W, D)) * 6;
      if (cost >= bestCost) continue;
      const v = survey(grid, x, z, ew, ed, q.settlement ? 9 : 5);
      if (rule.shore) {
        // water behind, land in front
        const [bx, bz] = rotate2(0, -d * 0.36, rotation), [fx, fz] = rotate2(0, d * 0.2, rotation), narrow = rotation % 180 === 0;
        const back = survey(grid, x + bx, z + bz, narrow ? w * 0.7 : d * 0.2, narrow ? d * 0.2 : w * 0.7, 0), front = survey(grid, x + fx, z + fz, narrow ? w * 0.8 : d * 0.5, narrow ? d * 0.5 : w * 0.8, 0);
        if (back.wet < 0.6 || front.wet > 0.15) continue;
        cost += (1 - back.wet) * 8 + front.wet * 20 + front.relief * 0.8;
        v.level = front.level; v.relief = front.relief;
      } else {
        // a stream may cross a settlement, but only when there is no dry place
        if (v.wet > (q.settlement ? 0.07 : 0.004)) continue;
        if (v.wet > 0.004) cost += 7 + v.wet * 120;
        cost += rule.hillside ? Math.abs(v.relief - 9) * 0.6 : v.relief * (q.settlement ? 1.3 : 0.9) + (q.settlement ? Math.max(0, v.relief - 6) * 1.5 + Math.max(0, v.level - 14) * 0.2 : 0);
        const sea = grid.terrain.waterLevel; if (rule.deep && sea !== null && v.level - sea < rule.deep) cost += 12;
        if (rule.high) cost -= Math.min(6, v.level * 0.12);
      }
      if (rule.biomes && !rule.biomes.includes(grid.terrain.columns.field.biome(x, z, v.level))) cost += 6;
      if (cost < bestCost) { bestCost = cost; best = { x, z, rotation, survey: v }; }
    }
  }
  return best;
}
/** Rotation (multiple of 90, same axis as `rotation` when the footprint is not square) whose front looks towards a point and is not blocked by water. */
export function faceTowards(grid: NavGrid, x: number, z: number, w: number, d: number, rotation: number, target: Vec2): number {
  const options = w === d ? ROTATIONS : [rotation, (rotation + 180) % 360], len = Math.hypot(target[0] - x, target[1] - z) || 1;
  let best = rotation, score = -Infinity;
  for (const r of options) {
    const [dx, dz] = rotate2(0, 1, r), px = x + dx * (d / 2 + 6), pz = z + dz * (d / 2 + 6), i = grid.at(px, pz), outside = Math.abs(px) > grid.width / 2 - 3 || Math.abs(pz) > grid.depth / 2 - 3;
    const s = (dx * (target[0] - x) + dz * (target[1] - z)) / len - (grid.wet[i]! > 0 ? 3 : 0) - (outside ? 3 : 0) - Math.abs(grid.height[i]! - grid.height[grid.at(x, z)]!) * 0.08;
    if (s > score) { score = s; best = r; }
  }
  return best;
}
