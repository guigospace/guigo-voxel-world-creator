import type { JsonValue } from '../core/types.js';

/** One kind of plant or rock. `variants` are cycled together with the seed, so few distinct geometries are needed. */
export interface FloraItem { asset: string; weight: number; variants?: Record<string, JsonValue>[]; id?: string }
/** `cover` = share of the candidate places used (0..1); `clump` = 0 evenly spread, 1 only inside groves. */
export interface FloraLayer { cover: number; clump: number; items: FloraItem[] }
/** Fields of tall and short grass. `cover` = share of the open ground they take. */
export interface Meadow { style: string; height: number; cover: number }
export interface Flora { trees: FloraLayer; mid: FloraLayer; ground: FloraLayer; shore?: FloraLayer; meadow?: Meadow }

const tree = (species: string, weight: number, heights: number[], extra: Record<string, JsonValue> = {}): FloraItem => ({ asset: 'tree', weight, id: species, variants: heights.map((height) => ({ species, height, ...extra })) });
const rock = (weight: number, sizes = [0.8, 1.4, 2.4], style?: string): FloraItem => ({ asset: 'rock', weight, variants: sizes.map((size) => ({ size, ...(style ? { style } : {}) })) });
const item = (asset: string, weight: number, ...variants: Record<string, JsonValue>[]): FloraItem => ({ asset, weight, ...(variants.length ? { variants } : {}) });
const grass = (weight: number, style: string, ...heights: number[]): FloraItem => ({ asset: 'grass-tuft', weight, id: 'grass', variants: heights.map((height) => ({ style, height })) });

const reeds: FloraLayer = { cover: 0.3, clump: 0.7, items: [item('reeds', 5, { height: 1.4 }, { height: 1.8 }, { height: 1.1 }), rock(1, [0.6, 1])] };
const FLORA: Record<string, Flora> = {
  plains: {
    meadow: { style: 'lush', height: 0.95, cover: 0.42 },
    trees: { cover: 0.3, clump: 0.85, items: [tree('oak', 5, [6.5, 8, 9.5]), tree('birch', 2, [7, 8.5]), tree('cherry', 0.3, [5.5, 6.5])] },
    mid: { cover: 0.22, clump: 0.4, items: [item('bush', 5, { size: 1.2 }, { size: 1.6, style: 'flowering' }, { size: 1, style: 'berry' }), rock(2), item('fallen-log', 0.4), item('stump', 0.3)] },
    ground: { cover: 0.42, clump: 0.55, items: [grass(6, 'green', 0.35, 0.5, 0.45), item('flowers', 3, { kind: 'mixed', size: 1 }, { kind: 'daisy', size: 1.2 }, { kind: 'poppy', size: 1.1 })] },
    shore: reeds,
  },
  forest: {
    meadow: { style: 'dark', height: 0.7, cover: 0.3 },
    trees: { cover: 0.78, clump: 0.35, items: [tree('oak', 5, [7.5, 9, 11]), tree('birch', 2, [8, 9.5]), tree('pine', 2.5, [9, 11, 13])] },
    mid: { cover: 0.4, clump: 0.2, items: [item('bush', 5, { size: 1.3 }, { size: 1.7 }, { size: 1.1, style: 'berry' }), rock(1.5), item('fallen-log', 1.2, { length: 3, wood: 'oak' }, { length: 4, wood: 'birch' }), item('stump', 0.8)] },
    ground: { cover: 0.45, clump: 0.3, items: [item('fern', 5, { size: 1 }, { size: 1.3 }), grass(4, 'dark', 0.4, 0.5), item('mushroom', 1.4, { style: 'red' }, { style: 'brown' }), item('flowers', 0.8, { kind: 'bluebell', size: 1 })] },
    shore: reeds,
  },
  jungle: {
    meadow: { style: 'lush', height: 1.05, cover: 0.35 },
    trees: { cover: 0.75, clump: 0.35, items: [tree('jungle', 5, [11, 14, 9]), tree('palm', 3, [7, 8.5, 6])] },
    mid: { cover: 0.5, clump: 0.2, items: [item('bush', 5, { size: 1.6, style: 'tropical' }, { size: 1.2, style: 'tropical' }), item('bamboo', 2, { height: 5 }, { height: 6.5 }), rock(1), item('fallen-log', 0.6)] },
    ground: { cover: 0.5, clump: 0.3, items: [item('fern', 6, { size: 1.2 }, { size: 1.6 }), grass(3, 'lush', 0.5, 0.7), item('flowers', 1, { kind: 'mixed', size: 1.2 })] },
    shore: { cover: 0.2, clump: 0.6, items: [tree('palm', 4, [6.5, 8, 7]), rock(1, [0.7, 1.2])] },
  },
  savanna: {
    meadow: { style: 'dry', height: 1.1, cover: 0.55 },
    trees: { cover: 0.12, clump: 0.5, items: [tree('acacia', 6, [6.5, 8, 7]), tree('baobab', 0.6, [9, 11])] },
    mid: { cover: 0.16, clump: 0.5, items: [item('bush', 4, { size: 1.1, style: 'dry' }, { size: 1.5, style: 'dry' }), rock(2)] },
    ground: { cover: 0.55, clump: 0.5, items: [grass(6, 'dry', 0.7, 0.9, 0.5)] },
    shore: reeds,
  },
  desert: {
    trees: { cover: 0.07, clump: 0.55, items: [item('cactus', 5, { height: 3.2 }, { height: 2.4 }, { height: 4 }), tree('dead', 1, [4.5, 5.5])] },
    mid: { cover: 0.12, clump: 0.5, items: [rock(4, [0.9, 1.6, 2.6], 'sandstone'), item('cactus', 3, { style: 'barrel', height: 0.8 }, { style: 'prickly-pear', height: 1.2 }), item('bush', 1.5, { size: 0.9, style: 'dry' })] },
    ground: { cover: 0.07, clump: 0.7, items: [grass(3, 'dry', 0.4, 0.5), rock(1, [0.4, 0.6], 'sandstone')] },
    shore: { cover: 0.35, clump: 0.4, items: [tree('palm', 4, [6.5, 8, 7]), item('reeds', 3, { height: 1.4 }), item('bush', 2, { size: 1.2 })] },
  },
  badlands: {
    trees: { cover: 0.05, clump: 0.5, items: [tree('dead', 3, [4.5, 6]), item('cactus', 2, { height: 3 }, { height: 2.2 })] },
    mid: { cover: 0.2, clump: 0.5, items: [rock(5, [1, 1.8, 3], 'red'), item('bush', 2, { size: 1, style: 'dry' })] },
    ground: { cover: 0.12, clump: 0.6, items: [grass(4, 'dry', 0.4, 0.55), rock(1, [0.5], 'red')] },
  },
  snow: {
    meadow: { style: 'snowy', height: 0.45, cover: 0.14 },
    trees: { cover: 0.42, clump: 0.7, items: [tree('pine', 6, [8, 10, 12], { snow: true }), tree('dead', 0.5, [5.5, 6.5])] },
    mid: { cover: 0.16, clump: 0.4, items: [rock(3, [0.9, 1.5, 2.4], 'snowy'), item('bush', 2, { size: 1.2, style: 'snowy' }), item('stump', 0.5, { wood: 'pine' })] },
    ground: { cover: 0.12, clump: 0.6, items: [grass(4, 'snowy', 0.35, 0.45)] },
  },
  mountain: {
    meadow: { style: 'green', height: 0.5, cover: 0.25 },
    trees: { cover: 0.2, clump: 0.8, items: [tree('pine', 6, [7, 9, 10.5])] },
    mid: { cover: 0.42, clump: 0.3, items: [rock(6, [1.2, 2, 3.2]), item('bush', 1, { size: 1 })] },
    ground: { cover: 0.25, clump: 0.5, items: [grass(4, 'green', 0.3, 0.4), rock(2, [0.5, 0.7]), item('flowers', 0.8, { kind: 'bluebell', size: 0.8 })] },
  },
  swamp: {
    meadow: { style: 'dark', height: 0.85, cover: 0.32 },
    trees: { cover: 0.42, clump: 0.5, items: [tree('willow', 4, [7, 8.5]), tree('dead', 2, [5.5, 7]), tree('cypress', 1.5, [9, 11])] },
    mid: { cover: 0.3, clump: 0.3, items: [item('fallen-log', 2), item('bush', 3, { size: 1.3 }), item('mushroom', 1.5, { style: 'brown', height: 0.8 }), item('stump', 1), rock(1, [0.8, 1.3], 'mossy')] },
    ground: { cover: 0.45, clump: 0.3, items: [grass(4, 'dark', 0.5, 0.7), item('fern', 2, { size: 1.1, style: 'dark' }), item('mushroom', 1.5, { style: 'brown' }, { style: 'glowing' })] },
    shore: { cover: 0.55, clump: 0.5, items: [item('reeds', 6, { height: 1.6 }, { height: 2 }, { height: 1.2 })] },
  },
  volcanic: {
    trees: { cover: 0.05, clump: 0.5, items: [tree('dead', 1, [4.5, 6])] },
    mid: { cover: 0.3, clump: 0.4, items: [rock(5, [1, 1.8, 3], 'basalt')] },
    ground: { cover: 0.08, clump: 0.5, items: [rock(1, [0.5, 0.8], 'basalt')] },
  },
  beach: {
    trees: { cover: 0.12, clump: 0.6, items: [tree('palm', 1, [6.5, 8, 7])] },
    mid: { cover: 0.1, clump: 0.5, items: [rock(2, [0.8, 1.4]), item('bush', 1, { size: 1, style: 'tropical' })] },
    ground: { cover: 0.08, clump: 0.6, items: [grass(1, 'dry', 0.4, 0.5)] },
  },
};
export const FLORA_BIOMES = Object.keys(FLORA);
export const floraOf = (biome: string): Flora => FLORA[biome] ?? FLORA.plains!;
