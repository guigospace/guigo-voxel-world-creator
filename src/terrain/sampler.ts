import type { TerrainSampler, TerrainSpec, TextureRef } from '../core/types.js';
import { ColumnGrid, DRY } from './columns.js';
import { createField } from './fields.js';
import './presets-land.js';
import './presets-water.js';

/** Terrain queries plus what games need for swimming and caves. */
export interface Terrain extends TerrainSampler {
  readonly voxelSize: number;
  /** Problems found in `spec.params` (unknown keys, values out of range). */
  readonly warnings: string[];
  /** Height of the water surface at the point, or null when dry. Rivers can be above the sea level. */
  waterSurface(x: number, z: number): number | null;
  /** Floor under the point, looking down from height `y`: works inside tunnels. */
  floorBelow(x: number, y: number, z: number): number;
  /** Underside of the ground over the point: the ceiling of a tunnel or cellar, or Infinity in the open. */
  ceilingAbove(x: number, y: number, z: number): number;
  /** True when the point is inside the ground (not in the air nor in a tunnel). */
  isSolid(x: number, y: number, z: number): boolean;
  /** Finished columns, used by the mesher. */
  readonly columns: ColumnGrid;
}

/**
 * Creates the sampler of a terrain. Nothing is computed up front: columns are cached by blocks on the first query,
 * so sampling a small area of a huge world is cheap.
 *
 * ## Edits (`spec.edits`), applied in order, coordinates in metres
 * - `flatten` levels an area to `height`, or to the height its centre has at that moment. `falloff: "auto"` blends it into hills without cliffs; `keep: 0.4` leaves 40% of the relief.
 * - `pads` levels the ground under buildings; `resolveScene` adds it by itself.
 * - `raise` adds (or digs, when negative) `amount` metres: mounds, pits, hills with a large `falloff`.
 * - `paint` changes only the surface texture; the falloff border is dithered.
 * - `path` is a road: the height along the line is averaged so it climbs gently, the cross-section is level and the sides become
 *   45-degree banks. Water up to 1 m deep is filled (ford); deeper water interrupts the road, put a `bridge` there.
 *   `smooth: false` only paints (streets on ground that is already level).
 * - `river` digs a bed `depth` metres (default 2) under a water surface that starts just below the ground at the higher end and
 *   only goes down; near the sea level it joins it. A closed line makes a moat with one level. Works on dry presets too.
 * - `tunnel` carves a horseshoe-shaped cave around the line: floor at `y - radius`, ceiling at `y + radius`. It opens to the air where it
 *   meets the surface, so start it outside the hillside. Tunnels are carved last, whatever their position in the list.
 * - `cave` is a natural cave: `points` run along the floor and each has its own half width and height, so galleries open into halls. Walls,
 *   floor and ceiling are uneven. The composer `mountain-cave` finds a route by itself.
 * - `hollow` is a flat room between the heights `floor` and `ceiling`, for cellars and dungeons; the ground above does not change.
 *
 * @example createTerrain({ preset: 'hills', seed: 7, size: [256, 256], params: { relief: 1.4 }, edits: [
 *   { type: 'flatten', area: { shape: 'circle', x: 0, z: 0, radius: 20 }, falloff: 10 },
 *   { type: 'path', points: [[-128, 0], [0, 0], [60, 80]], width: 4, texture: 'dirt_path' }] })
 */
export function createTerrain(spec: TerrainSpec): Terrain {
  const { field, warnings } = createField(spec.preset, spec.params ?? {}, spec.seed, spec.size), g = new ColumnGrid(spec, field), s = g.voxelSize;
  const col = (v: number): number => Math.floor(v / s + 1e-9);
  const height = (x: number, z: number): number => { const ix = col(x), iz = col(z); return g.blockAt(ix, iz).top[g.index(ix, iz)]! * s; };
  const waterSurface = (x: number, z: number): number | null => { const ix = col(x), iz = col(z), w = g.blockAt(ix, iz).water[g.index(ix, iz)]!; return w === DRY ? null : w * s; };
  return {
    spec, warnings, voxelSize: s, columns: g, height, waterSurface,
    get waterLevel() { return g.waterLevel; },
    isWater: (x, z) => waterSurface(x, z) !== null,
    biome: (x, z) => { const ix = col(x), iz = col(z), b = g.blockAt(ix, iz); return g.biomes[b.biome[g.index(ix, iz)]!]!; },
    texture: (x, z): TextureRef => { const ix = col(x), iz = col(z), b = g.blockAt(ix, iz); return g.textures[b.texture[g.index(ix, iz)]!]!; },
    slope: (x, z) => Math.max(Math.abs(height(x + 1, z) - height(x - 1, z)), Math.abs(height(x, z + 1) - height(x, z - 1))) / 2,
    inBounds: (x, z) => Math.abs(x) <= spec.size[0] / 2 && Math.abs(z) <= spec.size[1] / 2,
    floorBelow(x, y, z) {
      const ix = col(x), iz = col(z), b = g.blockAt(ix, iz), k = g.index(ix, iz), top = b.top[k]!, v = Math.floor(y / s + 1e-6);
      // a point in the crust over a tunnel is ground, not the tunnel
      if (v < top) for (const span of b.spans?.get(k) ?? []) if (v >= span.from && v < span.to) return span.from * s;
      return top * s;
    },
    ceilingAbove(x, y, z) {
      const ix = col(x), iz = col(z), b = g.blockAt(ix, iz), k = g.index(ix, iz), v = Math.floor(y / s + 1e-6);
      if (v < b.top[k]!) for (const span of b.spans?.get(k) ?? []) if (v >= span.from && v < span.to) return span.to * s;
      return Infinity;
    },
    isSolid(x, y, z) {
      const ix = col(x), iz = col(z), b = g.blockAt(ix, iz), k = g.index(ix, iz), v = Math.floor(y / s + 1e-6);
      return v < b.top[k]! && !(b.spans?.get(k) ?? []).some((p) => v >= p.from && v < p.to);
    },
  };
}
/** True in a cave, a cellar or the bottom of a shaft: ground above, or walls of earth on nearly every side. For `underground` of the atmosphere. */
export const isUnderground = (t: Terrain, x: number, y: number, z: number): boolean => t.height(x, z) > y + 1
  || ([[3, 0], [-3, 0], [0, 3], [0, -3]] as const).every(([dx, dz]) => t.height(x + dx, z + dz) > y + 1);
export const isTerrain = (t: TerrainSampler): t is Terrain => 'columns' in t;
