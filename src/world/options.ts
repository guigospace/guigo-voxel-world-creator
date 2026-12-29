import type { BackdropSpec, JsonValue, TerrainEdit, TextureRef, Vec2, WeatherKind, WeatherSpec } from '../core/types.js';
import { normalizeWeather } from './weather.js';

/** A settlement or POI to place. Without `x`/`z` a good site is searched. */
export interface PlaceRequest {
  /** Composer id: `village`, `town`, `city`, `fortress`, `harbor`, `farm`, `ruins`... Any registered generator works. */
  id: string;
  /** Params of that generator, e.g. `{ "preset": "nordic", "width": 80 }`. A seed is added when missing. */
  params?: Record<string, JsonValue>;
  /** Display name of the node; settlements get an invented one by default. */
  name?: string;
  /** Fixed position in metres. */
  x?: number; z?: number;
  /** Degrees; by default the entrance faces the road network. */
  rotation?: number;
}
export type PlaceInput = string | PlaceRequest;

/** Plain JSON. Every field is optional: `{}` gives a green world with one village, some points of interest, roads and vegetation. */
export interface GenerateWorldOptions {
  /** Same seed and options = same world. Default 1. */
  seed?: number;
  name?: string;
  /** Metres: one number for a square map or [width, depth]. Default 256. Use 400+ for a town or several settlements, 600+ for a city. */
  size?: number | Vec2;
  /** Preset id (see `listTerrainPresets()`) or the details. Default `hills`. */
  terrain?: string | { preset?: string; params?: Record<string, JsonValue>; voxelSize?: number; edits?: TerrainEdit[] };
  /** Counts (`{ "village": 2, "fortress": 1 }`) or a list of ids/requests. Default one village. `[]` = none. */
  settlements?: Record<string, number> | PlaceInput[];
  /** Number of points of interest chosen for the biome, or a list of ids/requests. Default depends on the size. */
  pois?: number | PlaceInput[];
  /** Number of natural rivers. Omit to keep the default of the terrain preset. */
  rivers?: number;
  /** Natural caves dug into the hillsides: how many at most, or `{ count, params }` with params of `mountain-cave`. Omit to have some wherever the hills are high enough (none when `pois` is 0 or empty). */
  caves?: number | { count?: number; params?: Record<string, JsonValue> };
  /** `false` = no roads. `toEdge` = roads leaving the map (default 1). `loops` = extra connections besides the shortest network. */
  roads?: boolean | { width?: number; texture?: TextureRef; toEdge?: number; loops?: number };
  /** Vegetation: density multiplier (0 or `false` = none) or params of the `wilderness` composer. Default 1. */
  nature?: boolean | number | Record<string, JsonValue>;
  /** Country beyond the edge of the map, only to be looked at. Default true; `false` = the map ends at its edge. */
  backdrop?: boolean | BackdropSpec;
  /** Weather id (`rain`, `snow`...) or details, e.g. `{ kind: 'storm', hour: 20, dayLength: 600 }`. Default a normal morning. */
  weather?: WeatherKind | WeatherSpec;
}

export interface NormalizedOptions {
  seed: number; name: string; size: Vec2;
  terrain: { preset: string; params: Record<string, JsonValue>; voxelSize?: number; edits: TerrainEdit[] };
  settlements: PlaceRequest[];
  pois: PlaceRequest[] | number;
  rivers: number | null;
  caves: { count: number; params: Record<string, JsonValue>; asked: boolean };
  roads: { width: number; texture: TextureRef; toEdge: number; loops: number } | null;
  nature: Record<string, JsonValue> | null;
  backdrop: BackdropSpec | null;
  weather: WeatherSpec | null;
}
const toList = (list: PlaceInput[]): PlaceRequest[] => list.map((p) => (typeof p === 'string' ? { id: p } : { ...p })).filter((p) => typeof p.id === 'string');
const positive = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : fallback);

export function normalizeOptions(o: GenerateWorldOptions = {}): NormalizedOptions {
  const raw = Array.isArray(o.size) ? o.size : [o.size, o.size], size = raw.map((v) => Math.min(4000, Math.max(32, Math.round(positive(v, 256) / 2) * 2))) as Vec2;
  const t = typeof o.terrain === 'string' ? { preset: o.terrain } : (o.terrain ?? {}), area = size[0] * size[1], r = typeof o.roads === 'object' ? o.roads : {};
  const settlements = o.settlements === undefined ? [{ id: 'village' }]
    : Array.isArray(o.settlements) ? toList(o.settlements)
      // larger kinds choose their site first
      : Object.entries(o.settlements).sort(([a], [b]) => rank(a) - rank(b)).flatMap(([id, n]) => Array.from({ length: Math.max(0, Math.min(50, Math.floor(n))) }, () => ({ id })));
  return {
    seed: Math.abs(Math.floor(o.seed ?? 1)) || 1, name: o.name ?? 'World', size,
    terrain: { preset: t.preset ?? 'hills', params: { ...(t.params ?? {}) }, ...(t.voxelSize ? { voxelSize: t.voxelSize } : {}), edits: t.edits ?? [] },
    settlements, pois: o.pois === undefined ? Math.min(12, Math.round(area / 22_000)) : Array.isArray(o.pois) ? toList(o.pois) : Math.max(0, Math.min(200, Math.floor(o.pois))),
    rivers: o.rivers === undefined ? null : Math.max(0, Math.floor(o.rivers)),
    caves: cavesOf(o.caves, o.pois === 0 || (Array.isArray(o.pois) && !o.pois.length) ? 0 : area),
    roads: o.roads === false ? null : { width: Math.min(12, positive(r.width, 4)), texture: r.texture ?? 'dirt_path', toEdge: Math.max(0, Math.floor(r.toEdge ?? 1)), loops: Math.max(0, Math.floor(r.loops ?? 1)) },
    nature: o.nature === false || o.nature === 0 ? null : typeof o.nature === 'object' ? o.nature : { density: typeof o.nature === 'number' ? Math.min(2.5, Math.max(0, o.nature)) : 1 },
    backdrop: o.backdrop === false ? null : typeof o.backdrop === 'object' && o.backdrop ? { ...o.backdrop } : {},
    weather: o.weather ? checked(typeof o.weather === 'string' ? { kind: o.weather } : { ...o.weather }) : null,
  };
}
const checked = (w: WeatherSpec): WeatherSpec => { normalizeWeather(w); return w; };
function cavesOf(v: GenerateWorldOptions['caves'], area: number): NormalizedOptions['caves'] {
  const asked = typeof v === 'number' ? v : v?.count;
  return { count: asked === undefined ? (area ? 1 : 0) * Math.min(4, Math.max(1, Math.round(area / 30_000))) : Math.min(20, Math.max(0, Math.floor(asked))), params: typeof v === 'object' ? { ...(v.params ?? {}) } : {}, asked: asked !== undefined };
}
const RANK = ['city', 'fortress', 'harbor', 'town', 'village'];
const rank = (id: string): number => { const i = RANK.indexOf(id); return i < 0 ? RANK.length : i; };
