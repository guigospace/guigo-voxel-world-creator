import { resolveParams } from './params.js';
import type {
  Category, ComposerDefinition, Footprint, GeneratorDefinition, JsonValue, ModelDefinition, ParamSchema, ParamValues,
} from './types.js';

const generators = new Map<string, GeneratorDefinition>();

function register(def: GeneratorDefinition): void {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(def.id)) throw new Error(`Generator id "${def.id}" must be kebab-case`);
  if (generators.has(def.id)) throw new Error(`Generator "${def.id}" is already registered`);
  if ('seed' in def.params || 'preset' in def.params) throw new Error(`Generator "${def.id}": "seed" and "preset" are reserved params`);
  generators.set(def.id, def);
}

/** Registers a voxel model generator and returns its definition. */
export function defineModel<const P extends ParamSchema>(def: Omit<ModelDefinition<P>, 'kind'>): ModelDefinition<P> {
  const full: ModelDefinition<P> = { kind: 'model', ...def };
  register(full);
  return full;
}
/** Registers a generator that arranges other generators. */
export function defineComposer<const P extends ParamSchema>(def: Omit<ComposerDefinition<P>, 'kind'>): ComposerDefinition<P> {
  const full: ComposerDefinition<P> = { kind: 'composer', ...def };
  register(full);
  return full;
}
export const hasGenerator = (id: string): boolean => generators.has(id);
export function getGenerator(id: string): GeneratorDefinition {
  const def = generators.get(id);
  if (def) return def;
  const words = id.split('-').filter((w) => w.length > 2);
  const near = [...generators.values()].filter((g) => words.some((w) => g.id.includes(w) || g.tags.includes(w))).slice(0, 8).map((g) => g.id);
  throw new Error(`Unknown generator "${id}".${near.length ? ` Similar: ${near.join(', ')}` : ' Use listGenerators() to see the catalog.'}`);
}
/** Removes a generator (tests and hot reload). */
export const unregisterGenerator = (id: string): boolean => generators.delete(id);

export interface GeneratorFilter { category?: Category; kind?: 'model' | 'composer'; query?: string }
/** Catalog search: `query` words match id, name, tags and description. */
export function listGenerators(filter: GeneratorFilter = {}): GeneratorDefinition[] {
  const words = (filter.query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const score = (g: GeneratorDefinition): number => {
    const strong = `${g.id} ${g.name} ${g.tags.join(' ')}`.toLowerCase(), weak = g.description.toLowerCase();
    return words.reduce((s, w) => s + (strong.includes(w) ? 3 : weak.includes(w) ? 1 : 0), 0);
  };
  const list = [...generators.values()].filter((g) => (!filter.category || g.category === filter.category) && (!filter.kind || g.kind === filter.kind));
  if (!words.length) return list;
  return list.map((g) => ({ g, s: score(g) })).filter((e) => e.s > 0).sort((a, b) => b.s - a.s).map((e) => e.g);
}

export interface ResolvedParams { seed: number; values: ParamValues<ParamSchema>; warnings: string[] }
/** Merges defaults, `params.preset` and explicit params. `params.seed` defaults to 1. */
export function resolveGeneratorParams(def: GeneratorDefinition, input: Record<string, JsonValue> = {}): ResolvedParams {
  const warnings: string[] = [];
  let merged = input;
  if (typeof input.preset === 'string') {
    const preset = def.presets?.[input.preset];
    if (preset) merged = { ...(preset.params as Record<string, JsonValue>), ...input };
    else warnings.push(`unknown preset "${input.preset}" for ${def.id} (available: ${Object.keys(def.presets ?? {}).join(', ') || 'none'})`);
  }
  const { values, warnings: more } = resolveParams(def.params as ParamSchema, merged);
  const seed = typeof input.seed === 'number' && Number.isFinite(input.seed) ? Math.abs(Math.floor(input.seed)) : 1;
  return { seed, values, warnings: [...warnings, ...more] };
}
export function footprintOf(asset: string, params: Record<string, JsonValue> = {}): Footprint | null {
  const def = generators.get(asset);
  return def ? def.footprint(resolveGeneratorParams(def, params).values as never) : null;
}
