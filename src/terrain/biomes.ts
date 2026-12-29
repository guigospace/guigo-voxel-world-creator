import { hash2 } from '../core/rng.js';
import type { BiomeId, TextureRef } from '../core/types.js';
import './textures.js';

/** Look of a biome: surface, layers under it and rock of its cliffs. */
export interface BiomeDefinition {
  id: BiomeId;
  description: string;
  /** Main surface texture. */
  top: TextureRef;
  /** Second surface texture, used in natural patches. */
  patch?: TextureRef;
  /** Soil under the surface (seen on low steps). */
  soil: TextureRef;
  /** Rock layers of cliffs, from bottom to top, repeated. */
  rock: readonly TextureRef[];
  /** Surface of steep ground. */
  steep: TextureRef;
  /** Shore texture; none = the biome surface reaches the water. */
  shore?: TextureRef;
}
const GREY = ['cliff_rock', 'cliff_rock_dark', 'cliff_rock', 'cliff_rock_light'] as const;
const list: BiomeDefinition[] = [
  { id: 'plains', description: 'Open grassland', top: 'grass', patch: { id: 'grass', tint: '#F6F2C0' }, soil: 'dirt', rock: GREY, steep: 'cliff_rock', shore: 'sand' },
  { id: 'forest', description: 'Temperate forest floor', top: 'grass_dark', patch: { id: 'forest_floor', tint: '#D6F2C0' }, soil: 'dirt', rock: GREY, steep: 'cliff_rock', shore: 'sand' },
  { id: 'jungle', description: 'Tropical vegetation', top: 'jungle_grass', patch: 'grass_dark', soil: 'dirt', rock: GREY, steep: 'cliff_rock_dark', shore: 'sand' },
  { id: 'savanna', description: 'Dry yellow grassland', top: 'savanna', patch: 'grass_dry', soil: 'dirt', rock: ['strata_brown', 'strata_orange', 'strata_cream'], steep: 'strata_orange', shore: 'sand' },
  { id: 'desert', description: 'Sand and sandstone', top: 'sand', patch: { id: 'sand', shade: 0.95 }, soil: 'sand', rock: ['strata_orange', 'strata_cream', 'strata_cream', 'strata_orange'], steep: 'strata_cream', shore: 'sand' },
  { id: 'badlands', description: 'Red eroded plateaus', top: 'red_sand', patch: 'strata_orange', soil: 'red_sand', rock: ['strata_brown', 'strata_red', 'strata_orange', 'strata_red', 'strata_cream', 'strata_orange'], steep: 'strata_red', shore: 'red_sand' },
  { id: 'snow', description: 'Snow-covered ground', top: 'snow', soil: 'packed_snow', rock: GREY, steep: 'cliff_rock_light', shore: 'gravel' },
  { id: 'mountain', description: 'High rocky ground with sparse grass', top: 'alpine_grass', patch: 'gravel', soil: 'cliff_rock_light', rock: GREY, steep: 'cliff_rock', shore: 'gravel' },
  { id: 'swamp', description: 'Waterlogged mossy ground', top: 'swamp', patch: 'moss', soil: 'mud', rock: ['mud', 'cliff_rock_dark'], steep: 'mud', shore: 'mud' },
  { id: 'volcanic', description: 'Ash and cooled lava', top: 'ash', patch: 'volcanic_rock', soil: 'volcanic_rock', rock: ['volcanic_rock', 'cliff_rock_dark', 'volcanic_rock'], steep: 'volcanic_rock', shore: 'ash' },
  { id: 'beach', description: 'Sandy shore', top: 'sand', soil: 'sand', rock: ['strata_cream', 'cliff_rock_light'], steep: 'sand', shore: 'sand' },
];
export const BIOMES: Readonly<Record<string, BiomeDefinition>> = Object.fromEntries(list.map((b) => [b.id, b]));
export const listBiomes = (): BiomeDefinition[] => list.slice();
export const biomeOf = (id: BiomeId): BiomeDefinition => BIOMES[id] ?? BIOMES.plains!;

/** Inputs of the default surface rule. Heights in metres. */
export interface SurfaceInput {
  x: number; z: number; height: number; slope: number;
  /** Height above the water level (null = no water here). */
  aboveWater: number | null;
  /** Snow covers the ground above this height. */
  snowLine: number;
  /** Large patches, about -1..1. */
  patch: number;
}
/** Texture of the ground surface before paint and road edits. */
export function surfaceTexture(b: BiomeDefinition, s: SurfaceInput): TextureRef {
  const jitter = hash2(Math.floor(s.x * 2), Math.floor(s.z * 2), 77) - 0.5;
  if (s.aboveWater !== null && b.shore) {
    if (s.aboveWater < 0) return s.aboveWater < -3 && b.shore !== 'mud' ? 'river_bed' : b.shore === 'sand' ? 'wet_sand' : b.shore;
    if (s.aboveWater + jitter * 0.6 < 0.65 + s.patch * 0.6 && s.slope < 0.9) return b.shore;
  }
  if (s.slope + jitter * 0.35 > 1.3) return b.steep;
  if (s.height + jitter * 3 + s.patch * 5 - s.slope * 3 > s.snowLine) return 'snow';
  return b.patch && s.patch + jitter * 0.12 > 0.36 ? b.patch : b.top;
}
/** Texture of a voxel seen from the side, `depth` voxels under the surface. */
export function cliffTexture(b: BiomeDefinition, surface: TextureRef, depth: number, y: number, x: number, z: number, voxelSize: number): TextureRef {
  if (depth === 0) return surface;
  if (surface !== b.steep && depth * voxelSize < 1.2 + hash2(x >> 1, z >> 1, 5) * 0.8) return b.soil;
  const wave = Math.sin(x * 0.05) * 1.5 + Math.sin(z * 0.043 + 1.7) * 1.5, band = Math.floor((y + wave) / (2 / voxelSize));
  return b.rock[((band % b.rock.length) + b.rock.length) % b.rock.length]!;
}
