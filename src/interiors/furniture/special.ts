import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import { candleStick, clothParam, flat, GOLD, half, IRON, shade, VOXEL, vox, woodParam } from '../helpers.js';

export const altar = defineModel({
  id: 'altar', name: 'Altar', category: 'furniture', tags: ['church', 'chapel', 'temple', 'ritual', 'magic'],
  description: 'Altar with cloth, candles and a symbol: holy for chapels, nature for druids, dark for cultists. Worshippers stand on the +Z side.',
  params: { width: { type: 'number', default: 1.6, min: 1, max: 3, description: 'Width in metres' }, style: { type: 'enum', default: 'holy', options: ['holy', 'nature', 'dark'], description: 'Kind of worship' }, stone: { type: 'texture', default: 'limestone', description: 'Stone texture' }, cloth: clothParam('cloth_white', 'Altar cloth') },
  presets: { dark: { description: 'Sacrificial altar', params: { style: 'dark', stone: 'dark_stone', cloth: 'cloth_black' } }, druid: { description: 'Mossy nature altar', params: { style: 'nature', stone: 'mossy_cobblestone', cloth: 'cloth_green' } } },
  footprint: (p) => ({ width: p.width, depth: 0.9, height: p.style === 'holy' ? 2 : 1.55 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Altar'), w = half(p.width);
    b.part('stone').box([-w, 0, -9], [w, 2, 9], shade(p.stone, 0.85)).box([-w + 2, 2, -7], [w - 2, 17, 6], p.stone).box([-w, 17, -9], [w, 19, 8], p.stone).box([-w, 19, -9], [w, 20, 8], flat(p.stone));
    b.part('cloth').box([-6, 19, -9], [6, 20, 8], p.cloth).box([-6, 9, 8], [6, 20, 9], p.cloth).box([-6, 9, 8], [6, 10, 9], GOLD).box([-1, 12, 8], [1, 17, 9], p.style === 'dark' ? '#A52F2F' : GOLD).box([-2, 14, 8], [2, 15, 9], p.style === 'dark' ? '#A52F2F' : GOLD);
    b.part('candles');
    for (const x of [-w + 2, -w + 5, w - 3, w - 6]) candleStick(b, x, 20, x % 2 ? -4 : -2, Math.abs(x) > w - 4 ? 5 : 3);
    b.part('symbol');
    if (p.style === 'holy') b.box([-3, 20, -7], [3, 21, -4], GOLD).box([-1, 21, -6], [1, 39, -5], GOLD).box([-5, 31, -6], [5, 33, -5], GOLD).box([-4, 20, 1], [4, 21, 6], '#F3ECD6').box([0, 20, 1], [1, 21, 6], '#A8322F');
    else if (p.style === 'nature') b.ellipsoid([0, 22, -2], [4, 3, 3], 'moss').box([-1, 22, -3], [1, 29, -1], 'crystal_green').box([1, 22, -2], [3, 26, 0], 'crystal_green').cells([[-4, 21, 3], [3, 21, 4], [5, 20, 2]], '#E88BB0');
    else b.box([-2, 20, -4], [2, 24, 0], 'bone').cells([[-2, 22, -1], [1, 22, -1]], '#D8302A', { glow: true }).box([-4, 20, 2], [5, 21, 3], '#A9B0BA').box([-6, 20, 2], [-4, 21, 3], '#26262B').box([2, 19, 3], [4, 20, 8], '#7E1A1A').box([3, 11, 8], [4, 20, 9], '#7E1A1A');
    b.anchor('pray', 'interact', [0, 0, 17], 180).anchor('candles', 'light', [0, 26, 0]);
    return b.done();
  },
});

export const cellBars = defineModel({
  id: 'cell-bars', name: 'Cell bars', category: 'furniture', tags: ['prison', 'dungeon', 'cage', 'door'],
  description: 'Iron bar partition with an optional door, to close a jail cell or cage. Width along x; join pieces for longer fronts.',
  params: { width: { type: 'number', default: 2, min: 0.5, max: 8, description: 'Length in metres (x)' }, height: { type: 'number', default: 2.4, min: 1.5, max: 5, description: 'Height in metres' }, door: { type: 'enum', default: 'closed', options: ['none', 'closed', 'open'], description: 'Barred door in the middle (needs width of 1.2 m or more)' }, metal: { type: 'texture', default: 'dark_iron', description: 'Bar texture' } },
  presets: { panel: { description: 'Without a door', params: { door: 'none' } }, open: { description: 'Escaped prisoner', params: { door: 'open' } } },
  footprint: (p) => ({ width: p.width, depth: p.door === 'open' && p.width >= 1.2 ? 1.9 : 0.2, height: p.height }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Cell bars'), w = half(p.width), h = vox(p.height), door = p.door !== 'none' && p.width >= 1.2;
    b.part('bars').box([-w, 0, -1], [w, 1, 1], p.metal).box([-w, h - 2, -1], [w, h, 1], p.metal).box([-w, 14, 0], [w, 15, 1], p.metal);
    for (let x = 1; x < w; x += 3) b.box([x, 1, 0], [x + 1, h - 2, 1], p.metal, { mirror: 'x' });
    if (door) {
      const dh = Math.min(h - 3, 41);
      b.part('door').carve([-9, 1, -1], [9, dh, 1]).box([9, 0, -1], [10, dh + 1, 1], IRON, { mirror: 'x' }).box([-9, dh, -1], [9, dh + 1, 1], IRON);
      if (p.door === 'closed') { b.box([-9, 1, 0], [-8, dh, 1], p.metal, { repeat: { count: 7, step: [3, 0, 0] } }).box([-9, 1, 0], [9, 3, 1], p.metal).box([-9, 14, 0], [9, 15, 1], p.metal).box([-9, 26, 0], [9, 27, 1], p.metal).box([5, 18, 0], [8, 23, 2], IRON).cells([[6, 20, 1]], GOLD); }
      else b.box([-9, 1, 1], [-8, dh, 2], p.metal, { repeat: { count: 6, step: [0, 0, 3] } }).box([-9, 1, 1], [-8, 3, 18], p.metal).box([-9, 14, 1], [-8, 15, 18], p.metal).box([-9, 26, 1], [-8, 27, 18], p.metal).box([-9, 18, 14], [-7, 23, 17], IRON);
      b.anchor('door', 'door', [0, 0, 0], 0);
    }
    return b.done();
  },
});

export const stallDivider = defineModel({
  id: 'stall-divider', name: 'Stall divider', category: 'furniture', tags: ['stable', 'horse', 'barn', 'animal'],
  description: 'Wooden partition along z between stable stalls, 1.4 m high at the back and lower at the front.',
  params: { length: { type: 'number', default: 2.2, min: 1, max: 4, description: 'Length in metres (z)' }, wood: woodParam() },
  presets: { short: { description: 'For goats and pigs', params: { length: 1.4 } }, dark: { description: 'Dark wood', params: { wood: 'polished_walnut' } } },
  footprint: (p) => ({ width: 0.2, depth: p.length, height: 1.6 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Stall divider'), d = half(p.length), trim = shade(p.wood, 0.7);
    b.part('posts').box([-2, 0, d - 4], [2, 24, d], trim).box([-2, 24, d - 4], [2, 26, d], shade(p.wood, 1.1)).box([-2, 0, -d], [2, 32, -d + 3], trim);
    b.part('boards').extrude('x', [[-d + 3, 2], [d - 4, 2], [d - 4, 20], [-d * 0.2, 21], [-d + 3, 29]], -1, 1, 'oak_planks').box([-1, 19, -d + 3], [1, 20, d - 4], trim);
    return b.done();
  },
});

export const feedTrough = defineModel({
  id: 'feed-trough', name: 'Feed trough', category: 'furniture', tags: ['stable', 'barn', 'animal', 'hay', 'water'],
  description: 'Long wooden trough with hay, grain or water for stables, barns and pens. Back against a wall.',
  params: { width: { type: 'number', default: 1.2, min: 0.6, max: 3, description: 'Length in metres (x)' }, content: { type: 'enum', default: 'hay', options: ['empty', 'hay', 'grain', 'water'], description: 'What is inside' }, wood: woodParam('worn_wood') },
  presets: { water: { description: 'Water trough', params: { content: 'water' } }, grain: { description: 'Grain trough', params: { content: 'grain' } } },
  footprint: (p) => ({ width: p.width, depth: 0.55, height: 0.85 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Feed trough'), w = half(p.width), trim = shade(p.wood, 0.7);
    b.part('legs').box([w - 3, 0, 2], [w - 1, 5, 4], trim, { mirror: 'xz' });
    b.part('trough').extrude('x', [[-3, 4], [3, 4], [5, 13], [-5, 13]], -w, w, p.wood).extrude('x', [[-2, 6], [2, 6], [4, 13], [-4, 13]], -w + 1, w - 1, p.wood, { mode: 'carve' });
    if (p.content !== 'empty') b.part('content').extrude('x', [[-2, 6], [2, 6], [3.6, 11], [-3.6, 11]], -w + 1, w - 1, p.content === 'water' ? 'water' : p.content === 'grain' ? 'wheat' : 'hay');
    if (p.content === 'hay') b.ellipsoid([-1, 11, 0], [w - 3, 4, 3.4], 'hay', { noise: 0.5, noiseScale: 2, mode: 'fill' });
    b.anchor('eat', 'interact', [0, 0, 12], 180);
    return b.done();
  },
});

export const hayBale = defineModel({
  id: 'hay-bale', name: 'Hay bale', category: 'furniture', tags: ['stable', 'barn', 'farm', 'hay'],
  description: 'Tied hay bales, single or stacked, for stables, barns and target ranges.',
  params: { stack: { type: 'int', default: 1, min: 1, max: 3, description: 'Bales in the pile' } },
  presets: { pile: { description: 'Three bales', params: { stack: 3 } }, two: { description: 'Two stacked bales', params: { stack: 2 } } },
  footprint: (p) => ({ width: p.stack === 3 ? 1.9 : 0.95, depth: 0.55, height: p.stack === 1 ? 0.45 : 0.9 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Hay bale');
    const bale = (x: number, y: number): void => { b.box([x - 9, y, -5], [x + 9, y + 9, 5], 'hay'); for (const o of [-5, 4]) b.box([x + o, y, -5], [x + o + 1, y + 9, 5], '#7A5230', { mode: 'paint' }); };
    b.part('bales');
    if (p.stack === 3) { bale(-10, 0); bale(9, 0); bale(-1, 9); } else for (let i = 0; i < p.stack; i++) bale(0, i * 9);
    b.anchor('sit', 'seat', [0, 9, 0], 0);
    return b.done();
  },
});

export const shackles = defineModel({
  id: 'shackles', name: 'Shackles', category: 'furniture', tags: ['prison', 'dungeon', 'wall', 'chain'],
  description: 'Pair of chains with cuffs for a dungeon wall (back at -Z). Mount it at y = 0.8 m.',
  params: { length: { type: 'number', default: 0.6, min: 0.3, max: 1.2, description: 'Chain length in metres' }, metal: { type: 'texture', default: IRON, description: 'Chain texture' } },
  presets: { long: { description: 'Long chains', params: { length: 1 } }, rusty: { description: 'Rusty', params: { metal: 'rusty_iron' } } },
  footprint: (p) => ({ width: 0.7, depth: 0.2, height: p.length + 0.25 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Shackles'), h = vox(p.length) + 4;
    b.part('chains').box([4, h - 2, -2], [7, h + 1, -1], shade(p.metal, 0.7), { mirror: 'x' }).box([5, 4, -1], [6, h, 0], p.metal, { mirror: 'x' });
    for (let y = 5; y < h - 2; y += 2) b.cells([[4, y, -1], [6, y, -1], [-5, y, -1], [-7, y, -1]], shade(p.metal, 1.25));
    b.part('cuffs').box([4, 0, -2], [7, 4, 1], p.metal, { mirror: 'x' }).carve([5, 1, -2], [6, 3, 1], { mirror: 'x' });
    return b.done();
  },
});
