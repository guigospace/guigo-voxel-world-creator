import type { JsonValue, SceneNode } from '../../core/types.js';
import type { Rng } from '../../core/rng.js';
import { disc, distanceTo } from '../field/grid.js';
import { SITE_RULES } from '../field/site-rules.js';
import { CELL, KIND_LAND, MAP_BIOMES, type MapBiome } from '../field/types.js';
import type { WorldMapData } from '../map.js';

/** Cells already taken by sites, roads, water and other pieces. */
export class Occupancy {
  readonly busy: Uint8Array;
  constructor(private readonly map: WorldMapData) {
    const { field: f, sites } = map;
    this.busy = new Uint8Array(f.n * f.n);
    for (let k = 0; k < this.busy.length; k++) if (f.kind[k] !== KIND_LAND || f.road[k]) this.busy[k] = 1;
    for (const s of sites) if (!SITE_RULES[s.type].sea) this.take(...this.cell(s.position[0], s.position[2]), s.radius / CELL + 0.8);
    for (const b of map.bridges) this.take(...this.cell(b.position[0], b.position[2]), 3);
  }
  cell(x: number, z: number): [number, number] { return [(x + this.map.size / 2) / CELL - 0.5, (z + this.map.size / 2) / CELL - 0.5]; }
  take(i: number, j: number, r: number): void { disc(this.map.field.n, i, j, r, (k) => { this.busy[k] = 1; }); }
  /** Lowest and highest ground under a disc, or null when something is in the way. */
  ground(i: number, j: number, r: number, allow?: (k: number) => boolean): { low: number; high: number } | null {
    let low = Infinity, high = -Infinity, free = true;
    const { n, height } = this.map.field;
    if (i < r || j < r || i > n - 1 - r || j > n - 1 - r) return null;
    disc(n, i, j, r, (k) => { if (this.busy[k] || (allow && !allow(k))) free = false; low = Math.min(low, height[k]!); high = Math.max(high, height[k]!); });
    return free ? { low, high } : null;
  }
}
const round = (v: number): number => Math.round(v * 1000) / 1000 + 0;

export function placeNode(map: WorldMapData, id: string, asset: string, params: Record<string, JsonValue>, i: number, j: number, level: number, rotation = 0, tags: string[] = []): SceneNode {
  return { id, asset, params, position: [round((i + 0.5) * CELL - map.size / 2), round(map.seaLevel + level * CELL), round((j + 0.5) * CELL - map.size / 2)], rotation, scale: map.scale, tags };
}

/** Mountain ranges: large peaks along the middle of each range, smaller ones towards its edges. */
export function mountains(map: WorldMapData, space: Occupancy, rng: Rng): SceneNode[] {
  const { field: f, scale } = map, { n } = f, inside = distanceTo((k) => !f.range[k], n), out: SceneNode[] = [], placed: { i: number; j: number; r: number }[] = [];
  const cells = rng.shuffle([...f.range.keys()].filter((k) => f.range[k] && !space.busy[k])).sort((a, b) => Math.round(inside[b]! / 1.5) - Math.round(inside[a]! / 1.5));
  for (const width of [6.5, 5, 3.5, 2.5, 2]) for (const k of cells) {
    const i = k % n, j = Math.floor(k / n), r = (width * scale) / 2 / CELL;
    if (inside[k]! < r * 0.5) continue;
    if (placed.some((o) => Math.hypot(o.i - i, o.j - j) < (o.r + r) * 0.72)) continue;
    const g = space.ground(i, j, r * 0.88);
    if (!g) continue;
    placed.push({ i, j, r });
    const cold = MAP_BIOMES[f.biome[k]!] === 'snow', seed = rng.int(1, 3), height = round(width * (width > 4 ? 0.8 : 0.72));
    const params: Record<string, JsonValue> = cold ? { seed, width, height } : f.dry[k] ? { seed, width, height: round(height * 0.85), rock: 'red', snow: false } : { seed, width, height, snow: width > 4 };
    // a hair of offset: overlapping peaks would otherwise share faces and flicker
    const nudge = ((placed.length % 7) - 3) * 0.02;
    out.push(placeNode(map, `mountain-${out.length + 1}`, cold ? 'map-snow-mountain' : 'map-mountain', params, i + nudge, j - nudge, g.low + nudge, rng.int(0, 3) * 90, ['mountain']));
  }
  for (const p of placed) space.take(p.i, p.j, p.r * 0.95);
  return out;
}

interface Cover { asset: string; params: Record<string, JsonValue>; share: number; id: string }
const COVER: Partial<Record<MapBiome, Cover[]>> = {
  forest: [{ id: 'forest', asset: 'map-forest', params: { density: 1 }, share: 0.8 }, { id: 'forest', asset: 'map-pine-forest', params: { density: 1 }, share: 0.12 }],
  jungle: [{ id: 'jungle', asset: 'map-jungle', params: { density: 1 }, share: 0.85 }],
  snow: [{ id: 'pines', asset: 'map-pine-forest', params: { density: 0.9, snow: true }, share: 0.36 }, { id: 'hill', asset: 'map-hill', params: { land: 'snow' }, share: 0.04 }],
  swamp: [{ id: 'swamp', asset: 'map-forest', params: { kind: 'dead', density: 0.7 }, share: 0.5 }],
  savanna: [{ id: 'acacias', asset: 'map-forest', params: { kind: 'acacia', density: 0.6 }, share: 0.26 }],
  desert: [{ id: 'cacti', asset: 'map-forest', params: { kind: 'cactus', density: 0.4 }, share: 0.12 }, { id: 'dunes', asset: 'map-hill', params: { land: 'sand' }, share: 0.14 }],
  plains: [{ id: 'grove', asset: 'map-forest', params: { density: 0.8 }, share: 0.1 }, { id: 'hill', asset: 'map-hill', params: { land: 'grass' }, share: 0.06 }],
};

/** Woods, dunes and hills: groups that cover each biome, on level ground so nothing floats. */
export function vegetation(map: WorldMapData, space: Occupancy, rng: Rng): SceneNode[] {
  const { field: f, scale } = map, { n } = f, out: SceneNode[] = [], count = new Map<string, number>();
  const cells = rng.shuffle([...f.kind.keys()].filter((k) => !space.busy[k] && f.shore[k]! > 1.5));
  for (const radius of [1.6, 1]) for (const k of cells) {
    const cover = COVER[MAP_BIOMES[f.biome[k]!]!], i = k % n, j = Math.floor(k / n), r = (radius * scale) / CELL;
    if (!cover || space.busy[k]) continue;
    const g = space.ground(i, j, r * 0.92, (m) => f.biome[m] === f.biome[k]);
    if (!g || g.high !== g.low) continue;
    space.take(i, j, r * 0.92);
    let roll = rng.next();
    const pick = cover.find((c) => (roll -= c.share) < 0);
    if (!pick) continue;
    const c = (count.get(pick.id) ?? 0) + 1, seed = rng.int(1, 4);
    count.set(pick.id, c);
    out.push(placeNode(map, `${pick.id}-${c}`, pick.asset, { seed, ...pick.params, ...(pick.asset === 'map-hill' ? { width: radius * 2 } : { radius }) }, i, j, g.low, rng.int(0, 3) * 90, ['nature']));
  }
  return out;
}
