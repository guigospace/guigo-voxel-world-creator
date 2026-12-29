import { defineComposer } from '../../core/registry.js';
import type { JsonValue } from '../../core/types.js';
import { buildSite, siteFootprint } from '../build-site.js';
import { getRecipe, validateRecipe, type PoiRecipe } from '../recipe.js';
import { SITE_PARAMS } from '../site-composer.js';

/** Example shown to whoever writes a recipe: a herbalist with her garden. */
export const EXAMPLE_RECIPE: PoiRecipe = {
  id: 'herbalist',
  sizes: {
    small: { half: 9, unit: 1.1, decor: [2, 3], skeletons: [{ id: 'garden', slots: [['main', -8, -8, 9, 8, 'S'], ['yard', -3, 0, 7, 6], ['field', 2, -8, 6, 7], ['field', 4, 0, 4, 8], ['support', -8, 1, 5, 5, 'E']] }] },
    medium: { half: 13, unit: 1.1, decor: [3, 5], skeletons: [
      { id: 'house-back', slots: [['main', -5, -12, 10, 9, 'S'], ['yard', -4, -2, 8, 7], ['field', -12, -12, 6, 9], ['field', 6, -12, 6, 9], ['field', -12, -2, 7, 7], ['support', 5, -2, 7, 6, 'W'], ['support', -11, 6, 6, 6, 'E'], ['field', 5, 5, 7, 7]] },
      { id: 'house-side', slots: [['main', -12, -8, 9, 10, 'E'], ['yard', -2, -7, 7, 13], ['field', 6, -12, 6, 10], ['support', 6, -1, 6, 6, 'W'], ['field', -12, 3, 9, 8], ['field', 5, 6, 7, 6]] }] },
  },
  picks: { main: { cottage: 3, house: 1 }, support: { 'drying-shed': 3, storage: 1, 'work-shed': 1 }, field: { 'herb-garden': 4, 'mushroom-bed': 2, orchard: 1 } },
  pieces: {
    'herb-garden': { walkable: true, ground: 'farmland', scatter: { assets: { flowers: 3, fern: 1 }, params: { flowers: { kind: 'lavender' } }, spacing: 1.3, jitter: 0.1 } },
    'mushroom-bed': { walkable: true, ground: 'forest_floor', scatter: { assets: { mushroom: 1 }, params: { mushroom: { style: 'brown' } }, spacing: 1.2, jitter: 0.2, chance: 0.8 } },
    'drying-shed': { min: [3.6, 3], items: [{ asset: 'open-shed', params: { width: 4, depth: 3 } }, { asset: 'drying-rack', params: { hanging: 'herbs' }, at: [0, -0.3] }] },
  },
  decor: { well: 2, beehive: 2, bench: 1, 'lamp-post': 1, cauldron: 1, barrel: 1 },
  fence: { style: 'wattle', chance: 0.8 }, path: 'dirt_path', yard: 'dirt_path',
};

/** Recipe object, id of a registered recipe, or the example when empty. */
function readRecipe(value: JsonValue): { recipe: PoiRecipe; errors: string[] } {
  if (typeof value === 'string') { const r = getRecipe(value); return r ? { recipe: r, errors: [] } : { recipe: EXAMPLE_RECIPE, errors: [`no recipe registered as "${value}"`] }; }
  if (value === null || (typeof value === 'object' && !Array.isArray(value) && !Object.keys(value).length)) return { recipe: EXAMPLE_RECIPE, errors: [] };
  return { recipe: value as unknown as PoiRecipe, errors: validateRecipe(value) };
}

export const customSitePoi = defineComposer({
  id: 'custom-site', name: 'Custom site', category: 'poi', tags: ['custom', 'recipe', 'generator', 'village', 'camp'],
  description: 'Builds a new kind of place from a recipe written as data: slots, weighted pieces per slot, fence, path and decorations. Use it when no ready POI fits.',
  params: {
    recipe: { type: 'json', default: {}, description: 'Recipe object, or the id of a registered one ("farm"). Empty = a herbalist example. Shape: { id, sizes: { small|medium|large: { half, unit?, decor?: [min,max], skeletons: [{ id, slots: [[kind, x, z, width, depth, "S|N|E|W"?, chance?]] }] } }, picks: { main: { house: 1 }, <kind>: { <piece or generator id>: weight } }, pieces?: { name: { asset | items | scatter | ring, ground?, min? } }, decor?: { id: weight }, fence?: { style, chance } | false, path?, yard?, banner?, wild? }. Gate in the middle of +Z (z = half); x, z = left/back corner of the slot; a "main" slot is required and "yard" slots stay open' },
    ...SITE_PARAMS,
  },
  presets: { small: { description: 'Small example', params: { size: 'small' } }, 'from-id': { description: 'Uses a registered recipe', params: { recipe: 'sawmill' } } },
  footprint(p) { const { recipe, errors } = readRecipe(p.recipe); return siteFootprint(errors.length ? EXAMPLE_RECIPE : recipe, p.size); },
  compose(p, ctx) {
    const { recipe, errors } = readRecipe(p.recipe);
    if (errors.length) throw new Error(`Invalid recipe: ${errors.join('; ')}`);
    return buildSite(recipe, p, ctx);
  },
});
