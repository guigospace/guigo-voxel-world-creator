import type { LODLevel } from 'guigo-voxel-engine';
import type { ModelGeometry } from './geometry-store.js';

export interface LODOptions {
  /** Multiplies every switching distance: 2 = more detail, 0.5 = faster (default 1). */
  detail?: number;
  /** Models smaller than this disappear when they get tiny on screen. false = always drawn (default true). */
  cullSmall?: boolean;
  /** Hard limit in metres for repeated models (default Infinity). */
  maxDistance?: number;
}
/** Metres of distance per metre of voxel before the next reduction: about 3 pixels per voxel on a 1080p screen. */
export const VOXEL_RATIO = 380;
/** A model is dropped when it is this many times further than its size. */
const SIZE_RATIO = 220;
const FACTORS = [1, 2, 4, 8] as const;

/** Reduction factors that make sense for a model of `size` metres made of voxels of `voxelSize`. */
export const lodFactors = (size: number, voxelSize: number): number[] => FACTORS.filter((f) => f === 1 || size / (voxelSize * f) >= 6);

/** Diameter of the model at scale 1. */
export function modelSize(g: ModelGeometry): number {
  const geo = g.levels.get(1)!;
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  return (geo.boundingSphere?.radius ?? 0) * 2;
}
/** Which geometry to draw up to which distance. */
export function lodLevels(g: ModelGeometry, factors: readonly number[], scale: number, o: LODOptions): LODLevel[] {
  const detail = o.detail ?? 1, size = modelSize(g) * scale, limit = Math.min(o.maxDistance ?? Infinity, o.cullSmall === false || size > 6 ? Infinity : Math.max(30, size * SIZE_RATIO) * detail);
  const levels: LODLevel[] = [];
  for (let i = 0; i < factors.length; i++) {
    const next = factors[i + 1], end = next === undefined ? limit : Math.min(limit, g.voxelSize * scale * next * VOXEL_RATIO * detail);
    levels.push({ geometry: g.levels.get(factors[i]!)!, maxDistance: end, shadow: i < 2 });
    if (end >= limit) break;
  }
  return levels;
}
