import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import { clothParam, flat, GOLD, half, IRON, shade, STEEL, VOXEL, woodParam } from '../helpers.js';

export const anvil = defineModel({
  id: 'anvil', name: 'Anvil', category: 'furniture', tags: ['smithy', 'blacksmith', 'crafting', 'metal'],
  description: 'Blacksmith anvil on a tree stump with a hammer; horn towards +X. Stand it about 1 m in front of the forge with free space around.',
  params: { stump: { type: 'boolean', default: true, description: 'On a wood stump (working height 0.8 m)' }, metal: { type: 'texture', default: 'dark_iron', description: 'Anvil texture' }, hot: { type: 'boolean', default: false, description: 'Glowing blade being worked' } },
  presets: { working: { description: 'With a red-hot blade', params: { hot: true } }, bare: { description: 'Without the stump', params: { stump: false } } },
  footprint: (p) => ({ width: 1, depth: 0.6, height: p.stump ? 0.95 : 0.6 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Anvil'), y = p.stump ? 8 : 0;
    if (p.stump) b.part('stump').cylinder([0, 0, 0], 8, 5.4, 'oak_bark', { radiusTop: 5 }).cylinder([0, 7, 0], 1, 4.2, '#C2955D');
    b.part('anvil').box([-4, y, -3], [5, y + 2, 4], p.metal).box([-2, y + 2, -1], [3, y + 4, 2], p.metal).box([-6, y + 4, -2], [5, y + 7, 3], p.metal).box([-6, y + 6, -2], [5, y + 7, 3], STEEL).box([5, y + 5, -1], [8, y + 7, 2], p.metal).box([8, y + 6, 0], [10, y + 7, 1], p.metal).box([-9, y + 6, -1], [-6, y + 7, 2], p.metal);
    if (p.hot) b.part('blade').box([-3, y + 7, 0], [6, y + 8, 1], '#FF8A2A', { glow: true }).box([-7, y + 7, 0], [-3, y + 8, 1], STEEL);
    else b.part('hammer').box([-4, y + 7, 0], [3, y + 8, 1], '#8A5F37').box([2, y + 7, -1], [4, y + 9, 2], IRON);
    b.anchor('hammer', 'work', [0, 0, 11], 180);
    return b.done();
  },
});

export const weaponRack = defineModel({
  id: 'weapon-rack', name: 'Weapon rack', category: 'furniture', tags: ['armory', 'barracks', 'smithy', 'weapons'],
  description: 'Standing rack of swords, spears, axes and a shield for armories, barracks and weapon shops. Back against a wall.',
  params: { width: { type: 'number', default: 1.4, min: 0.8, max: 3, description: 'Width in metres' }, weapons: { type: 'enum', default: 'mixed', options: ['mixed', 'swords', 'spears', 'axes'], description: 'Kind of weapons' }, wood: woodParam('polished_walnut') },
  presets: { spears: { description: 'Guard spears', params: { weapons: 'spears' } }, swords: { description: 'Swords', params: { weapons: 'swords' } } },
  footprint: (p) => ({ width: p.width, depth: 0.45, height: 1.9 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(VOXEL, 'Weapon rack'), w = half(p.width), trim = shade(p.wood, 0.75);
    b.part('rack').box([w - 2, 0, -3], [w, 24, -1], trim, { mirror: 'x' }).box([w - 2, 0, -4], [w, 1, 4], trim, { mirror: 'x' }).box([-w, 1, -2], [w, 3, 3], flat(p.wood)).box([-w, 20, -3], [w, 22, 0], p.wood).box([-w, 10, -3], [w, 11, -1], p.wood);
    b.part('weapons');
    let i = rng.int(0, 3);
    for (let x = -w + 4; x < w - 3; x += 5, i++) {
      const k = p.weapons === 'mixed' ? (['swords', 'spears', 'axes', 'shield'] as const)[i % 4]! : p.weapons;
      if (k === 'swords') b.box([x, 3, 0], [x + 1, 17, 1], STEEL).box([x - 1, 17, 0], [x + 2, 18, 1], GOLD).box([x, 18, 0], [x + 1, 22, 1], '#6E4427').cells([[x, 22, 0]], GOLD);
      else if (k === 'spears') b.box([x, 3, 0], [x + 1, 32, 1], '#8A5F37').box([x - 1, 32, 0], [x + 2, 34, 1], STEEL).box([x, 34, 0], [x + 1, 37, 1], STEEL).box([x, 30, 0], [x + 1, 32, 1], '#A52F2F');
      else if (k === 'axes') b.box([x, 3, 0], [x + 1, 24, 1], '#8A5F37').box([x + 1, 19, 0], [x + 4, 24, 1], STEEL).box([x - 1, 20, 0], [x, 23, 1], IRON).carve([x + 1, 19, 0], [x + 2, 20, 1]);
      else b.cylinder([x, 12, 0], 1, 4, 'cloth_red', { axis: 'z' }).cylinder([x, 12, 0], 1, 4, STEEL, { axis: 'z', hollow: 1 }).box([x - 1, 11, 1], [x + 2, 14, 2], GOLD);
    }
    b.anchor('take', 'storage', [0, 0, 11], 180);
    return b.done();
  },
});

export const piano = defineModel({
  id: 'piano', name: 'Upright piano', category: 'furniture', tags: ['music', 'living-room', 'tavern', 'saloon'],
  description: 'Upright piano (or harpsichord in medieval settings) with keys on the +Z side; put a stool 0.3 m in front.',
  params: { wood: woodParam('polished_mahogany'), candles: { type: 'boolean', default: true, description: 'Candles on top' } },
  presets: { saloon: { description: 'Worn saloon piano', params: { wood: 'worn_wood', candles: false } }, white: { description: 'White palace piano', params: { wood: 'painted_white' } } },
  footprint: () => ({ width: 1.5, depth: 0.7, height: 1.6 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Upright piano'), trim = shade(p.wood, 0.7);
    b.part('body').box([-15, 0, -7], [15, 24, 0], p.wood).box([-15, 24, -7], [15, 26, 1], trim).box([-15, 0, -7], [15, 2, 1], trim).box([-12, 5, 0], [12, 12, 1], shade(p.wood, 1.15)).box([13, 0, 0], [15, 13, 7], trim, { mirror: 'x' });
    b.part('keyboard').box([-15, 13, 0], [15, 15, 7], p.wood).box([-13, 15, 3], [13, 16, 7], '#F4F0E6').box([13, 15, 0], [15, 17, 7], trim, { mirror: 'x' }).box([-12, 15, 3], [-11, 16, 5], '#1E1E22', { repeat: { count: 12, step: [2, 0, 0] } }).box([-13, 15, 6], [-12, 16, 7], '#D8D2C2', { repeat: { count: 13, step: [2, 0, 0] } });
    b.part('music').box([-5, 17, 0], [5, 18, 2], trim).box([-4, 18, 0], [4, 23, 1], '#F3ECD6').box([-3, 19, 0], [3, 20, 1], '#8B8272').box([-3, 21, 0], [2, 22, 1], '#8B8272').box([0, 18, 0], [1, 23, 1], '#C9BC98');
    b.part('pedals').box([-2, 1, 1], [-1, 2, 3], GOLD, { mirror: 'x' });
    if (p.candles) { b.part('candles').box([11, 26, -4], [13, 27, -2], GOLD, { mirror: 'x' }).box([11, 27, -4], [12, 30, -3], '#EFE6CF', { mirror: 'x' }).box([11, 30, -4], [12, 31, -3], '#FFC94D', { mirror: 'x', glow: true }); b.anchor('candles', 'light', [0, 30, -3]); }
    b.anchor('play', 'work', [0, 0, 13], 180);
    return b.done();
  },
});

export const loom = defineModel({
  id: 'loom', name: 'Loom', category: 'furniture', tags: ['weaver', 'workshop', 'cloth', 'crafting'],
  description: 'Weaving loom with threads and half-finished cloth for tailor shops, weaver homes and workshops.',
  params: { cloth: clothParam('cloth_blue', 'Cloth being woven'), wood: woodParam() },
  presets: { red: { description: 'Red cloth on dark wood', params: { cloth: 'cloth_red', wood: 'polished_walnut' } }, old: { description: 'Worn, plain canvas', params: { cloth: 'canvas', wood: 'worn_wood' } } },
  footprint: () => ({ width: 1.4, depth: 1.1, height: 1.7 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Loom'), trim = shade(p.wood, 0.78);
    b.part('frame').box([11, 0, -11], [13, 34, -9], trim, { mirror: 'x' }).box([11, 0, 7], [13, 17, 9], trim, { mirror: 'x' }).box([11, 15, -9], [13, 17, 7], p.wood, { mirror: 'x' }).box([11, 3, -9], [13, 5, 7], p.wood, { mirror: 'x' }).box([-13, 32, -11], [13, 34, -9], p.wood).box([11, 32, -9], [13, 34, 2], p.wood, { mirror: 'x' }).box([11, 17, 0], [13, 32, 2], trim, { mirror: 'x' }).box([-13, 32, 0], [13, 34, 2], p.wood);
    b.part('beams').cylinder([-11, 15, -10], 22, 2, 'cloth_white', { axis: 'x' }).cylinder([-11, 14, 8], 22, 2, p.cloth, { axis: 'x' });
    b.part('threads').box([-9, 17, -9], [-8, 18, 8], '#E8E3D9', { repeat: { count: 9, step: [2, 0, 0] } });
    b.part('cloth').box([-9, 17, 3], [9, 18, 9], p.cloth).box([-9, 17, 5], [9, 18, 6], GOLD);
    b.part('heddles').box([-10, 13, 0], [10, 14, 1], p.wood).box([-10, 24, 0], [10, 25, 1], p.wood).box([-9, 14, 0], [-8, 24, 1], '#CDBF9D', { repeat: { count: 9, step: [2, 0, 0] } }).box([-6, 25, 0], [-5, 32, 1], '#8B6E2C', { mirror: 'x' });
    b.anchor('weave', 'work', [0, 0, 15], 180);
    return b.done();
  },
});

export const rockingHorse = defineModel({
  id: 'rocking-horse', name: 'Rocking horse', category: 'furniture', tags: ['children', 'toy', 'decoration'],
  description: 'Wooden toy horse facing +Z for children rooms and toy shops.',
  params: { wood: woodParam('polished_pine'), saddle: clothParam('cloth_red', 'Saddle') },
  presets: { white: { description: 'White horse, blue saddle', params: { wood: 'painted_white', saddle: 'cloth_blue' } }, old: { description: 'Old attic toy', params: { wood: 'worn_wood', saddle: 'leather' } } },
  footprint: () => ({ width: 0.4, depth: 0.95, height: 0.85 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Rocking horse'), trim = shade(p.wood, 0.7);
    b.part('rockers').box([2, 0, -5], [3, 1, 5], trim, { mirror: 'x' }).box([2, 1, 5], [3, 2, 8], trim, { mirror: 'x' }).box([2, 1, -8], [3, 2, -5], trim, { mirror: 'x' }).box([-2, 0, 3], [2, 1, 4], trim).box([-2, 0, -4], [2, 1, -3], trim);
    b.part('body').box([1, 1, 3], [3, 7, 5], p.wood, { mirror: 'x' }).box([1, 1, -5], [3, 7, -3], p.wood, { mirror: 'x' }).box([-2, 6, -6], [2, 10, 6], p.wood);
    b.part('head').box([-1, 9, 4], [1, 15, 7], p.wood).box([-1, 12, 6], [1, 15, 10], p.wood).box([-1, 9, 3], [1, 16, 4], '#4A2F1A').cells([[0, 15, 5], [-1, 15, 5]], p.wood).cells([[1, 14, 7], [-2, 14, 7]], '#1E1E22').box([-3, 12, 5], [3, 13, 6], trim);
    b.part('tail').box([-1, 5, -8], [1, 10, -6], '#4A2F1A');
    b.part('saddle').box([-2, 10, -2], [2, 11, 3], p.saddle).box([2, 7, -1], [3, 11, 2], p.saddle, { mirror: 'x' }).box([-2, 11, -2], [2, 12, -1], p.saddle);
    b.anchor('ride', 'seat', [0, 11, 0], 0);
    return b.done();
  },
});
