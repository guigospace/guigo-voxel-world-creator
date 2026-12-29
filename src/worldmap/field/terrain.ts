import { clamp, smoothstep } from '../../core/math.js';
import { Noise2, Rng } from '../../core/rng.js';
import { biomeIndex, mountainRanges, paintBiomes } from './climate.js';
import { blur, components, disc, distanceTo } from './grid.js';
import { landFunction } from './land.js';
import { carveRivers } from './rivers.js';
import { CELL, KIND_LAND, KIND_RIVER, KIND_SEA, MAP_BIOMES, type MapEdit, type MapField, type MapOptions } from './types.js';

/** Disc of ground that must exist under a landmark, in cells. */
export interface ForcedGround { i: number; j: number; radius: number }

/** Builds land, heights, biomes and rivers from the seed alone. Sculpting, sites and roads come later on the same raster. */
export function buildField(o: MapOptions): MapField {
  const n = Math.round(o.size / CELL), N = n * n, landAt = landFunction(o.format, o.seed), kind = new Uint8Array(N);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) kind[j * n + i] = landAt((i + 0.5) / n, (j + 0.5) / n) > 0 ? KIND_LAND : KIND_SEA;
  clean(kind, n, o.format === 'archipelago' ? 14 : 26);
  const land = [...kind.keys()].filter((k) => kind[k] === KIND_LAND), shore = shoreDistance(kind, n);

  // elevation in voxels: beach, rolling hills, then the ranges
  const rng = new Rng(o.seed).fork('relief'), hills = new Noise2(rng.childSeed()), range = mountainRanges(n, o.seed, o.climate, o.relief, land, shore), inside = distanceTo((k) => !range[k], n);
  let e: Float32Array = new Float32Array(N);
  for (const k of land) {
    const u = (k % n) / n, v = Math.floor(k / n) / n;
    e[k] = 1 + smoothstep(1, 8, shore[k]!) * o.relief * (smoothstep(0.36, 0.72, hills.fbm(u * 5, v * 5, 3)) * 4.2 + Math.min(4, inside[k]!) * 0.7);
  }
  e = blur(e, n, 3);
  const height = new Int16Array(N);
  for (const k of land) height[k] = shore[k]! <= 1.5 ? 1 : Math.max(1, Math.round(e[k]!));
  const { biome, dry } = paintBiomes(n, o.seed, o.climate, land, range, e, shore);
  carveRivers(n, o.seed, kind, height, e, shore, Math.round(clamp(land.length / (N * 0.075), 0, 7)));
  for (let k = 0; k < N; k++) if (kind[k] !== KIND_LAND) range[k] = 0;
  return { n, size: o.size, kind, height, biome, range, dry, shore, road: new Uint8Array(N), plateau: new Uint8Array(N), owner: new Int8Array(N).fill(-1) };
}

/** Applies the terrain edits and the ground of the landmarks to a finished field, so the rest of the map stays the same. */
export function sculptField(f: MapField, edits: readonly MapEdit[], forced: readonly ForcedGround[]): void {
  if (!edits.length && !forced.length) return;
  const { n } = f, delta = new Float32Array(n * n), solid = new Uint8Array(n * n), created: number[] = [];
  for (const e of edits) if (e.type !== 'biome') {
    const r = Math.max(1, e.radius * n), amount = ((e.amount ?? 1) / CELL) * (e.type === 'raise' ? 1 : -1);
    disc(n, e.u * n - 0.5, e.v * n - 0.5, r, (k, d) => { delta[k] = delta[k]! + amount * (1 - smoothstep(0.45, 1, d / r)); });
  }
  for (const g of forced) disc(n, g.i, g.j, g.radius, (k) => { solid[k] = 1; });
  const before = f.kind.slice();
  for (let k = 0; k < n * n; k++) {
    if (!delta[k] && !solid[k]) continue;
    // the sea bed is one or two steps down, deeper away from the coast
    const level = before[k] === KIND_SEA ? -Math.min(3, Math.ceil(f.shore[k]! / 4)) : f.height[k]!, wanted = Math.round(level + delta[k]!);
    if (before[k] === KIND_RIVER && !solid[k] && wanted >= 1) continue;
    const land = solid[k] === 1 || wanted >= 1;
    if (land && before[k] === KIND_SEA) created.push(k);
    f.kind[k] = land ? KIND_LAND : KIND_SEA;
    f.height[k] = land ? Math.max(1, wanted, before[k] === KIND_RIVER ? f.height[k]! + 1 : 1) : 0;
    if (!land) f.range[k] = 0;
  }
  // new land takes the biome of the nearest old land
  const old = [...before.keys()].filter((k) => before[k] !== KIND_SEA && k % 3 === 0);
  for (const k of created) {
    let best = Infinity;
    for (const m of old) { const d = ((m % n) - (k % n)) ** 2 + (Math.floor(m / n) - Math.floor(k / n)) ** 2; if (d < best) { best = d; f.biome[k] = MAP_BIOMES[f.biome[m]!] === 'mountain' ? 0 : f.biome[m]!; } }
  }
  for (const e of edits) if (e.type === 'biome' && e.biome) {
    const id = biomeIndex(e.biome);
    disc(n, e.u * n - 0.5, e.v * n - 0.5, Math.max(1, e.radius * n), (k) => { f.biome[k] = id; f.dry[k] = 0; f.range[k] = e.biome === 'mountain' && f.kind[k] === KIND_LAND ? 1 : e.biome === 'snow' ? f.range[k]! : 0; });
  }
  f.shore = shoreDistance(f.kind, n);
}

/** Land: cells to the sea. Sea: cells to the land. */
function shoreDistance(kind: Uint8Array, n: number): Float32Array {
  const toSea = distanceTo((k) => kind[k] === KIND_SEA, n), toLand = distanceTo((k) => kind[k] !== KIND_SEA, n);
  return toSea.map((d, k) => (kind[k] === KIND_SEA ? toLand[k]! : d));
}

/** Drops specks of land and puddles. */
function clean(kind: Uint8Array, n: number, smallest: number): void {
  for (const c of components(kind, n, KIND_LAND)) if (c.length < smallest) for (const k of c) kind[k] = KIND_SEA;
  for (const c of components(kind, n, KIND_SEA)) {
    const open = c.some((k) => k < n || k >= n * (n - 1) || k % n === 0 || k % n === n - 1);
    if (!open && c.length < 24) for (const k of c) kind[k] = KIND_LAND;
  }
}

/** Levels a disc for a site. Rivers keep flowing. */
export function levelGround(f: MapField, i: number, j: number, radius: number, most: number): void {
  const heights: number[] = [];
  disc(f.n, i, j, radius * 0.7, (k) => { if (f.kind[k] === KIND_LAND) heights.push(f.height[k]!); });
  if (!heights.length) return;
  heights.sort((a, b) => a - b);
  const level = Math.min(most, Math.max(1, heights[Math.floor(heights.length / 2)]!));
  disc(f.n, i, j, radius, (k) => {
    f.plateau[k] = 1;
    if (f.kind[k] === KIND_LAND) f.height[k] = level;
  });
  // soften the edge of the plateau
  disc(f.n, i, j, radius + 3, (k, d) => {
    if (d <= radius || f.kind[k] !== KIND_LAND || f.plateau[k]) return;
    const room = Math.ceil(d - radius);
    f.height[k] = Math.max(1, Math.min(level + room, Math.max(level - room, f.height[k]!)));
  });
  disc(f.n, i, j, radius + 4, (k) => {
    if (f.kind[k] !== KIND_LAND) return;
    for (const m of [k - 1, k + 1, k - f.n, k + f.n]) if (f.kind[m] === KIND_RIVER) f.height[k] = Math.max(f.height[k]!, f.height[m]! + 1);
  });
}
