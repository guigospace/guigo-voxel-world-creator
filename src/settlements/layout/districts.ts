import type { Rng } from '../../core/rng.js';
import type { Vec2 } from '../../core/types.js';
import { dist } from './geometry.js';
import type { DistrictKind, StreetNetwork } from './types.js';

export interface DistrictOptions {
  /** Districts to use besides `market` and `residential`; empty = chosen by size. */
  kinds?: readonly DistrictKind[];
  /** Direction of the water in degrees (0 = +Z), so docks and crafts go there. */
  waterside?: number | null;
}
export interface DistrictMap { anchors: { kind: DistrictKind; at: Vec2; reach: number }[]; at(x: number, z: number): DistrictKind }

/** Splits the settlement into districts: the market around the square, the others around anchor points. */
export function createDistricts(net: Pick<StreetNetwork, 'width' | 'depth' | 'squares'>, options: DistrictOptions, rng: Rng): DistrictMap {
  const W = net.width / 2, D = net.depth / 2, small = Math.min(W, D) * 2, sq = net.squares[0], water = options.waterside ?? null;
  const kinds = options.kinds?.length ? options.kinds
    : (small < 75 ? [] : small < 130 ? ['craft', 'noble'] : small < 170 ? ['centre', 'craft', 'noble', 'religious', 'poor'] : ['centre', 'craft', 'noble', 'religious', 'poor', 'craft']) as DistrictKind[];
  const wanted: DistrictKind[] = water !== null && !kinds.includes('docks') ? [...kinds, 'docks'] : [...kinds];
  const polar = (deg: number, r: number): Vec2 => [Math.sin((deg * Math.PI) / 180) * W * r, Math.cos((deg * Math.PI) / 180) * D * r];
  const mirror = rng.pick([-1, 1]), base: Partial<Record<DistrictKind, [number, number, number]>> = {
    // angle, distance from the middle (0..1), reach (fraction of the size)
    noble: [180 - 38 * mirror, 0.68, 0.3], religious: [95 * mirror, 0.42, 0.17], craft: [48 * mirror, 0.72, 0.27],
    poor: [-70 * mirror, 0.85, 0.28], docks: [water ?? 180, 0.95, 0.3],
  };
  const seen = new Map<DistrictKind, number>(), anchors: DistrictMap['anchors'] = [];
  for (const kind of wanted) {
    const b = base[kind], again = seen.get(kind) ?? 0; seen.set(kind, again + 1);
    if (!b) continue;
    let angle = b[0] + rng.range(-14, 14) + again * 110 * mirror;
    // noble houses stay away from the water, crafts go near it
    if (water !== null && kind === 'noble' && Math.abs(((angle - water + 540) % 360) - 180) < 70) angle += 180;
    anchors.push({ kind, at: polar(angle, b[1]), reach: b[2] * small });
  }
  // a single district fills everything (one block)
  const only = !sq && options.kinds?.length === 1 ? options.kinds[0]! : null;
  const marketReach = !sq ? 0 : sq.size * 0.5 + Math.max(13, small * 0.05), centre = wanted.includes('centre') ? small * 0.24 : 0;
  return {
    anchors,
    at(x, z) {
      const p: Vec2 = [x, z], d = dist(p, sq?.center ?? [0, 0]);
      if (only) return only;
      if (d < marketReach) return 'market';
      if (water !== null) { const a = (water * Math.PI) / 180, s = x * Math.sin(a) + z * Math.cos(a); if (s > (Math.abs(Math.sin(a)) * W + Math.abs(Math.cos(a)) * D) - 30) return 'docks'; }
      let best: DistrictKind | null = null, score = 1;
      for (const q of anchors) { const s = dist(p, q.at) / q.reach; if (s < score) { score = s; best = q.kind; } }
      if (d < centre && best !== 'religious') return 'centre';
      return best ?? 'residential';
    },
  };
}
