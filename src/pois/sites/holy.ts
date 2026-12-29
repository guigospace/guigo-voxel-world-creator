import { siteComposer } from '../site-composer.js';
import * as L from './layouts/holy.js';
import { recipeLayouts } from './layouts/own.js';

export const sanctuarySite = siteComposer({
  id: 'sanctuary', name: 'Sanctuary', tags: ['temple', 'religion', 'monastery', 'healing', 'peaceful'],
  description: 'Quiet holy place: church or chapel, cloister cells, statue garden, flower beds, orchard and benches.',
  recipe: {
    id: 'sanctuary', yard: 'flagstone', path: 'flagstone', fence: { style: 'stone', height: 0.9, chance: 0.7 },
    sizes: { small: { half: 10, unit: 1.25, skeletons: L.sanctuarySmall }, medium: { half: 13, unit: 1.25, decor: [4, 6], skeletons: L.sanctuaryMedium } },
    picks: { main: { chapel: 5, church: 2, 'open-temple': 1.5 }, support: { cottage: 3, 'statue-garden': 3, 'shrine-corner': 2 }, field: { 'flower-beds': 5, graves: 1.5, orchard: 2, 'vegetable-garden': 1 } },
    pieces: {
      'open-temple': { min: [7, 6], ground: 'marble', items: [{ asset: 'shrine', params: { style: 'altar', stone: 'marble' }, at: [0, -0.5] }, ...[-1, 1].flatMap((x) => [-0.95, 0, 0.95].map((z) => ({ asset: 'broken-column', params: { whole: true, height: 3.6 }, at: [x * 0.85, z] as [number, number] })))] },
      'shrine-corner': { min: [2.4, 2.4], items: [{ asset: 'shrine', at: [0, -0.3] }, { asset: 'flowers', at: [-0.8, 0.8] }, { asset: 'flowers', at: [0.8, 0.8] }] },
    },
    decor: { bench: 4, fountain: 2, 'lamp-post': 3, shrine: 2, well: 1, statue: 1 },
  },
});

export const ruinsSite = siteComposer({
  id: 'ruins', name: 'Ruins', tags: ['ruin', 'ancient', 'abandoned', 'temple', 'exploration', 'treasure'],
  description: 'Remains of an old temple or hall: broken walls, columns, fallen statue, altar and overgrowth, sometimes a forgotten chest.',
  recipe: {
    id: 'ruins', path: { id: 'flagstone', shade: 0.85 }, fence: false, banner: false, wild: 1.6,
    sizes: { small: { half: 8, unit: 1.1, decor: [2, 3], skeletons: L.ruinsSmall }, medium: { half: 10, unit: 1.2, decor: [3, 5], skeletons: L.ruinsMedium } },
    picks: { main: { 'ruined-temple': 3, 'ruined-hall': 2 }, support: { 'broken-walls': 4, 'lonely-arch': 3, columns: 3, 'fallen-statue': 2 }, field: { overgrowth: 4, columns: 2, 'broken-walls': 2, 'hidden-loot': 0.8 } },
    pieces: {
      'ruined-temple': { min: [7, 5.5], ground: { id: 'flagstone', shade: 0.85 }, items: [{ asset: 'shrine', params: { style: 'altar', candles: false, stone: 'mossy_stone_bricks' }, at: [0, -0.55] }, { asset: 'broken-column', params: { whole: true, height: 3.4 }, at: [-0.95, -0.95] }, { asset: 'broken-column', params: { height: 2.6 }, at: [0.95, -0.95] }, { asset: 'broken-column', params: { height: 1.2 }, at: [-0.95, 0] }, { asset: 'broken-column', params: { height: 2 }, at: [0.95, 0] }, { asset: 'broken-column', params: { height: 1.4, fallen: true }, at: [0.9, 1] }, { asset: 'broken-column', params: { whole: true, height: 3.4 }, at: [-0.95, 0.95] }] },
      'ruined-hall': { asset: 'ruined-house', params: { width: 9, depth: 7, burnt: false, wall: 'mossy_stone_bricks' } },
      'hidden-loot': { min: [2.4, 2.4], items: [{ asset: 'treasure-chest-open', at: [0, -0.3] }, { asset: 'skeleton-remains', at: [0.8, 0.8] }] },
    },
    decor: { rock: 2, 'broken-column': 3, 'skeleton-remains': 1, 'fallen-log': 1, 'standing-stone': 1 },
  },
  presets: { jungle: { description: 'Swallowed by the jungle', params: { biome: 'jungle' } }, desert: { description: 'Half buried in the desert', params: { biome: 'desert' } } },
});

export const graveyardSite = siteComposer({
  id: 'graveyard', name: 'Graveyard', tags: ['cemetery', 'death', 'church', 'undead', 'spooky'],
  description: 'Rows of varied graves behind an iron railing, with a crypt or chapel, dead trees, benches and lamps.',
  recipe: {
    id: 'graveyard', path: 'gravel', fence: { style: 'iron', height: 1.4, chance: 1 }, banner: false, wild: 0.8,
    sizes: { small: { half: 9, decor: [2, 3], skeletons: recipeLayouts.graveyardSmall }, medium: { half: 14, decor: [4, 6], skeletons: recipeLayouts.graveyardMedium } },
    picks: { main: { crypt: 3, chapel: 1.5 }, support: { 'mourning-statue': 3, 'dead-corner': 2, 'open-grave': 2 }, field: { graves: 1 } },
    pieces: {
      crypt: { min: [6, 5], ground: 'flagstone', items: [{ asset: 'stone-crypt', at: [0, -0.4] }, { asset: 'lamp-post', params: { style: 'brazier' }, at: [-0.9, 0.95] }, { asset: 'lamp-post', params: { style: 'brazier' }, at: [0.9, 0.95] }] },
      'mourning-statue': { min: [3, 3], items: [{ asset: 'statue', params: { style: 'guardian', stone: 'marble' }, at: [0, -0.4] }, { asset: 'bench', params: { style: 'stone' }, at: [0, 0.95] }] },
      'dead-corner': { min: [3.4, 3.4], items: [{ asset: 'tree', params: { species: 'dead', height: 4.4 } }, { asset: 'gravestone', params: { style: 'wooden' }, at: [-1, 0.8] }] },
      'open-grave': { min: [3, 3.6], items: [{ asset: 'gravestone', params: { style: 'cross' }, at: [-0.7, 0] }, { asset: 'coffin', params: { open: true }, at: [0.7, 0] }] },
    },
    decor: { bench: 2, 'lamp-post': 3, shrine: 1, gravestone: 2, stump: 1 },
  },
  presets: { haunted: { description: 'Forgotten and overgrown', params: { condition: 'abandoned', biome: 'swamp' } } },
});

export const oasisSite = siteComposer({
  id: 'oasis', name: 'Oasis', tags: ['desert', 'water', 'palm', 'rest', 'caravan'],
  description: 'Pond with palms and reeds in the desert, nomad pavilions, a fire and resting caravans.',
  recipe: {
    id: 'oasis', path: 'red_sand', fence: false, wild: 1.4, turn: true,
    sizes: { small: { half: 10, decor: [1, 3], skeletons: recipeLayouts.oasisSmall }, medium: { half: 14, decor: [3, 4], skeletons: recipeLayouts.oasisMedium } },
    picks: { main: { spring: 1 }, support: { 'nomad-tent': 5, caravans: 1.5, 'stall-row': 1, 'fire-circle': 2 }, field: { palms: 4, 'date-garden': 1 } },
    pieces: {
      spring: { min: [7, 6], ground: 'grass', items: [{ asset: 'pond', params: { width: 14, depth: 12 } }, ...([[-0.85, -0.7], [0.8, -0.75], [0.9, 0.45], [-0.9, 0.5]] as [number, number][]).map((at) => ({ asset: 'reeds', at })), { asset: 'rock', params: { style: 'sandstone', size: 1.4 }, at: [0.5, 0.9] }] },
      'nomad-tent': { asset: 'tent', params: { style: 'pavilion', width: 4.4, depth: 4.2, cloth: 'striped_yellow', trim: 'cloth_red' }, min: [4.9, 4.7] },
      palms: { min: [3, 3], walkable: true, ground: 'grass_dry', scatter: { assets: { tree: 3, bush: 1, flowers: 1 }, params: { tree: { species: 'palm', height: 5 }, bush: { style: 'tropical' } }, spacing: 3.2, jitter: 0.15 } },
      'date-garden': { asset: 'crop-field', params: { crop: 'vines' }, stretch: true },
    },
    decor: { 'fire-circle': 2, sack: 1, crate: 1, 'fern': 1, barrel: 1, 'lamp-post': 1 },
  },
  presets: { lost: { description: 'Deserted oasis', params: { condition: 'abandoned', size: 'small' } } },
});
