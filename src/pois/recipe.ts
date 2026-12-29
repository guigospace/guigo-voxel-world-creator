import { hasGenerator } from '../core/registry.js';
import type { JsonValue, TextureRef } from '../core/types.js';
import { PIECES } from './pieces.js';

/**
 * POI recipes: a place described as data, so a new point of interest needs no code.
 *
 * A recipe has hand-designed *skeletons* (rectangles called slots). For every site the engine picks a skeleton, turns and
 * mirrors it, puts a fitting *piece* in each slot, closes the area with a fence and a gate, traces paths from the gate to the
 * doors and scatters decorations. Same recipe + other seed = another place of the same kind.
 *
 * Frame of a skeleton: metres (times `unit`), origin at the centre, X right, Z towards the entrance. The gate is always in the
 * middle of the +Z side, at z = half. Facings: S = +Z (entrance side), N = -Z, E = +X, W = -X.
 *
 *   defineRecipe({
 *     id: 'herbalist', yard: 'dirt_path', fence: { style: 'wattle' },
 *     sizes: { small: { half: 9, skeletons: [{ id: 'a', slots: [
 *       ['main', -5, -9, 10, 9, 'S'], ['yard', -4, 1, 8, 5], ['field', -9, 1, 5, 7], ['field', 4, 1, 5, 7]] }] } },
 *     picks: { main: { cottage: 1 }, field: { 'herb-garden': 3, orchard: 1 } },
 *     pieces: { 'herb-garden': { scatter: { assets: { flowers: 2, fern: 1 }, spacing: 1.2 } } },
 *     decor: { well: 1, bench: 2, beehive: 2 },
 *   });
 */
export type Facing = 'S' | 'N' | 'E' | 'W';
/** `x`, `z` = minimum corner (left, back). `chance` = probability of being used (1). */
export interface SlotObject { kind: string; x: number; z: number; w: number; d: number; face?: Facing; chance?: number }
/** Compact form: [kind, x, z, w, d, face?, chance?]. */
export type RecipeSlot = SlotObject | [kind: string, x: number, z: number, w: number, d: number, face?: Facing, chance?: number];
export interface RecipeSkeleton { id: string; slots: RecipeSlot[] }
export interface RecipeSize {
  /** Half of the side of the square site: the fence stands at this distance from the centre. */
  half: number;
  /** Metres per skeleton unit (1). Enlarges `half` and all slots together. */
  unit?: number;
  /** Minimum and maximum number of yard decorations. */
  decor?: [number, number];
  skeletons: RecipeSkeleton[];
}
export interface RecipeItem {
  asset: string; params?: Record<string, JsonValue>;
  /** Position inside the slot, -1..1 on each axis: [0, 0] = centre, [0, 1] = middle of the front edge. */
  at?: [number, number];
  /** Degrees relative to the slot front. */
  rotation?: number; chance?: number;
  /** Metres above the ground. */
  y?: number;
}
/** What fills a slot: one asset, a set of items, or a scatter. `ring` adds a fence around with a gate at the front. */
export interface RecipePiece {
  asset?: string; params?: Record<string, JsonValue>;
  /** Fills the slot using the `width` and `depth` params of the asset. */
  stretch?: boolean;
  items?: RecipeItem[];
  scatter?: { assets: Record<string, number>; params?: Record<string, Record<string, JsonValue>>; spacing: number; jitter?: number; chance?: number };
  ring?: { style?: string; height?: number };
  ground?: TextureRef;
  /** Smallest slot [w, d] in metres where it can be used; also its size when used as a decoration. */
  min?: [number, number];
  /** Paths may cross it (open areas). */
  walkable?: boolean;
}
export type Weights = Record<string, number>;
export const SITE_SIZES = ['small', 'medium', 'large'] as const;
export type SiteSize = (typeof SITE_SIZES)[number];
export interface PoiRecipe {
  id: string;
  description?: string;
  /** At least one size. A missing size is derived: large = medium plus an outer band of slots. */
  sizes: Partial<Record<SiteSize, RecipeSize>>;
  /** Slot kind -> pieces with weights. A piece is a key of `pieces`, of the built-in library (`listPieces()`), a generator id, or `nothing`. `main` is mandatory; `yard` slots stay open. */
  picks: Record<string, Weights>;
  /** Pieces defined by this recipe. */
  pieces?: Record<string, RecipePiece>;
  /** Things scattered in the yard, with weights (same names as in `picks`). */
  decor?: Weights;
  /** false = never fenced. `chance` is used when the site param `fenced` is "auto" (default 0.6). */
  fence?: { asset?: 'fence' | 'palisade'; style?: string; height?: number; chance?: number } | false;
  /** Path texture (default dirt_path); false = no path. */
  path?: TextureRef | false;
  /** Texture painted on yard slots; omitted = natural ground. */
  yard?: TextureRef;
  /** Owner banner beside the gate (default true); an object gives fixed `banner` params. */
  banner?: boolean | Record<string, JsonValue>;
  /** Density of wild plants and rocks at the border, 0..3 (default 1). */
  wild?: number;
  /** false keeps the skeleton unturned, so the main door always looks at the gate side given in the slots. */
  turn?: boolean;
}

export const normalizeSlot = (s: RecipeSlot): SlotObject => (Array.isArray(s)
  ? { kind: s[0], x: s[1], z: s[2], w: s[3], d: s[4], ...(s[5] ? { face: s[5] } : {}), ...(s[6] === undefined ? {} : { chance: s[6] }) }
  : s);

export const GATE_HALF_WIDTH = 1.7;
/** True when a slot stands in front of the gate (x near 0, z near half). */
export const blocksGate = (s: SlotObject, half: number): boolean =>
  s.kind !== 'yard' && s.x < GATE_HALF_WIDTH && s.x + s.w > -GATE_HALF_WIDTH && s.z + s.d > half - 2;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const FACES = ['S', 'N', 'E', 'W'];

/** Problems of a recipe in plain words (empty = valid). Accepts anything, because recipes may come from JSON written by an AI. */
export function validateRecipe(input: unknown): string[] {
  const errors: string[] = [];
  if (!isObject(input)) return ['recipe must be an object'];
  const r = input as unknown as PoiRecipe, own = isObject(r.pieces) ? r.pieces : {};
  if (typeof r.id !== 'string' || !r.id) errors.push('"id" must be a non-empty string');
  const known = (name: string): boolean => name === 'nothing' || name in own || name in PIECES || hasGenerator(name);
  const weights = (where: string, w: unknown): void => {
    if (!isObject(w) || !Object.keys(w).length) { errors.push(`${where} must be an object like { "house": 3, "nothing": 1 }`); return; }
    for (const [name, n] of Object.entries(w)) {
      if (typeof n !== 'number' || !(n >= 0)) errors.push(`${where}.${name}: the weight must be a number >= 0`);
      if (!known(name)) errors.push(`${where}: unknown piece "${name}" (not in "pieces", in the piece library, nor a generator id)`);
    }
  };
  const kinds = new Set<string>();
  if (!isObject(r.sizes) || !SITE_SIZES.some((s) => r.sizes[s])) errors.push('"sizes" needs at least one of small, medium, large');
  else for (const [name, size] of Object.entries(r.sizes)) {
    const at = `sizes.${name}`;
    if (!(SITE_SIZES as readonly string[]).includes(name)) { errors.push(`${at}: unknown size (use small, medium, large)`); continue; }
    if (!isObject(size) || typeof size.half !== 'number' || !(size.half >= 4 && size.half <= 40)) { errors.push(`${at}.half must be a number from 4 to 40`); continue; }
    if (!Array.isArray(size.skeletons) || !size.skeletons.length) { errors.push(`${at}.skeletons must have at least one skeleton`); continue; }
    size.skeletons.forEach((sk, i) => {
      const where = `${at}.skeletons[${i}]${typeof sk?.id === 'string' ? ` "${sk.id}"` : ''}`;
      if (!Array.isArray(sk?.slots)) { errors.push(`${where}: "slots" must be an array`); return; }
      // malformed entries are reported below; the others never read them
      const ok = (s: SlotObject | undefined): s is SlotObject => isObject(s) && typeof s.kind === 'string' && [s.x, s.z, s.w, s.d].every((n) => typeof n === 'number' && Number.isFinite(n)) && s.w > 0 && s.d > 0;
      const slots = (sk.slots as (RecipeSlot | null)[]).map((s) => (s ? normalizeSlot(s) : undefined));
      slots.forEach((s, k) => {
        if (!ok(s)) { errors.push(`${where} slot ${k}: use [kind, x, z, w, d, face?, chance?]`); return; }
        kinds.add(s.kind);
        if (s.face && !FACES.includes(s.face)) errors.push(`${where} slot ${k}: face must be S, N, E or W`);
        if (s.x < -size.half || s.z < -size.half || s.x + s.w > size.half || s.z + s.d > size.half) errors.push(`${where} slot ${k} (${s.kind}) is outside the site (|x|, |z| <= ${size.half})`);
        if (blocksGate(s, size.half)) errors.push(`${where} slot ${k} (${s.kind}) blocks the gate: keep |x| < ${GATE_HALF_WIDTH} free near z = ${size.half}, or make it a yard`);
        for (let j = 0; j < k; j++) { const o = slots[j]; if (ok(o) && s.x < o.x + o.w - 1e-6 && s.x + s.w > o.x + 1e-6 && s.z < o.z + o.d - 1e-6 && s.z + s.d > o.z + 1e-6) errors.push(`${where}: slots ${j} (${o.kind}) and ${k} (${s.kind}) overlap`); }
      });
      if (!slots.some((s) => ok(s) && s.kind === 'main')) errors.push(`${where} needs a "main" slot`);
    });
  }
  if (!isObject(r.picks)) errors.push('"picks" must map each slot kind to pieces with weights');
  else { for (const k of kinds) if (k !== 'yard' && !r.picks[k]) errors.push(`picks.${k} is missing (used by a slot)`); for (const [k, w] of Object.entries(r.picks)) weights(`picks.${k}`, w); }
  if (r.decor !== undefined) weights('decor', r.decor);
  for (const [name, p] of Object.entries(own) as [string, RecipePiece][]) {
    if (typeof p !== 'object' || !p || !(p.asset || p.items || p.scatter || p.ring)) { errors.push(`pieces.${name} needs "asset", "items", "scatter" or "ring"`); continue; }
    const assets = [p.asset, ...(Array.isArray(p.items) ? p.items.map((i) => i?.asset ?? '(item without asset)') : []), ...Object.keys(p.scatter?.assets ?? {})].filter((a): a is string => a !== undefined);
    for (const a of assets) if (!hasGenerator(a)) errors.push(`pieces.${name}: unknown generator "${a}"`);
    if (p.scatter && !(p.scatter.spacing >= 0.3)) errors.push(`pieces.${name}.scatter.spacing must be at least 0.3`);
  }
  return errors;
}

const recipes = new Map<string, PoiRecipe>();
/** Registers a recipe, so `custom-site` and `siteComposer` can use it by id. Piece names are checked when the site is built. */
export function defineRecipe(recipe: PoiRecipe): PoiRecipe { recipes.set(recipe.id, recipe); return recipe; }
export const getRecipe = (id: string): PoiRecipe | undefined => recipes.get(id);
export const listRecipes = (): PoiRecipe[] => [...recipes.values()];
/** Names of the built-in pieces that can be used in `picks` and `decor`, besides every generator id. */
export const listPieces = (): string[] => Object.keys(PIECES);
