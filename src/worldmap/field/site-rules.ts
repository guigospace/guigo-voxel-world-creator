import type { MapBiome, SiteType } from './types.js';

export interface SiteRule {
  /** Metres on a 60 m map. */
  radius: number;
  /** Highest plateau in voxels. */
  most: number;
  /** Preferred biomes with their weight; the others count 0. `never` forbids the rest. */
  biomes: Partial<Record<MapBiome, number>>; never?: boolean;
  /** Weights: near the water, near the mountains, high ground, away from other sites. */
  water?: number; range?: number; high?: number; apart: number;
  /** On the coast, facing the sea. */
  coast?: boolean;
  /** Stands in the sea. */
  sea?: boolean;
  scenery?: boolean;
}
const OPEN = { plains: 1, savanna: 0.8, forest: 0.4, jungle: 0.2, desert: 0.2, snow: 0.1 } as const;

export const SITE_RULES: Record<SiteType, SiteRule> = {
  city: { radius: 3.8, most: 4, biomes: OPEN, water: 1, apart: 2.4 },
  town: { radius: 2.7, most: 4, biomes: { ...OPEN, desert: 0.7, snow: 0.7, jungle: 0.5 }, water: 0.6, apart: 1.5 },
  village: { radius: 2, most: 5, biomes: { ...OPEN, desert: 0.6, snow: 0.8, jungle: 0.7, forest: 0.8, swamp: 0.4 }, water: 0.3, apart: 1.1 },
  castle: { radius: 2.6, most: 7, biomes: { plains: 0.5, forest: 0.5, snow: 0.5, savanna: 0.4 }, high: 1, range: 0.5, apart: 1.5 },
  fortress: { radius: 3, most: 7, biomes: { snow: 0.4, desert: 0.5, savanna: 0.3 }, high: 0.8, range: 0.8, apart: 1.5 },
  port: { radius: 2.1, most: 1, biomes: OPEN, coast: true, apart: 1.5 },
  mine: { radius: 1.8, most: 6, biomes: { plains: 0.2, forest: 0.2, savanna: 0.2 }, range: 1.6, apart: 0.6 },
  farm: { radius: 2, most: 3, biomes: { plains: 1.4, savanna: 0.7, forest: 0.2 }, never: true, apart: 0.4 },
  windmill: { radius: 1.2, most: 5, biomes: { plains: 1.3, savanna: 0.6 }, high: 0.4, apart: 0.4 },
  tower: { radius: 1.1, most: 8, biomes: { forest: 0.6, swamp: 0.8, snow: 0.5 }, high: 0.8, apart: 1 },
  ruins: { radius: 1.7, most: 6, biomes: { jungle: 1, desert: 0.8, swamp: 0.9, forest: 0.6, savanna: 0.5 }, apart: 1.2 },
  temple: { radius: 1.8, most: 6, biomes: { jungle: 1.2, desert: 1, savanna: 0.7, forest: 0.4 }, apart: 1.2 },
  cave: { radius: 1.6, most: 6, biomes: { forest: 0.5, snow: 0.6, mountain: 0.5 }, range: 1.5, apart: 0.8 },
  oasis: { radius: 1.8, most: 3, biomes: { desert: 2 }, never: true, apart: 0.6 },
  volcano: { radius: 3.4, most: 5, biomes: { desert: 0.8, savanna: 0.6, jungle: 0.5 }, range: 1.4, apart: 1.4, scenery: true },
  mountain: { radius: 2.8, most: 7, biomes: { mountain: 1 }, range: 1, apart: 0.2, scenery: true },
  'snow-mountain': { radius: 2.8, most: 7, biomes: { snow: 1 }, range: 1, apart: 0.2, scenery: true },
  forest: { radius: 1.6, most: 9, biomes: { forest: 1 }, apart: 0.2, scenery: true },
  'pine-forest': { radius: 1.6, most: 9, biomes: { snow: 1 }, apart: 0.2, scenery: true },
  jungle: { radius: 1.6, most: 9, biomes: { jungle: 1 }, apart: 0.2, scenery: true },
  hill: { radius: 1.6, most: 9, biomes: { plains: 1 }, apart: 0.2, scenery: true },
  monster: { radius: 2.4, most: 0, biomes: {}, sea: true, apart: 0, scenery: true },
  ship: { radius: 1.4, most: 0, biomes: {}, sea: true, apart: 0, scenery: true },
  marker: { radius: 0.6, most: 20, biomes: {}, apart: 0, scenery: true },
};
/** Order in which the `pois` count is spent; each entry is skipped when the map has no place for it. */
export const POI_TYPES: readonly SiteType[] = ['port', 'mine', 'farm', 'ruins', 'tower', 'windmill', 'temple', 'cave', 'oasis', 'volcano'];
/** Minis shrink or grow with the table, so a small map still has room for its sites. */
export const miniScale = (size: number): number => Math.round(Math.min(1.4, Math.max(0.6, size / 60)) * 100) / 100;
