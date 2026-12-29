import { getGenerator, hasGenerator, resolveGeneratorParams } from '../core/registry.js';
import type { Rng } from '../core/rng.js';
import type { Footprint, JsonValue } from '../core/types.js';

export const CONDITIONS = ['kept', 'abandoned', 'burnt'] as const;
export type Condition = (typeof CONDITIONS)[number];
export interface AssetUse { asset: string; params: Record<string, JsonValue> }

/** Keeps only params the generator knows and accepts, so modules can evolve without producing warnings. */
export function safeParams(asset: string, params: Record<string, JsonValue>): Record<string, JsonValue> {
  if (!hasGenerator(asset)) return params;
  const def = getGenerator(asset), specs = def.params as Record<string, { type: string }>, out: Record<string, JsonValue> = {};
  const { values, warnings } = resolveGeneratorParams(def, params);
  if (!warnings.length) return params;
  for (const [k, v] of Object.entries(params)) {
    if (k === 'seed') out.seed = v;
    else if (k in specs) out[k] = (values as Record<string, JsonValue>)[k]!;
  }
  return out;
}

type Change = Record<string, JsonValue> | null | ((rng: Rng) => Record<string, JsonValue> | null);
const maybe = (p: number, a: Record<string, JsonValue> | null, b: Record<string, JsonValue> | null = {}): Change => (rng) => (rng.chance(p) ? a : b);
/** null removes the piece. */
const ABANDONED: Record<string, Change> = {
  'farm-animal': null, beehive: null, campfire: { lit: false }, 'lamp-post': { lit: false }, 'market-stall': { abandoned: true }, cart: maybe(0.6, { broken: true, load: 'empty', covered: false }, { load: 'empty' }),
  'crop-field': maybe(0.7, { crop: 'fallow' }, { growth: 0.3 }), tent: maybe(0.6, { collapsed: true, style: 'ridge' }), barrel: maybe(0.6, { broken: true, contents: 'empty' }, { contents: 'empty' }), crate: { contents: 'empty', wood: 'old_planks' },
  'fence-gate': { style: 'broken' }, minecart: maybe(0.6, { tipped: true }), 'mine-entrance': { closed: true }, statue: { broken: true }, fountain: { dry: true }, 'treasure-chest-open': { looted: true }, banner: maybe(0.6, null),
  dock: { old: true, lantern: false }, 'drying-rack': maybe(0.5, null), haystack: maybe(0.5, null), sack: maybe(0.6, null), gravestone: { mossy: true, flowers: false }, 'mage-tower': { ruined: true }, shrine: { candles: false }, 'feed-trough': { content: 'empty' }, tree: { species: 'dead' }, 'log-pile': maybe(0.4, null),
};
const BURNT: Record<string, Change> = { ...ABANDONED, bench: maybe(0.5, null), 'open-shed': null, 'chicken-coop': null, 'log-pile': null, haystack: null, 'crop-field': { crop: 'fallow' }, woodpile: null, silo: maybe(0.6, null), signpost: maybe(0.5, null) };

/** Adapts one asset to the state of the place. Buildings of burnt places become ruins of the same size. */
export function applyCondition(use: AssetUse, condition: Condition, rng: Rng, footprint: Footprint | null): AssetUse | null {
  if (condition === 'kept' || !hasGenerator(use.asset)) return use;
  const def = getGenerator(use.asset), table = condition === 'burnt' ? BURNT : ABANDONED;
  if (use.asset in table) {
    const c = table[use.asset]!, change = typeof c === 'function' ? c(rng) : c;
    return change === null ? null : { asset: use.asset, params: { ...use.params, ...change } };
  }
  if (use.asset === 'fence') return { asset: 'fence', params: { ...use.params, style: use.params.style === 'stone' || use.params.style === 'iron' ? use.params.style : 'broken' } };
  if (def.category !== 'building' || use.asset === 'ruined-house') return use;
  const spec = (def.params as Record<string, { type: string; options?: readonly string[] }>).condition, burnt = condition === 'burnt';
  if (!burnt && spec?.options?.includes('worn')) return { asset: use.asset, params: { ...use.params, condition: rng.chance(0.45) ? 'ruined' : 'worn' } };
  if (footprint && rng.chance(burnt ? 0.9 : 0.4)) return { asset: 'ruined-house', params: { width: Math.max(3, Math.min(16, footprint.width - 1)), depth: Math.max(3, Math.min(14, footprint.depth - 1)), burnt } };
  return spec?.options?.includes('ruined') ? { asset: use.asset, params: { ...use.params, condition: 'ruined' } } : use;
}
