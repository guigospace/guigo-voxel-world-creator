import type { ComposeContext, JsonValue, TextureRef } from '../core/types.js';

export const SITE_BIOMES = ['auto', 'plains', 'forest', 'desert', 'snow', 'swamp', 'jungle', 'mountain'] as const;
export type SiteBiome = Exclude<(typeof SITE_BIOMES)[number], 'auto'>;
interface WildThing { asset: string; weight: number; params?: Record<string, JsonValue> }
export interface BiomeKit {
  /** Plants and rocks around the site. */
  wild: WildThing[];
  /** Species for trees planted by recipes. */
  tree: string;
  /** Preferred building styles, first match wins. */
  styles: string[];
  path: TextureRef; rock: string;
}
const tree = (species: string, height: number, weight = 2, more: Record<string, JsonValue> = {}): WildThing => ({ asset: 'tree', weight, params: { species, height, ...more } });
const KITS: Record<SiteBiome, BiomeKit> = {
  plains: { wild: [tree('oak', 4.6), tree('birch', 5), { asset: 'bush', weight: 3 }, { asset: 'flowers', weight: 3 }, { asset: 'grass-tuft', weight: 4 }, { asset: 'rock', weight: 1, params: { size: 0.9 } }], tree: 'oak', styles: [], path: 'dirt_path', rock: 'stone' },
  forest: { wild: [tree('oak', 5.4, 4), tree('pine', 6, 4), { asset: 'fern', weight: 3 }, { asset: 'bush', weight: 2 }, { asset: 'mushroom', weight: 1 }, { asset: 'fallen-log', weight: 1, params: { length: 2.4 } }, { asset: 'stump', weight: 1 }], tree: 'oak', styles: ['log', 'timber'], path: 'dirt_path', rock: 'stone' },
  desert: { wild: [{ asset: 'cactus', weight: 4, params: { height: 2.2 } }, tree('palm', 5, 1), { asset: 'rock', weight: 3, params: { size: 1.2, style: 'sandstone' } }, { asset: 'bush', weight: 2, params: { style: 'dry' } }, { asset: 'grass-tuft', weight: 2, params: { style: 'dry' } }], tree: 'palm', styles: ['adobe', 'desert', 'plaster'], path: 'red_sand', rock: 'sandstone' },
  snow: { wild: [tree('pine', 5.6, 4, { snow: true }), { asset: 'rock', weight: 2, params: { size: 1.1, style: 'snowy' } }, { asset: 'bush', weight: 2, params: { style: 'snowy' } }, { asset: 'stump', weight: 1 }], tree: 'pine', styles: ['nordic', 'log'], path: 'gravel', rock: 'snow' },
  swamp: { wild: [tree('willow', 5, 2), tree('dead', 5, 2), { asset: 'reeds', weight: 4 }, { asset: 'mushroom', weight: 1 }, { asset: 'fern', weight: 2 }, { asset: 'rock', weight: 1, params: { size: 1, style: 'mossy' } }], tree: 'willow', styles: ['log', 'timber'], path: 'mud', rock: 'stone' },
  jungle: { wild: [tree('jungle', 6.5, 3), tree('palm', 5, 2), { asset: 'fern', weight: 4 }, { asset: 'bush', weight: 2, params: { style: 'tropical' } }, { asset: 'rock', weight: 1, params: { size: 1, style: 'mossy' } }], tree: 'palm', styles: ['log', 'timber'], path: 'dirt_path', rock: 'stone' },
  mountain: { wild: [tree('pine', 5.4, 2), { asset: 'rock', weight: 5, params: { size: 1.4 } }, { asset: 'bush', weight: 1, params: { style: 'dry' } }, { asset: 'grass-tuft', weight: 2, params: { style: 'dry' } }], tree: 'pine', styles: ['stone', 'log'], path: 'gravel', rock: 'stone' },
};
const WORDS: [RegExp, SiteBiome][] = [[/desert|badland|sand|beach|savanna/, 'desert'], [/snow|tundra|ice|glac/, 'snow'], [/swamp|marsh|bog/, 'swamp'], [/jungle|tropic/, 'jungle'], [/mountain|rock|hill|volcan|alpine/, 'mountain'], [/forest|taiga|wood/, 'forest']];

/** `auto` reads the terrain under the site; without terrain it is plains. */
export function biomeKit(biome: (typeof SITE_BIOMES)[number], ground: ComposeContext['ground']): BiomeKit {
  if (biome !== 'auto') return KITS[biome];
  const here = ground?.biome(0, 0).toLowerCase() ?? '';
  return KITS[WORDS.find(([re]) => re.test(here))?.[1] ?? 'plains'];
}
