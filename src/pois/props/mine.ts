import { BlueprintBuilder } from './prop-builder.js';
import { defineModel } from '../../core/registry.js';
import { rubble, wheel } from './util.js';

const ORES = ['stone', 'coal', 'iron', 'gold', 'crystal'] as const;
const ORE_TEX: Record<(typeof ORES)[number], string> = { stone: 'cobblestone', coal: 'coal_ore', iron: 'iron_ore', gold: 'gold_ore', crystal: 'crystal_blue' };

export const mineEntranceProp = defineModel({
  id: 'mine-entrance', name: 'Mine entrance', category: 'prop',
  description: 'Timbered tunnel mouth in a rocky mound facing +Z, with a dark gallery, lantern and rails coming out. Can be boarded up or flooded with light of crystals.',
  tags: ['mine', 'cave', 'tunnel', 'dwarf', 'mountain'],
  params: {
    width: { type: 'number', default: 9, min: 6, max: 14, description: 'Width of the mound in metres' },
    height: { type: 'number', default: 4.6, min: 3.6, max: 8, description: 'Height of the mound in metres' },
    rock: { type: 'texture', default: 'stone', description: 'Rock texture, for example stone, dark_stone, sandstone, snow' },
    closed: { type: 'boolean', default: false, description: 'Boarded up' },
    glow: { type: 'boolean', default: false, description: 'Crystals glowing inside' },
  },
  presets: { abandoned: { description: 'Boarded up', params: { closed: true, rock: 'dark_stone' } }, crystal: { description: 'Crystal mine', params: { glow: true } } },
  footprint: (p) => ({ width: p.width, depth: p.width * 0.85, height: p.height }),
  build(p, ctx) {
    // 0.2 m voxels: the mound is large, the timbers are 0.4 m
    const b = new BlueprintBuilder(0.2, 'Mine entrance'), a = b.v(p.width) / 2, d = b.v(p.width * 0.85) / 2, h = b.v(p.height), rng = ctx.rng, z = Math.round(d * 0.45), back = Math.round(-d * 0.55);
    b.part('mound').ellipsoid([0, 0, -2], [a * 0.92, h * 0.94, d * 0.8], p.rock, { noise: 0.35, noiseScale: 5, noiseSeed: rng.int(1, 99) }).ellipsoid([Math.round(a * 0.5), 0, 1], [a * 0.42, h * 0.55, d * 0.6], p.rock, { noise: 0.4, noiseSeed: 3 }).ellipsoid([-Math.round(a * 0.52), 0, 0], [a * 0.4, h * 0.45, d * 0.62], p.rock, { noise: 0.4, noiseSeed: 5 });
    b.part('grass').box([-Math.ceil(a), Math.round(h * 0.72), -Math.ceil(d)], [Math.ceil(a), h + 3, Math.ceil(d)], p.rock === 'snow' ? 'snow' : 'grass_dark', { mode: 'paint' });
    b.part('tunnel').carve([-8, 0, z + 2], [8, 15, Math.ceil(d) + 3]).carve([-5, 0, back], [5, 12, Math.ceil(d) + 2]).carve([-Math.ceil(a) - 3, -h - 3, -Math.ceil(d) - 3], [Math.ceil(a) + 3, 0, Math.ceil(d) + 3]);
    b.box([-6, 0, back], [6, 13, z], 'dark_stone', { mode: 'paint' }).box([-5, 0, back - 1], [5, 12, back], '#15151A').box([-5, 0, back], [5, 12, back + 3], '#1C1C22', { mode: 'paint' });
    b.part('timbers');
    for (const k of [z, Math.round((z + back) / 2)]) b.box([4, 0, k], [6, 12, k + 2], 'dark_oak_beam', { mirror: 'x' }).box([-7, 11, k], [7, 13, k + 2], 'dark_oak_beam');
    b.box([-6, 13, z], [6, 14, z + 1], 'dark_oak_beam').line([4, 9, z + 1], [2, 11, z + 1], 0.6, 0.6, 'oak_beam', { mirror: 'x' });
    b.part('lantern').box([3, 8, z + 2], [5, 10, z + 4], 'lamp_light').box([3, 10, z + 1], [5, 11, z + 4], 'dark_iron');
    b.part('rails');
    if (!p.closed) b.box([-3, 0, back], [3, 1, back + 1], 'dark_oak_boards', { repeat: { count: Math.floor((Math.floor(d) - back) / 3), step: [0, 0, 3] } }).box([1, 1, back], [2, 2, Math.floor(d)], 'iron', { mirror: 'x' });
    else b.part('boards').box([-5, 2, z + 1], [5, 4, z + 2], 'old_planks').box([-5, 8, z + 1], [5, 10, z + 2], 'old_planks').line([-5, 1, z + 2], [4, 10, z + 2], 0.9, 0.9, 'old_planks').line([-5, 10, z + 2], [4, 2, z + 2], 0.9, 0.9, 'oak_boards');
    if (p.glow) b.part('crystals').line([-4, 0, back + 4], [-3, 5, back + 5], 1.1, 0.5, 'crystal_blue').line([4, 0, back + 2], [2, 7, back + 2], 1.3, 0.5, 'crystal_blue').line([-4, 0, z - 3], [-4, 3, z - 3], 0.8, 0.5, 'crystal_purple');
    b.part('rubble'); for (let i = 0; i < 5; i++) { const x = rng.int(7, Math.round(a * 0.85)) * (rng.chance(0.5) ? 1 : -1), s = rng.int(2, 3); b.box([x, 0, z + 3], [x + s, s - 1, z + 3 + s], p.rock); }
    b.anchor('entrance', 'door', [0, 0, z + 5], 0).anchor('light', 'light', [4, 9, z + 3]).anchor('deep', 'spawn', [0, 0, back + 5], 0);
    return b.done();
  },
});

export const minecartProp = defineModel({
  id: 'minecart', name: 'Minecart', category: 'prop',
  description: 'Iron-banded ore cart that rolls along Z on a `rail-track`; full of ore, empty, or tipped over.',
  tags: ['mine', 'rail', 'ore', 'dwarf', 'vehicle'],
  params: { ore: { type: 'enum', default: 'iron', options: ['empty', ...ORES], description: 'Load' }, tipped: { type: 'boolean', default: false, description: 'Lying on its side with the ore spilled' } },
  presets: { gold: { description: 'Full of gold ore', params: { ore: 'gold' } }, lost: { description: 'Tipped over', params: { tipped: true } } },
  footprint: (p) => ({ width: p.tipped ? 2 : 1, depth: 1.5, height: 1.2 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Minecart');
    if (p.tipped) {
      b.part('body').box([-6, 0, -13], [10, 16, 13], 'dark_oak_planks').carve([-3, 2, -11], [10, 14, 11]).box([-6, 0, -13], [10, 16, -11], 'dark_iron', { mode: 'paint' }).box([-6, 0, 11], [10, 16, 13], 'dark_iron', { mode: 'paint' });
      for (const z of [-7, 7]) for (const y of [3, 12]) wheel(b.part('wheels'), [-8, y, z], 3, 'x', 'dark_iron');
      if (p.ore !== 'empty') { b.part('ore').ellipsoid([10, 0, 0], [8, 7, 10], ORE_TEX[p.ore], { noise: 0.7 }).carve([-6, -11, -16], [24, 0, 16]); }
      return b.done();
    }
    for (const z of [-7, 7]) { wheel(b.part('wheels'), [7, 5, z], 3, 'x', 'dark_iron', 2); wheel(b, [-9, 5, z], 3, 'x', 'dark_iron', 2); }
    b.part('body').box([-7, 5, -11], [7, 8, 11], 'dark_iron');
    for (let y = 0; y < 13; y++) { const g = Math.floor(y / 4); b.box([-7 - g, 8 + y, -10 - g], [7 + g, 9 + y, 10 + g], y === 0 || y === 12 ? 'dark_iron' : 'dark_oak_planks'); }
    b.carve([-7, 10, -10], [7, 21, 10]).box([-11, 8, -3], [11, 21, -1], 'dark_iron', { mode: 'paint' }).box([-11, 8, 2], [11, 21, 4], 'dark_iron', { mode: 'paint' }).box([-2, 12, 13], [2, 14, 15], 'iron');
    if (p.ore !== 'empty') b.part('ore').ellipsoid([-0.5, 18, -0.5], [7, 6, 10], ORE_TEX[p.ore], { noise: 0.8, noiseScale: 2.5, noiseSeed: ctx.rng.int(1, 9) }).box([-7, 10, -10], [7, 18, 10], ORE_TEX[p.ore], { mode: 'fill' });
    return b.anchor('load', 'storage', [0, 20, 0]).done();
  },
});

export const railTrackProp = defineModel({
  id: 'rail-track', name: 'Rail track', category: 'prop',
  description: 'Straight mine rails along Z, exactly `length` metres so pieces join; optionally broken at the +Z end or with a buffer stop.',
  tags: ['mine', 'rail', 'track'],
  params: { length: { type: 'number', default: 4, min: 1, max: 40, description: 'Length in metres' }, end: { type: 'enum', default: 'open', options: ['open', 'buffer', 'broken'], description: 'What the +Z end looks like' } },
  presets: { stop: { description: 'With buffer stop', params: { end: 'buffer' } } },
  footprint: (p) => ({ width: 1.3, depth: p.length, height: p.end === 'buffer' ? 0.9 : 0.25 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Rails'), n = b.v(p.length), z0 = -Math.floor(n / 2), z1 = z0 + n, cut = p.end === 'broken' ? Math.min(8, Math.floor(n / 3)) : 0;
    b.part('ballast').box([-6, 0, z0], [6, 1, z1], 'gravel');
    b.part('sleepers').box([-6, 1, z0 + 1], [6, 2, z0 + 3], 'dark_oak_boards', { repeat: { count: Math.max(1, Math.floor((n - cut) / 5)), step: [0, 0, 5] } });
    b.part('rails').box([3, 1, z0], [4, 3, z1 - cut], 'iron').box([-4, 1, z0], [-3, 3, z1 - Math.round(cut * 1.8)], 'iron');
    if (p.end === 'broken') b.line([4, 2, z1 - cut], [5, 5, z1 - 1], 0.5, 0.5, 'rusty_iron');
    if (p.end === 'buffer') b.part('buffer').box([-6, 0, z1 - 3], [-4, 8, z1 - 1], 'dark_oak_beam', { mirror: 'x' }).box([-6, 5, z1 - 4], [6, 8, z1 - 2], 'cloth_red').box([-2, 5, z1 - 4], [2, 8, z1 - 2], 'cloth_white');
    return b.done();
  },
});

export const orePileProp = defineModel({
  id: 'ore-pile', name: 'Ore pile', category: 'prop',
  description: 'Heap of stone, coal, ore or crystals, with a shovel or pickaxe stuck in it.',
  tags: ['mine', 'ore', 'coal', 'gold', 'quarry', 'resource'],
  params: { ore: { type: 'enum', default: 'iron', options: ORES, description: 'Material' }, size: { type: 'number', default: 2, min: 0.8, max: 5, description: 'Width in metres' }, tool: { type: 'enum', default: 'none', options: ['none', 'pickaxe', 'shovel'], description: 'Tool left in the pile' } },
  presets: { gold: { description: 'Gold ore with pickaxe', params: { ore: 'gold', tool: 'pickaxe' } } },
  footprint: (p) => ({ width: p.size, depth: p.size, height: p.size * 0.5 + (p.tool === 'none' ? 0 : 0.6) }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Ore pile'), r = b.v(p.size) / 2, h = Math.round(r * 0.95), t = ORE_TEX[p.ore], rng = ctx.rng;
    b.part('pile').cylinder([-0.5, 0, -0.5], h, r * 0.85, t, { radiusTop: 1 });
    for (let i = 0; i < r * 1.8; i++) { const a = rng.range(0, 6.28), k = rng.range(0.2, 0.8), s = rng.int(2, 3), x = Math.round(Math.cos(a) * r * k - s / 2), z = Math.round(Math.sin(a) * r * k - s / 2), y = Math.max(0, Math.round(h * (1 - k * 1.05)) - 1); b.box([x, y, z], [x + s, y + s, z + s], t); }
    if (p.ore === 'crystal') for (let i = 0; i < 4; i++) { const x = rng.int(-4, 4), z = rng.int(-4, 4); b.line([x, Math.round(h * 0.5), z], [x * 1.6, h + rng.int(1, 4), z * 1.6], 1, 0.5, i % 2 ? 'crystal_blue' : 'crystal_purple'); }
    if (p.tool !== 'none') {
      const y = Math.round(h * 0.6); b.part('tool').line([2, y, 3], [6, y + 10, 5], 0.6, 0.6, 'oak_beam');
      if (p.tool === 'pickaxe') b.curve([[2, y + 9, 5], [6, y + 11, 5], [10, y + 9, 5]], 0.6, 0.6, 'iron'); else b.box([0, y - 2, 2], [3, y + 2, 4], 'iron').box([5, y + 10, 4], [8, y + 11, 6], 'oak_beam');
    }
    return b.done();
  },
});

export const sawTableProp = defineModel({
  id: 'saw-table', name: 'Saw bench', category: 'prop',
  description: 'Long sawmill bench along Z with a large circular blade, a trunk half cut and sawdust; or a two-man saw horse.',
  tags: ['sawmill', 'wood', 'workshop', 'timber'],
  params: { style: { type: 'enum', default: 'blade', options: ['blade', 'sawhorse'], description: 'Machine or hand sawing' }, length: { type: 'number', default: 4.4, min: 2, max: 8, description: 'Length in metres' } },
  presets: { hand: { description: 'Two-man saw horse', params: { style: 'sawhorse', length: 2.6 } } },
  footprint: (p) => ({ width: 1.8, depth: p.length, height: 1.6 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Saw bench'), a = Math.floor(b.v(p.length) / 2);
    if (p.style === 'sawhorse') {
      for (const z of [-Math.round(a * 0.55), Math.round(a * 0.55)]) b.part('trestles').line([-5, 0, z], [4, 9, z], 0.8, 0.8, 'oak_beam').line([5, 0, z], [-4, 9, z], 0.8, 0.8, 'oak_beam');
      b.part('log').cylinder([0, 8, -a], a * 2, 2.6, 'oak_bark', { axis: 'z' }).cylinder([0, 8, a - 1], 1, 2, '#C9A063', { axis: 'z' }).cylinder([0, 8, -a], 1, 2, '#C9A063', { axis: 'z' });
      b.part('saw').box([-8, 9, 0], [8, 11, 1], 'iron').box([-8, 11, 0], [-7, 14, 1], 'oak_beam').box([7, 11, 0], [8, 14, 1], 'oak_beam');
    } else {
      b.part('legs').box([6, 0, a - 4], [8, 7, a - 2], 'dark_oak_beam', { mirror: 'xz' }).box([6, 0, -1], [8, 7, 1], 'dark_oak_beam', { mirror: 'x' });
      b.part('bench').box([-8, 7, -a], [8, 9, a], 'oak_floor').box([-7, 3, -a + 2], [7, 4, a - 2], 'oak_boards');
      b.part('blade').cylinder([0, 8, 0], 1, 7, 'iron', { axis: 'x' }).cylinder([0, 8, 0], 1, 2, 'dark_iron', { axis: 'x' }).box([0, 15, -1], [1, 16, 0], '#C9D2DA', {}).box([0, 13, 5], [1, 14, 6], '#C9D2DA').box([0, 13, -6], [1, 14, -5], '#C9D2DA');
      b.part('log').cylinder([-1, 12, 2], a - 2, 2.6, 'oak_bark', { axis: 'z' }).cylinder([-1, 12, a - 1], 1, 2, '#C9A063', { axis: 'z' }).box([-4, 9, 1 - a], [-1, 13, -3], 'birch_planks').box([2, 9, 1 - a], [4, 13, -3], 'birch_planks');
      b.part('sawdust').ellipsoid([0, 0, 0], [5, 2.5, 6], '#E0C48A', { noise: 0.5 }).carve([-9, -5, -9], [9, 0, 9]);
    }
    return b.anchor('sawyer', 'work', [12, 0, 0], 270).done();
  },
});

export const quarryBlockProp = defineModel({
  id: 'quarry-block', name: 'Cut stone blocks', category: 'prop',
  description: 'Large squared stone blocks from a quarry, stacked, with chisel marks and chips around.',
  tags: ['quarry', 'stone', 'building', 'resource'],
  params: { stone: { type: 'texture', default: 'limestone', description: 'Stone texture' }, count: { type: 'int', default: 3, min: 1, max: 5, description: 'Number of blocks' } },
  presets: { marble: { description: 'Marble blocks', params: { stone: 'marble' } } },
  footprint: () => ({ width: 3.4, depth: 2.6, height: 2 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Stone blocks'), spots = [[-14, 0, -9], [1, 0, -10], [-9, 9, -8], [-11, 0, 3], [4, 0, 2]] as const, tex = { ...(typeof p.stone === 'string' ? { id: p.stone } : p.stone), scale: 4 };
    spots.slice(0, p.count).forEach(([x, y, z], i) => { const w = ctx.rng.int(11, 13); b.part(`block-${i + 1}`).box([x, y, z], [x + w, y + 9, z + 10], tex).box([x + 2, y + 8, z], [x + 3, y + 9, z + 10], '#8E8A80', { mode: 'paint', repeat: { count: 3, step: [4, 0, 0] } }); });
    rubble(b.part('chips'), ctx.rng, 9, 16, 12, 2, tex);
    return b.done();
  },
});

export const craneProp = defineModel({
  id: 'treadwheel-crane', name: 'Wooden crane', category: 'prop',
  description: 'Medieval lifting crane with a treadwheel and a load hanging towards +Z. For quarries, harbors and building sites.',
  tags: ['crane', 'quarry', 'harbor', 'construction', 'machine'],
  params: { height: { type: 'number', default: 5.5, min: 3.5, max: 10, description: 'Mast height in metres' }, load: { type: 'enum', default: 'stone', options: ['none', 'stone', 'crate'], description: 'Hanging load' } },
  presets: { harbor: { description: 'Unloading a crate', params: { load: 'crate' } } },
  footprint: (p) => ({ width: 3, depth: p.height * 1.15, height: p.height + 0.4 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Crane'), h = b.v(p.height), z = -Math.round(h * 0.15), reach = Math.round(h * 0.5), t = 'dark_oak_beam';
    b.part('base').box([-12, 0, z - 14], [12, 2, z + 8], 'oak_planks').box([9, 0, z - 14], [12, 3, z + 8], t, { mirror: 'x' });
    b.part('mast').box([-2, 2, z - 2], [2, h, z + 2], t).line([9, 2, z + 5], [1, Math.round(h * 0.6), z + 1], 1, 1, 'oak_beam', { mirror: 'x' });
    b.part('jib').line([0, h - 3, z], [0, h + 2, reach], 1.6, 1.1, t).line([0, Math.round(h * 0.6), z + 2], [0, h, Math.round(reach * 0.6)], 1.1, 1.1, 'oak_beam').line([0, h, z], [0, Math.round(h * 0.35), z - 12], 0.6, 0.6, 'hay');
    wheel(b.part('wheel'), [-9, 13, z - 6], 10, 'x', 'oak_boards', 6); b.box([-10, 12, z - 7], [10, 14, z - 5], t).box([7, 2, z - 7], [9, 14, z - 5], t);
    const y = Math.round(h * 0.4); b.part('load').box([0, y, reach - 1], [1, h + 1, reach], 'hay');
    if (p.load === 'stone') b.box([-5, y - 7, reach - 6], [6, y, reach + 4], { id: 'limestone', scale: 4 }).box([-5, y - 7, reach - 1], [6, y + 1, reach], 'hay');
    else if (p.load === 'crate') b.box([-4, y - 8, reach - 5], [5, y, reach + 4], 'oak_boards').box([-4, y - 5, reach - 5], [5, y - 4, reach + 4], t);
    else b.box([-1, y - 2, reach - 1], [2, y, reach], 'dark_iron');
    return b.anchor('operator', 'work', [0, 2, z - 16], 0).done();
  },
});
