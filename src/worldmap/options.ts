import { clamp } from '../core/math.js';
import type { JsonValue, ParamSchema, ParamValues } from '../core/types.js';
import { MAP_BASES, MAP_BIOMES, MAP_CLIMATES, MAP_FORMATS, SITE_TYPES, type MapEdit, type MapLandmark, type MapOptions } from './field/types.js';

/** Params shared by the `world-map` composer and the `map-terrain` model, so both describe the same world. */
export const MAP_PARAMS = {
  format: { type: 'enum', default: 'continents', options: MAP_FORMATS, description: 'Shape of the land: continents (2 to 4 masses), pangea (one), archipelago (many islands), lake (land around an inner sea)' },
  climate: { type: 'enum', default: 'varied', options: MAP_CLIMATES, description: 'Dominant climate. varied goes from snow in the north to desert and jungle in the south' },
  size: { type: 'int', default: 60, min: 30, max: 100, description: 'Side of the square map in metres, border not included. Miniatures scale with it' },
  cities: { type: 'int', default: 3, min: 0, max: 8, description: 'Walled cities; the largest ones become capitals' },
  towns: { type: 'int', default: 4, min: 0, max: 12, description: 'Towns' },
  villages: { type: 'int', default: 5, min: 0, max: 16, description: 'Villages' },
  fortresses: { type: 'int', default: 3, min: 0, max: 8, description: 'Castles and fortresses, alternating' },
  pois: { type: 'int', default: 9, min: 0, max: 24, description: 'Points of interest: port, mine, farm, ruins, tower, windmill, temple, cave, oasis, volcano' },
  kingdoms: { type: 'int', default: 3, min: 0, max: 6, description: 'Kingdoms that divide the sites and give them their colours; 0 = none' },
  relief: { type: 'number', default: 1, min: 0, max: 2, description: 'Height of hills and amount of mountains: 0 flat, 1 normal, 2 dramatic' },
  base: { type: 'enum', default: 'frame', options: MAP_BASES, description: 'frame = tray with a wooden border, island = floating slab with layered rock underneath, plinth = block of sea on a stepped stone base' },
  showRoads: { type: 'boolean', default: true, description: 'Draws roads, trails, bridges and ship routes' },
  showBorders: { type: 'boolean', default: false, description: 'Draws dashed lines in the kingdom colours along the borders' },
  landmarks: { type: 'json', default: [], description: `Forced sites: [{ id?, type, u, v, name? }], u and v in 0..1 (west to east, north to south). An id such as "city-2" moves, renames or changes that generated site. Types: ${SITE_TYPES.join(', ')}` },
  terrainEdits: { type: 'json', default: [], description: `Sculpting: [{ type: "raise" | "lower" | "biome", u, v, radius, amount?, biome? }], u, v and radius in 0..1, amount in metres. Raise the sea to make land, lower the land to make a lake. Biomes: ${MAP_BIOMES.join(', ')}` },
} as const satisfies ParamSchema;
export type MapParams = ParamValues<typeof MAP_PARAMS>;

const num = (v: JsonValue | undefined): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const records = (v: unknown): Record<string, JsonValue>[] => (Array.isArray(v) ? v.filter((e) => e && typeof e === 'object' && !Array.isArray(e)) : []);

function readLandmarks(v: unknown): MapLandmark[] {
  return records(v).map((e) => {
    const u = num(e.u), w = num(e.v);
    if (e.type !== undefined && !SITE_TYPES.includes(e.type as never)) throw new Error(`landmarks: unknown type "${String(e.type)}". Use one of ${SITE_TYPES.join(', ')}`);
    return {
      ...(typeof e.id === 'string' && e.id ? { id: e.id.replaceAll('/', '-') } : {}), ...(e.type === undefined ? {} : { type: e.type as MapLandmark['type'] & string }),
      ...(u === undefined || w === undefined ? {} : { u: clamp(u, 0.02, 0.98), v: clamp(w, 0.02, 0.98) }), ...(typeof e.name === 'string' && e.name ? { name: e.name } : {}),
    };
  });
}
function readEdits(v: unknown): MapEdit[] {
  return records(v).map((e) => {
    const u = num(e.u), w = num(e.v);
    if (e.type !== 'raise' && e.type !== 'lower' && e.type !== 'biome') throw new Error(`terrainEdits: unknown type "${String(e.type)}". Use raise, lower or biome`);
    if (u === undefined || w === undefined) throw new Error('terrainEdits: u and v are required numbers in 0..1');
    if (e.type === 'biome' && !MAP_BIOMES.includes(e.biome as never)) throw new Error(`terrainEdits: unknown biome "${String(e.biome)}". Use one of ${MAP_BIOMES.join(', ')}`);
    return { type: e.type, u, v: w, radius: clamp(num(e.radius) ?? 0.08, 0.01, 1), amount: clamp(num(e.amount) ?? 1, -10, 10), ...(e.type === 'biome' ? { biome: e.biome as MapEdit['biome'] & string } : {}) };
  });
}

/** Fills the defaults, clamps the numbers and checks the lists. */
export function mapOptions(input: Partial<Omit<MapOptions, 'landmarks' | 'terrainEdits'>> & { landmarks?: unknown; terrainEdits?: unknown } = {}): MapOptions {
  const n = (key: 'size' | 'cities' | 'towns' | 'villages' | 'fortresses' | 'pois' | 'kingdoms' | 'relief'): number => {
    const s = MAP_PARAMS[key], v = clamp(num(input[key]) ?? s.default, s.min, s.max);
    return s.type === 'int' ? Math.round(v) : v;
  };
  const oneOf = <T extends string>(list: readonly T[], v: T | undefined, fallback: T): T => (v && list.includes(v) ? v : fallback);
  return {
    seed: Math.abs(Math.floor(num(input.seed) ?? 1)), format: oneOf(MAP_FORMATS, input.format, 'continents'), climate: oneOf(MAP_CLIMATES, input.climate, 'varied'), base: oneOf(MAP_BASES, input.base, 'frame'),
    size: n('size'), cities: n('cities'), towns: n('towns'), villages: n('villages'), fortresses: n('fortresses'), pois: n('pois'), kingdoms: n('kingdoms'), relief: n('relief'),
    landmarks: readLandmarks(input.landmarks), terrainEdits: readEdits(input.terrainEdits),
  };
}

/** Voxels (0.5 m) from the floor to the sea surface for each base. */
export const SEA_LEVEL = { frame: 5, island: 28, plinth: 10 } as const;
/** Metres the base sticks out on each side of the map. */
export const BASE_MARGIN = { frame: 1.5, island: 0, plinth: 2 } as const;
