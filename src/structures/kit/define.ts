import { defineModel, resolveGeneratorParams, getGenerator } from '../../core/registry.js';
import { hashString, Rng } from '../../core/rng.js';
import type { BuildContext, EnumParam, Footprint, JsonValue, ModelDefinition, NumberParam, ParamSchema, ParamValues, TextureParam } from '../../core/types.js';
import { CONDITIONS, type BuildingKit, type Condition } from './building.js';
import { linkWindows, type InteriorRoom } from './rooms.js';
import { STYLE_HELP, STYLE_IDS, type Style, type StyleId } from './style.js';

type Plan = (params: ParamValues<ParamSchema>, ctx: BuildContext) => BuildingKit;
const plans = new Map<string, Plan>();

/** Like `defineModel`, but `build` returns the kit: the blueprint is finished here and `interiorRooms` can read the rooms. */
export function defineBuilding<const P extends ParamSchema>(def: Omit<ModelDefinition<P>, 'kind' | 'build' | 'category'> & { build(params: ParamValues<P>, ctx: BuildContext): BuildingKit }): ModelDefinition<P> {
  // always the same generator for a seed: the scene and `interiorRooms` must agree on the plan
  const plan = (p: ParamValues<P>, ctx: BuildContext): BuildingKit => def.build(p, { seed: ctx.seed, rng: new Rng(hashString(`${def.id}:${ctx.seed}`)) });
  plans.set(def.id, plan as unknown as Plan);
  return defineModel<P>({ ...def, category: 'building', build: (p: ParamValues<P>, ctx: BuildContext) => plan(p, ctx).finish() } as unknown as Omit<ModelDefinition<P>, 'kind'>);
}
/** Ids with rooms to furnish. */
export const listBuildings = (): string[] => [...plans.keys()];
/** Rooms of a building for the given params (same `seed`, `preset`...). Empty for unknown ids. */
export function interiorRooms(asset: string, params: Record<string, JsonValue> = {}): InteriorRoom[] {
  const plan = plans.get(asset);
  if (!plan) return [];
  const { values, seed } = resolveGeneratorParams(getGenerator(asset), params);
  return linkWindows(plan(values, { seed, rng: new Rng(seed) }));
}

// ---- parameter helpers shared by the buildings
export const styleParam = (def: StyleId): EnumParam<StyleId> => ({ type: 'enum', default: def, options: STYLE_IDS, description: `Architecture: ${STYLE_HELP}` });
export const conditionParam: EnumParam<Condition> = { type: 'enum', default: 'new', options: CONDITIONS, description: 'new, worn (moss, missing shutters) or ruined (broken roof, no glass, rubble; still enterable)' };
export const doorParam: EnumParam<'open' | 'closed'> = { type: 'enum', default: 'open', options: ['open', 'closed'], description: 'Front door: open lets characters walk in, closed is solid' };
export const litParam: NumberParam = { type: 'number', default: 0.4, min: 0, max: 1, description: 'Share of windows with warm light, 0 = none, 1 = all (night scenes)' };
export const metresParam = (value: number, min: number, max: number, description: string): NumberParam => ({ type: 'number', default: value, min, max, description });
export const floorsParam = (value: number, max: number): NumberParam => ({ type: 'int', default: value, min: 1, max, description: 'Storeys of 2.8 m, connected by stairs' });
export const optionalTexture = (what: string): TextureParam => ({ type: 'texture', default: '', description: `${what}; empty = chosen by style and seed` });
/** Style overrides from optional texture params. */
export function textureOverrides(o: { wall?: unknown; roof?: unknown }): Partial<Style> {
  return { ...(o.wall ? { wall: o.wall as Style['wall'], ground: o.wall as Style['ground'] } : {}), ...(o.roof ? { roof: o.roof as Style['roof'] } : {}) };
}
/** Even number of voxels for a size in metres, so buildings stay centred. */
export const even = (metres: number): number => Math.round(metres * 5) * 2;
export const box = (width: number, depth: number, height: number): Footprint => ({ width, depth, height });
