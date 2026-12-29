import { siteComposer } from '../site-composer.js';
import * as L from './layouts/work.js';

const UNIT = 1.15;
export const farmSite = siteComposer({
  id: 'farm', name: 'Farm', tags: ['farm', 'village', 'crops', 'animals', 'countryside'],
  description: 'Farmstead with a house, barn or silos, fields, animal pens and a yard with well and cart. Variants for crops, livestock and vineyard.',
  recipe: {
    id: 'farm', yard: 'dirt_path', fence: { style: 'wood', chance: 0.7 },
    sizes: { small: { half: 11, unit: UNIT, decor: [2, 4], skeletons: L.farmSmall }, medium: { half: 17, unit: UNIT, decor: [4, 6], skeletons: L.farmMedium } },
    picks: { main: { house: 3, cottage: 2 }, support: { barn: 4, silos: 2, 'chicken-yard': 2, 'cart-shed': 1, 'hay-yard': 1 }, field: { 'wheat-field': 4, 'corn-field': 3, 'vegetable-garden': 2, 'pumpkin-patch': 1, orchard: 1.2 }, pen: { 'cow-pen': 2, 'sheep-pen': 2, 'pig-pen': 1 } },
    decor: { well: 3, cart: 2, haystack: 2, barrel: 1, woodpile: 1, scarecrow: 0.6, bench: 1, beehive: 1, 'farm-animal': 1 },
  },
  variants: {
    mixed: { description: 'crops and animals' },
    crops: { description: 'mostly fields', picks: { support: { barn: 2, silos: 4 }, pen: { 'corn-field': 1, 'wheat-field': 1 } } },
    livestock: { description: 'pens and stable', picks: { support: { barn: 2, 'small-stable': 3, 'chicken-yard': 2 }, field: { 'cow-pen': 2, 'sheep-pen': 3, 'horse-paddock': 2, 'wheat-field': 1 } } },
    vineyard: { description: 'vines and orchard', picks: { field: { vineyard: 5, orchard: 1 }, support: { barn: 1, warehouse: 1, storage: 1 } } },
  },
  presets: { ranch: { description: 'Livestock ranch', params: { variant: 'livestock' } }, vineyard: { description: 'Vineyard estate', params: { variant: 'vineyard' } }, burnt: { description: 'Burnt by raiders', params: { condition: 'burnt' } }, estate: { description: 'Large farm', params: { size: 'large' } } },
});

export const plantationSite = siteComposer({
  id: 'plantation', name: 'Plantation', tags: ['farm', 'crops', 'fields', 'countryside'],
  description: 'Large regular crop fields around a main house with barns and silos. More fields and fewer animals than a farm.',
  recipe: {
    id: 'plantation', fence: { style: 'wood', chance: 0.4 },
    sizes: { small: { half: 11, unit: UNIT, skeletons: L.plantationSmall }, medium: { half: 17, unit: UNIT, decor: [3, 5], skeletons: L.plantationMedium } },
    picks: { main: { house: 1, manor: 1 }, support: { barn: 4, silos: 3, 'cart-shed': 1 }, field: { 'wheat-field': 4, 'corn-field': 4, 'sunflower-field': 1.5, vineyard: 1, orchard: 1 } },
    decor: { well: 2, cart: 3, haystack: 3, scarecrow: 2, 'hay-yard': 1 },
  },
});

export const mineSite = siteComposer({
  id: 'mine', name: 'Mine', tags: ['mine', 'ore', 'mountain', 'industry', 'dwarf'],
  description: 'Timbered mine mouth with rails, ore heaps, minecarts, work sheds and a crane, for hills and mountains.',
  recipe: {
    id: 'mine', yard: 'gravel', path: 'gravel', fence: { style: 'log', chance: 0.4 },
    sizes: { small: { half: 9, unit: 1.2, skeletons: L.mineSmall }, medium: { half: 14, unit: 1.15, decor: [3, 5], skeletons: L.mineMedium } },
    picks: { main: { 'mine-entrance': 1 }, support: { 'smithy-corner': 3, 'work-shed': 2, storage: 2, 'treadwheel-crane': 2, 'cart-track': 1 }, field: { 'ore-heaps': 4, 'cart-track': 3, 'stone-yard': 2, 'log-yard': 1 } },
    decor: { minecart: 3, 'lamp-post': 3, 'ore-pile': 3, crate: 1, barrel: 1, signpost: 1 },
  },
  presets: { crystal: { description: 'In the snow', params: { biome: 'snow' } } },
});

export const sawmillSite = siteComposer({
  id: 'sawmill', name: 'Sawmill', tags: ['wood', 'forest', 'industry', 'lumber'],
  description: 'Lumber camp: saw bench under an open hall, trunk piles, plank stacks and the workers cabin, in a clearing with stumps.',
  recipe: {
    id: 'sawmill', yard: '#C9A873', fence: { style: 'log', chance: 0.25 },
    sizes: { small: { half: 10, unit: 1.1, skeletons: L.sawmillSmall }, medium: { half: 13, unit: 1.15, decor: [3, 5], skeletons: L.sawmillMedium } },
    picks: { main: { 'saw-shed': 1 }, support: { cottage: 3, 'plank-stacks': 3, 'log-yard': 2, 'work-shed': 1 }, field: { 'log-yard': 4, 'plank-stacks': 3, thicket: 0.6 } },
    decor: { stump: 3, woodpile: 2, cart: 2, 'log-pile': 2, 'lamp-post': 1, 'saw-table': 1 },
  },
});

export const quarrySite = siteComposer({
  id: 'quarry', name: 'Quarry', tags: ['stone', 'mine', 'industry', 'mountain'],
  description: 'Stone quarry with a treadwheel crane, cut blocks, rubble heaps, sheds and carts. Shares the mine layouts.',
  recipe: {
    id: 'quarry', yard: 'gravel', path: 'gravel', fence: { chance: 0.15 },
    sizes: { small: { half: 9, unit: 1.15, skeletons: L.mineSmall }, medium: { half: 14, unit: 1.1, decor: [3, 5], skeletons: L.mineMedium } },
    picks: { main: { 'quarry-face': 1 }, support: { 'treadwheel-crane': 4, 'work-shed': 2, 'smithy-corner': 1, 'stone-yard': 1 }, field: { 'stone-yard': 5, 'rubble-field': 2, 'ore-heaps': 0.5 } },
    pieces: {
      'quarry-face': { min: [7, 6], ground: 'gravel', items: [{ asset: 'rock', params: { size: 6.4, style: 'boulder' }, at: [-0.9, -0.9] }, { asset: 'rock', params: { size: 5, style: 'boulder' }, at: [0.95, -0.9] }, { asset: 'quarry-block', params: { count: 5 }, at: [0.9, 0.7] }, { asset: 'quarry-block', params: { count: 3 }, at: [-0.9, 0.8] }] },
      'rubble-field': { min: [3, 3], walkable: true, ground: 'gravel', scatter: { assets: { rock: 2, 'ore-pile': 1 }, params: { rock: { size: 1.2 }, 'ore-pile': { ore: 'stone', size: 1.6 } }, spacing: 2.4, jitter: 0.2, chance: 0.8 } },
    },
    decor: { cart: 2, 'quarry-block': 3, 'ore-pile': 2, 'lamp-post': 1, crate: 1 },
  },
});

export const fishingHamletSite = siteComposer({
  id: 'fishing-hamlet', name: 'Fishing hamlet', tags: ['fishing', 'water', 'village', 'boat', 'lake'],
  description: 'Fisher huts beside their own pond with a jetty, boats, nets and fish racks. Works on dry land because the pond is part of it.',
  recipe: {
    id: 'fishing-hamlet', fence: { style: 'wattle', chance: 0.25 },
    sizes: { small: { half: 11, unit: 1.1, skeletons: L.fisherySmall }, medium: { half: 13, unit: 1.2, decor: [3, 5], skeletons: L.fisheryMedium } },
    picks: { main: { cottage: 1 }, support: { cottage: 2, 'fish-racks': 3, 'beached-boats': 3, storage: 1 }, field: { 'fish-racks': 2, 'beached-boats': 2, 'vegetable-garden': 1.5, 'chicken-yard': 1 }, water: { 'fishing-pond': 1 } },
    decor: { 'drying-rack': 3, barrel: 2, crate: 1, campfire: 2, boat: 1, bench: 1 },
  },
});
