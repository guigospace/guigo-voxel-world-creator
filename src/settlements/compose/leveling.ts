import type { TerrainEdit, Vec2 } from '../../core/types.js';
import { samplePoints, type Blocked, type StreetNetwork } from '../layout/index.js';
import type { ComposeContext } from './spec.js';

const MAX_SLOPE = 0.8;
/** Water, its shore, cliffs and what is outside the map. */
export function blockedBy(ground: ComposeContext['ground']): Blocked | null {
  if (!ground) return null;
  const cache = new Map<string, boolean>();
  return (x, z) => {
    const i = Math.round(x), j = Math.round(z), key = `${i},${j}`, known = cache.get(key);
    if (known !== undefined) return known;
    const wet = ([[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]] as Vec2[]).some(([a, b]) => ground.isWater(i + a, j + b));
    const bad = !ground.inBounds(i, j) || wet || ground.slope(i, j) > MAX_SLOPE;
    cache.set(key, bad);
    return bad;
  };
}
/** Gentle ground is softened into one platform; hills keep their relief. Every building gets a level pad of its own when the scene is resolved. */
export function levelGround(net: StreetNetwork, ground: ComposeContext['ground'], walled = false): { edits: TerrainEdit[]; terraces: boolean } {
  const area = { shape: 'polygon' as const, points: net.boundary };
  if (!ground) return { edits: [{ type: 'flatten', area, height: 0, falloff: 'auto' }], terraces: false };
  const xs = net.boundary.map((p) => p[0]), zs = net.boundary.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, d = Math.max(...zs) - z0;
  const pts = samplePoints({ x: x0 + w / 2, z: z0 + d / 2, width: w, depth: d, rotation: 0 }, 6), h = pts.filter(([x, z]) => ground.inBounds(x, z)).map(([x, z]) => ground.height(x, z)).sort((a, b) => a - b);
  if (!h.length || pts.some(([x, z]) => ground.isWater(x, z)) || h[h.length - 1]! - h[0]! > 3) return { edits: [], terraces: true };
  return { edits: [{ type: 'flatten', area, height: h[h.length >> 1]!, falloff: 'auto', keep: walled ? 0 : 0.5 }], terraces: false };
}
