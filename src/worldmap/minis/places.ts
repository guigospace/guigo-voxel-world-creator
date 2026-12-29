import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import { colorParam, MINI, outline } from './kit.js';

export const mapFarm = defineModel({
  id: 'map-farm', name: 'Map farm', category: 'worldmap',
  description: 'Miniature farm for a world map: striped fields, a red barn, a silo and a fence.',
  tags: ['miniature', 'map', 'farm', 'fields', 'food', 'resource'],
  params: { color: { ...colorParam, default: 'map_roof_red', description: 'Colour of the barn' } },
  footprint: () => ({ width: 4.2, depth: 4.2, height: 1.8 }),
  build(p) {
    const b = new BlueprintBuilder(MINI, 'Map farm');
    b.part('fields').box([-10, 0, 1], [-1, 1, 10], 'map_soil').box([-10, 0, 1], [-1, 2, 2], 'map_field_gold', { repeat: { count: 5, step: [0, 0, 2] } })
      .box([1, 0, 1], [10, 1, 10], 'map_soil').box([1, 0, 1], [2, 2, 10], 'map_field_green', { repeat: { count: 5, step: [2, 0, 0] } }).box([-10, 0, -10], [-2, 1, -1], 'map_field_green');
    b.part('barn').box([1, 0, -8], [7, 4, -1], p.color).roof('gable', [1, -8], [7, -1], 4, 3, 'map_house', { ridge: 'z', gableTex: p.color }).box([3, 0, -2], [5, 3, -1], 'map_house');
    b.part('silo').cylinder([9, 0, -6], 6, 1.4, 'map_wall_stone').cylinder([9, 6, -6], 2, 1.4, 'map_roof_blue', { radiusTop: 0.5 });
    b.part('trees').box([-9, 1, -9], [-6, 4, -6], 'map_oak').box([-5, 1, -6], [-3, 3, -4], 'map_oak_light');
    return b.done();
  },
});
export const mapWindmill = defineModel({
  id: 'map-windmill', name: 'Map windmill', category: 'worldmap',
  description: 'Miniature windmill for a world map, with sails at the front.',
  tags: ['miniature', 'map', 'windmill', 'mill', 'farm'],
  params: { color: colorParam },
  footprint: () => ({ width: 2.8, depth: 2.6, height: 3.2 }),
  build(p, { seed }) {
    const b = new BlueprintBuilder(MINI, 'Map windmill');
    b.part('mound').extrude('y', outline(0, 0, 5.4, seed, 0.1, 10), 0, 1, 'map_oak_light');
    b.part('tower').cylinder([0, 1, 0], 8, 3, 'map_house', { radiusTop: 2 }).cylinder([0, 9, 0], 3, 2.7, p.color, { radiusTop: 0 }).box([0, 1, 3], [1, 3, 4], 'map_window');
    b.part('sails').box([0, 8, 2], [1, 9, 4], 'map_timber').box([0, 3, 4], [1, 14, 5], 'map_timber').box([-5, 8, 4], [6, 9, 5], 'map_timber')
      .box([1, 10, 4], [2, 14, 5], 'map_house').box([-1, 3, 4], [0, 7, 5], 'map_house').box([-5, 9, 4], [-1, 10, 5], 'map_house').box([2, 7, 4], [6, 8, 5], 'map_house');
    return b.done();
  },
});
export const mapRuins = defineModel({
  id: 'map-ruins', name: 'Map ruins', category: 'worldmap',
  description: 'Miniature ruins for a world map: broken columns, an arch and mossy walls.',
  tags: ['miniature', 'map', 'ruins', 'ancient', 'dungeon'],
  params: { stone: { type: 'texture', default: 'map_wall_stone', description: 'Stone texture' } },
  presets: { stone: { description: 'Grey stone', params: {} }, desert: { description: 'Sandstone', params: { stone: 'map_wall_sand' } } },
  footprint: () => ({ width: 3.6, depth: 3.6, height: 1.9 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(MINI, 'Map ruins'), S = p.stone;
    b.part('floor').extrude('y', outline(0, 0, 8, rng.childSeed(), 0.08, 12), 0, 1, 'map_paving').box([-5, 1, -5], [5, 2, 4], S);
    b.part('columns');
    for (const x of [-5, -2, 2, 4]) for (const z of [-5, 3]) if (rng.chance(0.85)) b.box([x, 2, z], [x + 1, rng.int(4, 8), z + 1], S);
    b.part('arch').box([-3, 2, -2], [-1, 7, 0], S).box([1, 2, -2], [3, 7, 0], S).box([-3, 7, -2], [2, 9, 0], S);
    b.part('rubble').box([5, 1, 5], [7, 2, 6], S).box([-7, 1, 3], [-6, 3, 5], S).box([1, 2, 2], [3, 3, 3], S);
    b.part('moss').box([-5, 1, -5], [-2, 4, -3], 'map_forest', { mode: 'paint' }).box([1, 6, -2], [3, 9, 0], 'map_oak', { mode: 'paint' }).box([-6, 1, -3], [-5, 3, -1], 'map_oak');
    return b.done();
  },
});
export const mapTemple = defineModel({
  id: 'map-temple', name: 'Map temple', category: 'worldmap',
  description: 'Miniature temple for a world map: classic with columns, or a stepped pyramid for jungles and deserts.',
  tags: ['miniature', 'map', 'temple', 'pyramid', 'sacred'],
  params: { shape: { type: 'enum', default: 'columns', options: ['columns', 'pyramid'], description: 'columns = marble temple, pyramid = stepped pyramid' }, color: { ...colorParam, default: 'map_gold' } },
  presets: { classic: { description: 'White columns and gold', params: {} }, pyramid: { description: 'Stepped pyramid', params: { shape: 'pyramid' } } },
  footprint: () => ({ width: 3.8, depth: 3.8, height: 2.6 }),
  build(p) {
    const b = new BlueprintBuilder(MINI, 'Map temple');
    if (p.shape === 'pyramid') {
      b.part('steps'); for (let l = 0; l < 5; l++) b.box([-9 + l * 2 - (l ? 0 : 0), l * 2, -9 + l * 2], [9 - l * 2, l * 2 + 2, 9 - l * 2], l % 2 ? 'map_wall_stone' : 'map_wall_sand');
      b.part('stairs'); for (let l = 0; l < 10; l++) b.box([-1, 0, 8 - l], [1, l + 1, 9 - l], 'map_house');
      b.part('altar').box([-2, 10, -2], [2, 12, 2], 'map_wall_stone').carve([-1, 10, 0], [1, 12, 2]).box([-1, 12, -1], [1, 13, 1], p.color);
    } else {
      b.part('steps').box([-8, 0, -8], [8, 1, 8], 'map_wall_stone').box([-7, 1, -7], [7, 2, 7], 'map_house');
      b.part('columns').box([5, 2, 5], [6, 7, 6], 'map_house', { mirror: 'x' }).box([2, 2, 5], [3, 7, 6], 'map_house', { mirror: 'x' }).box([5, 2, -6], [6, 7, -5], 'map_house', { mirror: 'x', repeat: { count: 4, step: [0, 0, 3] } });
      b.part('hall').box([-4, 2, -5], [4, 7, 3], 'map_wall_stone').box([-1, 2, 2], [1, 5, 3], 'map_window');
      b.part('roof').box([-7, 7, -7], [7, 8, 7], 'map_house').roof('gable', [-7, -7], [7, 7], 8, 4, p.color, { ridge: 'z', gableTex: 'map_house' });
    }
    return b.done();
  },
});
export const mapBridge = defineModel({
  id: 'map-bridge', name: 'Map bridge', category: 'worldmap',
  description: 'Miniature arched bridge for a world map; it crosses along Z. Put its base on the water surface.',
  tags: ['miniature', 'map', 'bridge', 'river', 'road'],
  params: { length: { type: 'number', default: 3, min: 1.6, max: 8, description: 'Length along Z in metres' }, material: { type: 'enum', default: 'stone', options: ['stone', 'wood'], description: 'stone or wood' } },
  footprint: (p) => ({ width: 1.2, depth: p.length, height: 1.4 }),
  build(p) {
    const b = new BlueprintBuilder(MINI, 'Map bridge'), L = Math.max(4, Math.round(p.length / 2 / MINI)), tex = p.material === 'wood' ? 'map_timber' : 'map_wall_stone';
    // the deck rises towards the middle; ends meet a bank one map step (0.5 m) above the water
    const deck = (z: number): number => 2 + Math.round(1.6 * Math.cos((z / L) * (Math.PI / 2)));
    b.part('deck'); for (let z = 0; z < L; z++) b.box([-2, deck(z) - (z > L - 3 ? 2 : 1), z], [2, deck(z) + 1, z + 1], 'map_paving', { mirror: 'z' });
    b.part('rails'); for (let z = 0; z < L; z++) b.box([2, deck(z) - 1, z], [3, deck(z) + 2, z + 1], tex, { mirror: 'xz' });
    b.part('piers').box([-2, 0, L - 2], [2, 2, L], tex, { mirror: 'z' });
    return b.done();
  },
});
export const mapMarker = defineModel({
  id: 'map-marker', name: 'Map marker', category: 'worldmap',
  description: 'Pin or flag to mark a place, a quest or the player on a world map.',
  tags: ['miniature', 'map', 'marker', 'pin', 'flag', 'quest'],
  params: { color: colorParam, style: { type: 'enum', default: 'flag', options: ['flag', 'pin'], description: 'flag on a pole, or a round-headed pin' } },
  presets: { flag: { description: 'Flag', params: {} }, pin: { description: 'Pin', params: { style: 'pin' } } },
  footprint: () => ({ width: 1.8, depth: 1.2, height: 3 }),
  build(p) {
    const b = new BlueprintBuilder(MINI, 'Map marker');
    if (p.style === 'pin') b.part('needle').box([0, 0, 0], [1, 8, 1], 'map_iron').part('head').ellipsoid([0, 10, 0], [2.6, 2.6, 2.6], p.color);
    else { b.part('base').cylinder([0, 0, 0], 1, 2, 'map_timber'); b.part('flag').box([0, 1, 0], [1, 14, 1], 'map_timber').box([1, 9, 0], [5, 13, 1], p.color).carve([4, 10, 0], [5, 12, 1]).cells([[0, 14, 0]], 'map_gold'); }
    return b.done();
  },
});
