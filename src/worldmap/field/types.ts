import type { Vec2, Vec3 } from '../../core/types.js';

/** Edge of one map column in metres. */
export const CELL = 0.5;

export const MAP_FORMATS = ['continents', 'pangea', 'archipelago', 'lake'] as const;
export type MapFormat = (typeof MAP_FORMATS)[number];
export const MAP_CLIMATES = ['varied', 'temperate', 'forest', 'desert', 'snow', 'tropical', 'mountain'] as const;
export type MapClimate = (typeof MAP_CLIMATES)[number];
export const MAP_BASES = ['frame', 'island', 'plinth'] as const;
export type MapBase = (typeof MAP_BASES)[number];
export const MAP_BIOMES = ['plains', 'forest', 'jungle', 'savanna', 'desert', 'snow', 'swamp', 'mountain'] as const;
export type MapBiome = (typeof MAP_BIOMES)[number];
/** Things a map can point at. The first group is placed by the counts, the rest only by `landmarks`. */
export const SITE_TYPES = [
  'city', 'town', 'village', 'castle', 'fortress', 'port', 'mine', 'farm', 'tower', 'ruins', 'temple', 'cave', 'oasis', 'windmill', 'volcano',
  'mountain', 'snow-mountain', 'forest', 'pine-forest', 'jungle', 'hill', 'monster', 'ship', 'marker',
] as const;
export type SiteType = (typeof SITE_TYPES)[number];

/** Forces a site. With the `id` of a generated site it overrides that one; missing `u`/`v` or `type` keep the generated value. */
export interface MapLandmark { id?: string; type?: SiteType; u?: number; v?: number; name?: string }
/** Simple sculpting. `u`, `v`, `radius` are fractions of the map; `amount` in metres. Raising the sea makes land, lowering the land makes water. */
export interface MapEdit { type: 'raise' | 'lower' | 'biome'; u: number; v: number; radius: number; amount?: number; biome?: MapBiome }

export interface MapOptions {
  seed: number;
  format: MapFormat;
  climate: MapClimate;
  /** Side of the square map in metres. */
  size: number;
  cities: number; towns: number; villages: number; fortresses: number; pois: number; kingdoms: number;
  /** 0 = flat, 1 = normal, 2 = dramatic. */
  relief: number;
  base: MapBase;
  landmarks: MapLandmark[];
  terrainEdits: MapEdit[];
}

export interface MapSite {
  id: string; type: SiteType; name: string;
  /** Map fractions: u grows to the east (+X), v to the south (+Z). */
  u: number; v: number;
  /** Metres, local to the diorama. */
  position: Vec3;
  /** Space it takes on the map, metres. */
  radius: number;
  /** Degrees; ports face the water. */
  rotation: number;
  biome: MapBiome;
  /** Index in `kingdoms`, or null for the wild. */
  kingdom: number | null;
  coastal: boolean;
  /** Ids of the triangulated neighbours (not always linked by a road). */
  neighbors: string[];
}
export interface MapRoad {
  id: string; from: string; to: string;
  /** `road` between large settlements, `trail` for the rest, `sea` for ship routes. */
  kind: 'road' | 'trail' | 'sea';
  /** Metres, local to the diorama, on the surface. */
  points: Vec3[];
  length: number;
}
export interface MapKingdom { id: number; name: string; color: string; capital: string; sites: string[]; center: Vec2 }
export interface MapBridge { position: Vec3; rotation: number; length: number }

export const KIND_SEA = 0, KIND_LAND = 1, KIND_RIVER = 2;
export const ROAD_NONE = 0, ROAD_TRAIL = 1, ROAD_MAIN = 2, ROAD_SEA = 3;

/** Raster of the world. Index = row (z) * n + column (x). Heights in voxels above the sea surface. */
export interface MapField {
  n: number;
  size: number;
  kind: Uint8Array;
  /** Land >= 1, river = water surface, sea = 0. */
  height: Int16Array;
  /** Index in MAP_BIOMES. */
  biome: Uint8Array;
  /** 1 on mountain ranges. */
  range: Uint8Array;
  /** 1 on the ranges of the desert, made of red rock. */
  dry: Uint8Array;
  /** Cells to the nearest sea (on land) or to the nearest land (on sea). */
  shore: Float32Array;
  road: Uint8Array;
  /** Site plateaus. */
  plateau: Uint8Array;
  /** Kingdom index or -1. */
  owner: Int8Array;
}
