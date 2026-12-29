import type { JsonValue, TextureRef } from '../../core/types.js';
import { TREE_SPECIES, type TreeSpecies } from '../trees/tree.js';

export interface Undergrowth { asset: string; params?: Record<string, JsonValue>; weight: number }
export interface GrovePalette {
  trees: readonly (readonly [TreeSpecies, number])[];
  /** Plants and stones between the trees. */
  under: readonly Undergrowth[];
  floor: TextureRef;
  snow?: boolean;
}
const u = (asset: string, weight: number, params?: Record<string, JsonValue>): Undergrowth => ({ asset, weight, ...(params ? { params } : {}) });
const temperate = [
  u('grass-tuft', 7, { style: 'lush' }), u('flowers', 2, { kind: 'mixed' }), u('fern', 2), u('bush', 2, { style: 'round' }), u('bush', 1, { style: 'berry' }),
  u('mushroom', 1, { style: 'brown' }), u('rock', 1, { style: 'mossy', size: 1.1 }), u('fallen-log', 0.4, { length: 2.6, diameter: 0.5 }), u('stump', 0.4),
];
const PALETTES = {
  temperate: { trees: [['oak', 5], ['birch', 3], ['autumn', 0.6]], under: temperate, floor: 'forest_floor' },
  autumn: { trees: [['autumn', 6], ['birch', 2], ['oak', 1]], under: [u('grass-tuft', 5, { style: 'dry' }), u('fern', 2, { style: 'autumn' }), u('bush', 2, { style: 'autumn' }), u('mushroom', 2, { style: 'red' }), u('rock', 1, { style: 'mossy', size: 1 }), u('fallen-log', 0.5, { length: 2.6, diameter: 0.5 })], floor: 'forest_floor' },
  taiga: { trees: [['pine', 8], ['birch', 1]], under: [u('grass-tuft', 4, { style: 'dark' }), u('fern', 3, { style: 'dark' }), u('mushroom', 1, { style: 'red' }), u('rock', 1.5, { style: 'boulder', size: 1.3 }), u('fallen-log', 0.6, { length: 3, diameter: 0.5, wood: 'pine' }), u('stump', 0.6, { wood: 'pine' })], floor: 'forest_floor' },
  snowy: { trees: [['pine', 8], ['dead', 1]], under: [u('grass-tuft', 4, { style: 'snowy' }), u('bush', 2, { style: 'snowy' }), u('rock', 2, { style: 'snowy', size: 1.3 }), u('stump', 0.6, { wood: 'pine' })], floor: 'snow', snow: true },
  jungle: { trees: [['jungle', 4], ['palm', 3]], under: [u('fern', 5, { style: 'dark', size: 1.7 }), u('bush', 4, { style: 'tropical' }), u('grass-tuft', 3, { style: 'dark', height: 0.7 }), u('bamboo', 1, { height: 4, width: 1.2, canes: 6 }), u('flowers', 1, { kind: 'poppy' }), u('rock', 1, { style: 'mossy', size: 1.4 })], floor: 'grass_dark' },
  tropical: { trees: [['palm', 1]], under: [u('bush', 3, { style: 'tropical' }), u('grass-tuft', 4, { style: 'lush' }), u('flowers', 2, { kind: 'poppy' }), u('rock', 1, { style: 'sandstone', size: 1 })], floor: 'sand' },
  swamp: { trees: [['willow', 5], ['dead', 3]], under: [u('reeds', 5), u('fern', 2, { style: 'dark' }), u('mushroom', 2, { style: 'brown' }), u('fallen-log', 1, { length: 3, diameter: 0.6, wood: 'dead' }), u('grass-tuft', 3, { style: 'dark' })], floor: 'swamp' },
  savanna: { trees: [['acacia', 6], ['baobab', 0.7]], under: [u('grass-tuft', 8, { style: 'dry', height: 0.8 }), u('bush', 2, { style: 'dry' }), u('rock', 1, { style: 'sandstone', size: 1.3 })], floor: 'savanna' },
  blossom: { trees: [['cherry', 6], ['birch', 1]], under: [u('grass-tuft', 5, { style: 'green' }), u('flowers', 4, { kind: 'daisy' }), u('bush', 2, { style: 'flowering' }), u('rock', 1, { style: 'flat', size: 1.1 })], floor: 'grass' },
  haunted: { trees: [['dead', 1]], under: [u('grass-tuft', 3, { style: 'dry' }), u('bush', 3, { style: 'dry' }), u('mushroom', 1, { style: 'glowing' }), u('rock', 1, { style: 'dark', size: 1.2 }), u('stump', 1, { wood: 'dead' }), u('fallen-log', 0.7, { length: 2.6, wood: 'dead' })], floor: 'mud' },
} satisfies Record<string, GrovePalette>;

export type GroveMix = keyof typeof PALETTES;
const MIXES = Object.keys(PALETTES) as GroveMix[];
/** Undergrowth used when the grove has a single species. */
const HOME: Record<TreeSpecies, GroveMix> = {
  oak: 'temperate', birch: 'temperate', pine: 'taiga', palm: 'tropical', willow: 'swamp', autumn: 'autumn', cherry: 'blossom', dead: 'haunted', jungle: 'jungle', acacia: 'savanna', cypress: 'temperate', baobab: 'savanna',
};
/** `autumn` names both a mix and a species; the mix wins because it already is mostly maples. */
export const GROVE_SPECIES = [...MIXES, ...TREE_SPECIES.filter((s) => !(MIXES as string[]).includes(s))] as readonly (GroveMix | TreeSpecies)[];
export function grovePalette(species: GroveMix | TreeSpecies): GrovePalette {
  if (species in PALETTES) return PALETTES[species as GroveMix];
  const s = species as TreeSpecies;
  return { ...PALETTES[HOME[s]], trees: [[s, 1]] };
}
