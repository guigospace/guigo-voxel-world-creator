import { defineComposer } from '../core/registry.js';
import type { ComposerDefinition, JsonValue, ParamSchema } from '../core/types.js';
import { SITE_BIOMES } from './biomes.js';
import { buildSite, siteFootprint, type SiteOptions } from './build-site.js';
import { INTERIORS, INTERIORS_TEXT } from '../structures/furnish.js';
import { CONDITIONS } from './conditions.js';
import { defineRecipe, SITE_SIZES, type PoiRecipe } from './recipe.js';

/** Params shared by every recipe-based site. */
export const SITE_PARAMS = {
  size: { type: 'enum', default: 'medium', options: SITE_SIZES, description: 'small, medium or large layout' },
  condition: { type: 'enum', default: 'kept', options: CONDITIONS, description: 'kept = inhabited, abandoned = decayed and overgrown, burnt = destroyed by fire' },
  biome: { type: 'enum', default: 'auto', options: SITE_BIOMES, description: 'Plants, path and building style; auto reads the terrain' },
  fenced: { type: 'enum', default: 'auto', options: ['auto', 'yes', 'no'], description: 'Outer fence with a gate at +Z; auto = decided by the recipe' },
  color: { type: 'texture', default: 'cloth_red', description: 'Owner banner colour' },
  interiors: { type: 'enum', default: 'auto', options: INTERIORS, description: INTERIORS_TEXT },
} as const;

export interface SiteDefinition {
  id: string; name: string; description: string; tags: string[]; recipe: PoiRecipe;
  /** Values of the `variant` param: each one replaces some `picks` (and decor) of the recipe. The first is the default. */
  variants?: Record<string, { description: string; picks?: PoiRecipe['picks']; decor?: PoiRecipe['decor'] }>;
  presets?: Record<string, { description: string; params: Record<string, JsonValue> }>;
}

/** Registers a recipe and a composer for it with the common params. */
export function siteComposer(def: SiteDefinition): ComposerDefinition<any> {
  const recipe = defineRecipe(def.recipe), names = Object.keys(def.variants ?? {});
  const variant: ParamSchema = names.length ? { variant: { type: 'enum', default: names[0]!, options: names, description: Object.entries(def.variants!).map(([k, v]) => `${k} = ${v.description}`).join('; ') } } : {};
  return defineComposer({
    id: def.id, name: def.name, category: 'poi', description: def.description, tags: def.tags,
    params: { ...SITE_PARAMS, ...variant },
    presets: { small: { description: 'Small version', params: { size: 'small' } }, abandoned: { description: 'Decayed and empty', params: { condition: 'abandoned' } }, ...def.presets } as never,
    footprint: (p) => siteFootprint(recipe, (p as unknown as SiteOptions).size),
    compose(p, ctx) {
      const v = def.variants?.[(p as unknown as { variant: string }).variant];
      return buildSite(v ? { ...recipe, picks: { ...recipe.picks, ...v.picks }, ...(v.decor ? { decor: v.decor } : {}) } : recipe, p as unknown as SiteOptions, ctx);
    },
  }) as ComposerDefinition<any>;
}
