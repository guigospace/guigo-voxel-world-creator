import { resolveParams } from '../core/params.js';
import type { BiomeId, JsonValue, ParamSchema, ParamValues, TextureRef, Vec2 } from '../core/types.js';
import { LandNoise } from './noise.js';

/** Continuous landform, before any edit. Metres in, metres out. */
export interface TerrainField {
  /** Sea or lake level, or null for a dry terrain. */
  waterLevel: number | null;
  /** Snow covers the ground above this height (Infinity = never). */
  snowLine: number;
  height(x: number, z: number): number;
  biome(x: number, z: number, height: number): BiomeId;
  /** Preset-specific surface; null = the rule of the biome. */
  surface?(x: number, z: number, height: number, slope: number): TextureRef | null;
  /** Number of natural rivers to trace from high ground to the water. */
  rivers?: number;
}
export interface TerrainPreset {
  id: string;
  name: string;
  /** When to choose it. */
  description: string;
  /** Accepted `TerrainSpec.params`. */
  params: ParamSchema;
}
export interface FieldContext {
  size: Vec2;
  /** Independent noise per purpose. */
  noise(channel: number): LandNoise;
  /** Feature size factor for landforms that must fit the map: 1 at 300 m. */
  fit: number;
}
interface PresetDefinition extends TerrainPreset { create(params: never, ctx: FieldContext): TerrainField }

const presets = new Map<string, PresetDefinition>();
/** Registers a terrain preset. Heights follow the convention "water at 0 m, inhabited land a few metres above". */
export function defineTerrainPreset<const P extends ParamSchema>(def: Omit<TerrainPreset, 'params'> & { params: P; create(params: ParamValues<P>, ctx: FieldContext): TerrainField }): void {
  if (presets.has(def.id)) throw new Error(`Terrain preset "${def.id}" is already registered`);
  presets.set(def.id, def as unknown as PresetDefinition);
}
/** Catalog of presets with their documented params. */
export const listTerrainPresets = (): TerrainPreset[] => [...presets.values()].map(({ id, name, description, params }) => ({ id, name, description, params }));
export const hasTerrainPreset = (id: string): boolean => presets.has(id);

export function createField(id: string, params: Record<string, JsonValue>, seed: number, size: Vec2): { field: TerrainField; warnings: string[] } {
  const def = presets.get(id);
  if (!def) throw new Error(`Unknown terrain preset "${id}". Available: ${[...presets.keys()].join(', ')}`);
  const { values, warnings } = resolveParams(def.params, params);
  const base = Math.imul((Math.floor(seed) | 0) + 1, 7919);
  const ctx: FieldContext = {
    size, fit: Math.min(1.6, Math.max(0.4, Math.min(size[0], size[1]) / 300)),
    noise: (channel) => new LandNoise((base + channel * 1013) | 0),
  };
  return { field: def.create(values as never, ctx), warnings };
}

// params shared by several presets
export const reliefParam = { type: 'number', default: 1, min: 0, max: 3, description: 'Height multiplier: 0.5 = gentle, 2 = dramatic' } as const;
export const scaleParam = { type: 'number', default: 1, min: 0.3, max: 4, description: 'Horizontal size of the landforms: 2 = twice as wide' } as const;
export const waterParam = { type: 'number', default: 0, min: -30, max: 30, description: 'Water level in metres. Raise it to flood the land, lower it to dry lakes' } as const;
export const riversParam = (count: number) => ({ type: 'int', default: count, min: 0, max: 6, description: 'Natural rivers running from high ground down to water or to the map edge' }) as const;
export const snowParam = (height: number) => ({ type: 'number', default: height, min: -50, max: 300, description: 'Height in metres where snow starts to cover the ground' }) as const;
