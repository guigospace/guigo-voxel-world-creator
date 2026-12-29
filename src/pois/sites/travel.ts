import { siteComposer } from '../site-composer.js';
import { recipeLayouts } from './layouts/own.js';
import * as L from './layouts/travel.js';
import { towerMedium, towerSmall } from './layouts/holy.js';

export const innStopSite = siteComposer({
  id: 'inn-stop', name: 'Roadside inn', tags: ['inn', 'tavern', 'road', 'travel', 'rest'],
  description: 'Tavern beside a road with stable, horses, garden, benches and lights. Put the +Z side on the road.',
  recipe: {
    id: 'inn-stop', yard: 'dirt_path', fence: { style: 'picket', chance: 0.5 }, turn: false,
    sizes: { small: { half: 10, unit: 1.6, decor: [3, 5], skeletons: L.innSmall }, medium: { half: 13, unit: 1.6, decor: [5, 8], skeletons: L.innMedium } },
    picks: { main: { tavern: 1 }, support: { 'small-stable': 4, 'cart-shed': 2, 'horse-rail': 2, storage: 1 }, field: { 'vegetable-garden': 2, 'horse-paddock': 2, caravans: 1.5, orchard: 1, 'flower-beds': 1 } },
    decor: { 'lamp-post': 3, bench: 2, signpost: 2, barrel: 2, well: 2, cart: 1 },
  },
});

export const tradingPostSite = siteComposer({
  id: 'trading-post', name: 'Trading post', tags: ['market', 'trade', 'merchant', 'road', 'caravan'],
  description: 'Open market on a crossroads: a shop or warehouse, rows of stalls, caravans, horses and piles of goods.',
  recipe: {
    id: 'trading-post', yard: 'cobbled_street', path: 'cobbled_street', fence: { chance: 0.35 },
    sizes: { small: { half: 11, unit: 1.2, decor: [3, 4], skeletons: L.postSmall }, medium: { half: 15, unit: 1.1, decor: [4, 7], skeletons: L.postMedium } },
    picks: { main: { shop: 3, warehouse: 2, house: 1 }, support: { 'stall-row': 5, caravans: 3, 'horse-rail': 2, storage: 2, 'single-stall': 1 }, field: { 'stall-row': 2, caravans: 2, storage: 2, 'horse-paddock': 1 } },
    decor: { 'market-stall': 4, 'lamp-post': 2, signpost: 1, barrel: 2, crate: 2, sack: 1, cart: 1, well: 1 },
  },
});

export const hunterCampSite = siteComposer({
  id: 'hunter-camp', name: 'Hunter camp', tags: ['camp', 'hunting', 'forest', 'tent', 'wilderness'],
  description: 'Clearing with tents around a cooking fire, hides on frames, meat racks, traps and firewood. No walls or fields.',
  recipe: {
    id: 'hunter-camp', fence: false, wild: 1.8,
    sizes: { small: { half: 9, skeletons: L.huntersSmall }, medium: { half: 12, decor: [3, 5], skeletons: L.huntersMedium } },
    picks: { main: { 'big-fire': 1 }, support: { 'hunter-tent': 5, 'tent-pair': 2, 'hide-racks': 3, 'meat-racks': 2, 'log-yard': 0.7 }, field: { 'trap-field': 3, 'hunter-tent': 1, 'hide-racks': 1, thicket: 2 } },
    pieces: {
      'hunter-tent': { asset: 'tent', params: { style: 'tipi', width: 3.6, depth: 3.6, cloth: 'leather', trim: 'bone' }, min: [3.6, 3.6] },
      'trap-field': { min: [4, 4], walkable: true, items: [{ asset: 'trap', at: [-0.5, -0.4] }, { asset: 'trap', params: { style: 'snare' }, at: [0.5, 0.3] }, { asset: 'bush', at: [0.7, -0.7] }, { asset: 'fern', at: [-0.7, 0.7] }] },
    },
    decor: { woodpile: 2, 'hide-frame': 2, stump: 2, target: 1, crate: 1, 'fallen-log': 1 },
  },
});

export const banditCampSite = siteComposer({
  id: 'bandit-camp', name: 'Bandit camp', tags: ['camp', 'bandit', 'enemy', 'loot', 'dungeon'],
  description: 'Hostile hideout behind a stake wall: chief tent, fire, cages with prisoners, loot, lookout and barricades. Good enemy location.',
  recipe: {
    id: 'bandit-camp', yard: 'dirt', fence: { asset: 'palisade', chance: 0.75 }, wild: 1.4, banner: { color: 'cloth_black', emblem: 'skull', emblemColor: 'bone' },
    sizes: { small: { half: 9, unit: 1.1, skeletons: L.huntersSmall }, medium: { half: 12, unit: 1.1, decor: [4, 6], skeletons: L.huntersMedium } },
    picks: { main: { 'big-fire': 1 }, support: { 'dark-tent': 4, 'chief-tent': 2, prisoners: 2, loot: 2, watchtower: 2 }, field: { 'dark-tent': 1, loot: 1, prisoners: 1, 'training-ground': 2, storage: 1 } },
    pieces: {
      'dark-tent': { asset: 'tent', params: { cloth: { id: 'canvas', tint: '#8A7358' }, trim: 'cloth_black' }, min: [3.2, 3.6] },
      'chief-tent': { asset: 'tent', params: { style: 'pavilion', width: 4.2, depth: 4.2, cloth: 'cloth_red', trim: 'cloth_black' }, min: [4.7, 4.7] },
    },
    decor: { barricade: 3, banner: 1, 'totem': 1, barrel: 2, crate: 1, gallows: 0.6, 'skeleton-remains': 1, signpost: 0.5 },
  },
  presets: { hideout: { description: 'Unfenced small hideout', params: { size: 'small', fenced: 'no' } } },
});

export const watchtowerPostSite = siteComposer({
  id: 'watchtower-post', name: 'Watchtower post', tags: ['military', 'tower', 'guard', 'border', 'road'],
  description: 'Lookout tower with a guard tent, fire, targets and supplies behind stakes. For borders, bridges and passes.',
  recipe: {
    id: 'watchtower-post', yard: 'dirt', fence: { asset: 'palisade', chance: 0.7 },
    sizes: { small: { half: 7, unit: 1.2, decor: [1, 3], skeletons: towerSmall }, medium: { half: 10, unit: 1.15, decor: [3, 4], skeletons: towerMedium } },
    picks: { main: { watchtower: 1 }, support: { 'guard-tent': 4, storage: 2, 'fire-circle': 1.5, 'work-shed': 1 }, field: { 'training-ground': 3, 'fire-circle': 1, 'guard-tent': 1, thicket: 0.5 } },
    pieces: { 'guard-tent': { asset: 'tent', params: { style: 'bell', width: 3.6, depth: 3.6, cloth: 'cloth_white', trim: 'cloth_blue' }, min: [3.8, 3.8] } },
    decor: { campfire: 2, 'lamp-post': 2, 'weapon-rack': 2, barrel: 1, crate: 1, target: 1 },
  },
});

export const workersCampSite = siteComposer({
  id: 'workers-camp', name: 'Workers settlement', tags: ['village', 'workers', 'houses', 'hamlet'],
  description: 'Rows of cottages along a street or square with gardens and animals. Smaller and more regular than a village.',
  recipe: {
    id: 'workers-camp', yard: 'dirt_path', fence: { chance: 0.3 },
    sizes: { small: { half: 15, unit: 1.2, decor: [4, 6], skeletons: L.workersSmall }, medium: { half: 22, unit: 1.15, decor: [6, 9], skeletons: L.workersMedium } },
    picks: { main: { house: 1 }, support: { 'worker-cottage': 7, 'chicken-yard': 1, silos: 1, 'work-shed': 0.6 }, field: { 'vegetable-garden': 4, 'wheat-field': 2, 'corn-field': 1, 'sheep-pen': 1.5, orchard: 1 } },
    pieces: { 'worker-cottage': { asset: 'cottage', params: { width: 6, depth: 5 } } },
    decor: { well: 3, 'lamp-post': 3, bench: 2, woodpile: 2, cart: 1, 'drying-rack': 1, barrel: 1 },
  },
});

export const wizardTowerSite = siteComposer({
  id: 'wizard-tower', name: 'Wizard tower', tags: ['magic', 'wizard', 'tower', 'fantasy', 'quest'],
  description: 'Crooked mage tower with floating crystals in a garden of runestones, glowing mushrooms, a portal and a hedge or iron fence.',
  recipe: {
    id: 'wizard-tower', yard: 'flagstone', path: 'flagstone', fence: { style: 'iron', height: 1.4, chance: 0.6 }, banner: false,
    sizes: { small: { half: 8, unit: 1.2, decor: [2, 3], skeletons: towerSmall.map((s) => ({ ...s })) }, medium: { half: 11, unit: 1.15, decor: [3, 4], skeletons: recipeLayouts.tower } },
    picks: { main: { 'mage-tower': 1 }, support: { 'portal-court': 3, 'crystal-garden': 3, 'statue-garden': 1, 'alchemy-corner': 2 }, field: { 'mushroom-garden': 3, 'crystal-garden': 2, 'vegetable-garden': 1, 'flower-beds': 2 } },
    pieces: {
      'portal-court': { min: [4.6, 3], ground: 'flagstone', items: [{ asset: 'magic-portal', at: [0, -0.3] }, { asset: 'lamp-post', params: { style: 'brazier' }, at: [-1, 0.9] }, { asset: 'lamp-post', params: { style: 'brazier' }, at: [1, 0.9] }] },
      'crystal-garden': { min: [3.6, 3.6], walkable: true, items: [{ asset: 'crystal-cluster', params: { color: 'purple', height: 2 }, at: [-0.6, -0.5] }, { asset: 'crystal-cluster', params: { color: 'blue', height: 1.4 }, at: [0.6, -0.2] }, { asset: 'standing-stone', params: { runes: 'glowing', height: 2 }, at: [0, 0.8] }, { asset: 'flowers', params: { kind: 'lavender' }, at: [-0.8, 0.7] }] },
      'mushroom-garden': { min: [3, 3], walkable: true, ground: 'moss', scatter: { assets: { mushroom: 3, fern: 1, flowers: 1 }, params: { mushroom: { style: 'glowing', height: 0.7 }, flowers: { kind: 'bluebell' } }, spacing: 1.4, jitter: 0.25, chance: 0.85 } },
      'alchemy-corner': { min: [4, 3.4], items: [{ asset: 'open-shed', params: { width: 4.4, depth: 3.8, roof: 'blue_roof_tiles' } }, { asset: 'alchemy-table', at: [-0.3, -0.5] }, { asset: 'cauldron', at: [0.55, 0.1] }] },
    },
    decor: { 'standing-stone': 3, 'lamp-post': 2, statue: 1, 'crystal-cluster': 2, bench: 1 },
  },
  presets: { ruined: { description: 'Fallen tower of a lost mage', params: { condition: 'abandoned', biome: 'swamp' } } },
});
