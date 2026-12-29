import { Noise2, Rng } from '../../core/rng.js';
import { majority, percentile } from './grid.js';
import { MAP_BIOMES, type MapBiome, type MapClimate } from './types.js';

/** Shares of the land, by rank of temperature and moisture. */
interface ClimateRule {
  /** Coldest share becomes snow. */ snow: number;
  /** Share above which the land is hot. */ hot: number;
  /** Hot land drier than this is desert, wetter is `hotWet`. */ dry: number; hotWet: MapBiome;
  /** Moisture rank above which there are trees, and which kind. */ wood: number; woodBiome: MapBiome;
  /** Moisture rank above which low ground is a swamp. */ swamp: number;
  open: MapBiome;
  /** Share of the land under mountain ranges. */ range: number;
}
const RULES: Record<MapClimate, ClimateRule> = {
  varied: { snow: 0.17, hot: 0.76, dry: 0.62, hotWet: 'jungle', wood: 0.6, woodBiome: 'forest', swamp: 0.95, open: 'plains', range: 0.18 },
  temperate: { snow: 0.09, hot: 0.93, dry: 0.6, hotWet: 'savanna', wood: 0.6, woodBiome: 'forest', swamp: 0.95, open: 'plains', range: 0.17 },
  forest: { snow: 0.06, hot: 0.97, dry: 0.5, hotWet: 'savanna', wood: 0.34, woodBiome: 'forest', swamp: 0.93, open: 'plains', range: 0.15 },
  desert: { snow: 0, hot: 0.28, dry: 0.78, hotWet: 'savanna', wood: 0.86, woodBiome: 'forest', swamp: 2, open: 'savanna', range: 0.17 },
  snow: { snow: 0.68, hot: 2, dry: 0, hotWet: 'plains', wood: 0.4, woodBiome: 'forest', swamp: 2, open: 'plains', range: 0.22 },
  tropical: { snow: 0, hot: 0.9, dry: 0.5, hotWet: 'savanna', wood: 0.42, woodBiome: 'jungle', swamp: 0.92, open: 'savanna', range: 0.14 },
  mountain: { snow: 0.2, hot: 0.92, dry: 0.6, hotWet: 'savanna', wood: 0.6, woodBiome: 'forest', swamp: 0.97, open: 'plains', range: 0.34 },
};
const ID = Object.fromEntries(MAP_BIOMES.map((b, i) => [b, i])) as Record<MapBiome, number>;
export const biomeIndex = (b: MapBiome): number => ID[b];

/** Cells of the mountain ranges: long ridges away from the coast. */
export function mountainRanges(n: number, seed: number, climate: MapClimate, relief: number, land: readonly number[], shore: Float32Array): Uint8Array {
  const rng = new Rng(seed).fork('ranges'), ridge = new Noise2(rng.childSeed()), area = new Noise2(rng.childSeed());
  const score = new Float32Array(n * n), out = new Uint8Array(n * n), inland = land.filter((k) => shore[k]! >= 4);
  for (const k of inland) {
    const u = (k % n) / n, v = Math.floor(k / n) / n;
    score[k] = 1 - Math.abs(2 * ridge.fbm(u * 3, v * 3, 2) - 1) * 1.6 + area.value(u * 4 + 9, v * 4) * 0.9;
  }
  const rank = percentile(score, inland), share = Math.min(0.55, RULES[climate].range * Math.min(1.6, relief) * (land.length / Math.max(1, inland.length)));
  if (share <= 0) return out;
  for (const k of inland) if (rank[k]! >= 1 - share) out[k] = 1;
  return majority(out, (k) => shore[k]! >= 3, n, 2, 2);
}

/** Biome of every land cell: north is cold, south is warm, with large clean regions. */
export function paintBiomes(n: number, seed: number, climate: MapClimate, land: readonly number[], range: Uint8Array, elevation: Float32Array, shore: Float32Array): { biome: Uint8Array; dry: Uint8Array } {
  const rng = new Rng(seed).fork('climate'), heat = new Noise2(rng.childSeed()), wet = new Noise2(rng.childSeed()), R = RULES[climate];
  const T = new Float32Array(n * n), M = new Float32Array(n * n);
  const dry = new Uint8Array(n * n);
  let biome: Uint8Array = new Uint8Array(n * n);
  for (const k of land) {
    const u = (k % n) / n, v = Math.floor(k / n) / n;
    T[k] = v * 1.1 + (heat.fbm(u * 2.6, v * 2.6, 2) - 0.5) * 1.3 - Math.max(0, elevation[k]!) * 0.02;
    M[k] = wet.fbm(u * 4.2, v * 4.2, 2);
  }
  const t = percentile(T, land), m = percentile(M, land);
  for (const k of land) {
    const b: MapBiome = t[k]! < R.snow ? 'snow'
      : t[k]! > R.hot ? (m[k]! < R.dry ? 'desert' : R.hotWet)
      : m[k]! > R.swamp && elevation[k]! < 3.5 && shore[k]! > 2 ? 'swamp'
      : m[k]! > R.wood ? R.woodBiome : R.open;
    biome[k] = ID[b];
  }
  const isLand = new Uint8Array(n * n);
  for (const k of land) isLand[k] = 1;
  for (let p = 0; p < 2; p++) biome = majority(biome, (k) => isLand[k] === 1, n, 3, MAP_BIOMES.length);
  for (const k of land) if (range[k] && biome[k] !== ID.snow) { dry[k] = biome[k] === ID.desert ? 1 : 0; biome[k] = ID.mountain; }
  return { biome, dry };
}
