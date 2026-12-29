import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import { candleStick, FLAME, FLAME_TIP, flat, GOLD, half, IRON, logFire, shade, STEEL, trinket, VOXEL, vox, woodParam } from '../helpers.js';

const lit = { type: 'boolean', default: true, description: 'Burning (glows and has a light anchor)' } as const;

export const fireplace = defineModel({
  id: 'fireplace', name: 'Fireplace', category: 'furniture', tags: ['fire', 'light', 'living-room', 'chimney', 'warm'],
  description: 'Hearth with burning logs, mantelpiece and a chimney breast up to the ceiling. Back at -Z against a wall; the focal piece of living rooms, taverns and halls.',
  params: {
    width: { type: 'number', default: 1.6, min: 1.1, max: 3.4, description: 'Width in metres' }, height: { type: 'number', default: 2.7, min: 1.2, max: 6, description: 'Total height; use the ceiling height, or 1.2 for no chimney breast' },
    stone: { type: 'texture', default: 'stone_bricks', description: 'Masonry: stone_bricks, red_brick, castle_stone, marble...' }, wood: woodParam('polished_walnut'), lit,
    pot: { type: 'boolean', default: false, description: 'Cooking pot hanging over the fire' },
  },
  presets: { brick: { description: 'Cosy red brick', params: { stone: 'red_brick' } }, kitchen: { description: 'Cooking hearth with a pot', params: { pot: true, stone: 'cobblestone' } }, grand: { description: 'Great hall fireplace', params: { width: 2.8, height: 3.6, stone: 'castle_stone' } } },
  footprint: (p) => ({ width: p.width, depth: 0.8, height: p.height }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(VOXEL, 'Fireplace'), w = half(p.width), h = vox(p.height), m = Math.min(h - 2, Math.round(20 + (w - 11) * 0.35)), open = w - 5;
    b.part('masonry').box([-w, 0, -8], [w, m, 4], p.stone).carve([-open, 1, -5], [open, m - 5, 4]).box([-open, 1, -6], [open, m - 5, -5], '#2B2726').box([-open, 1, -5], [open, 2, 4], 'dark_stone').box([-w, 0, 4], [w, 1, 8], 'dark_stone');
    b.part('arch').box([open - 2, m - 7, -5], [open, m - 5, 4], p.stone, { mirror: 'x' }).box([-1, m - 6, 4], [1, m - 1, 5], shade(p.stone, 1.15));
    b.part('mantel').box([-w, m, -8], [w, m + 2, 6], flat(p.wood)).box([-w + 1, m - 1, -8], [w - 1, m, 5], shade(p.wood, 0.75));
    if (h > m + 6) {
      const c = Math.round(w * 0.72);
      b.part('chimney').box([-c, m + 2, -8], [c, h, 0], p.stone).box([-c, h - 2, -8], [c, h, 1], shade(p.stone, 0.85)).box([-c, h - 1, -8], [c, h, 1], flat(shade(p.stone, 0.85)));
    }
    b.part('fire'); logFire(b, 2, -4, p.lit);
    b.box([-open, 2, 3], [open, 4, 4], IRON).carve([-open + 1, 2, 3], [open - 1, 3, 4]);
    if (p.pot) b.part('pot').box([0, 13, -1], [1, m - 5, 0], IRON).ellipsoid([0, 11, -1], [4, 3, 3], IRON).box([-2, 13, -3], [3, 14, 2], '#B5713C');
    b.part('mantel-items'); candleStick(b, -w + 2, m + 2, 3, 4); candleStick(b, w - 3, m + 2, 3, 3); trinket(b, rng, -2, m + 2, 2, 5, 'pottery');
    if (p.lit) b.anchor('fire', 'light', [0, 8, 2]);
    b.anchor('warm-up', 'interact', [0, 0, 18], 180);
    return b.done();
  },
});

export const stove = defineModel({
  id: 'stove', name: 'Stove', category: 'furniture', tags: ['kitchen', 'cooking', 'fire', 'light'],
  description: 'Cooking stove with pots on top and a fire door: iron range or brick oven. Back against a kitchen wall.',
  params: { style: { type: 'enum', default: 'iron', options: ['iron', 'brick'], description: 'iron = range with a pipe, brick = domed bread oven' }, height: { type: 'number', default: 2.4, min: 1.4, max: 4, description: 'Height of the pipe or chimney; use the ceiling height' }, lit },
  presets: { oven: { description: 'Bakery bread oven', params: { style: 'brick' } }, cold: { description: 'Unlit iron range', params: { lit: false } } },
  footprint: (p) => ({ width: p.style === 'brick' ? 1.6 : 1.1, depth: p.style === 'brick' ? 1.3 : 0.75, height: p.height }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Stove'), h = vox(p.height), glow = p.lit ? 'ember' : '#2B2726';
    if (p.style === 'brick') {
      b.part('base').box([-15, 0, -12], [15, 15, 10], 'red_brick').box([-16, 15, -13], [16, 17, 12], 'stone').carve([-8, 2, 4], [8, 11, 10]);
      b.box([-7, 2, 5], [7, 5, 8], 'oak_bark').box([-5, 5, 5], [6, 8, 8], 'oak_bark');
      b.part('dome').ellipsoid([0, 17, -2], [13.5, 13, 10.5], 'brown_brick').carve([-16, 4, -13], [16, 15, -12]).carve([-5, 17, 0], [5, 24, 10]).box([-6, 17, 6], [6, 26, 8], 'stone').carve([-4, 17, 0], [4, 24, 9]).box([-4, 17, 0], [4, 18, 7], glow).box([-4, 18, -1], [4, 23, 0], p.lit ? '#F2661F' : '#2B2726', { glow: p.lit });
      if (p.lit) b.box([-3, 18, 1], [-1, 21, 3], FLAME, { glow: true }).box([1, 18, 2], [2, 20, 3], FLAME, { glow: true });
      b.part('chimney').box([-4, 28, -8], [4, h, -1], 'red_brick');
      b.part('bread').box([8, 17, 7], [13, 19, 10], '#C98F4A').box([9, 19, 7], [12, 20, 10], '#D9A45E');
      if (p.lit) b.anchor('fire', 'light', [0, 20, 4]);
    } else {
      b.part('body').box([-10, 2, -7], [10, 16, 6], 'dark_iron').box([8, 0, 4], [10, 2, 6], IRON, { mirror: 'x' }).box([8, 0, -7], [10, 2, -5], IRON, { mirror: 'x' }).box([-11, 16, -7], [11, 17, 7], IRON);
      b.part('doors').box([-9, 5, 6], [-1, 13, 7], IRON).box([-7, 7, 6], [-3, 11, 7], glow).box([-6, 7, 6], [-5, 11, 7], IRON).box([1, 4, 6], [9, 14, 7], IRON).box([2, 12, 7], [8, 13, 8], STEEL);
      b.part('pots').cylinder([-6, 17, 1], 5, 3, 'copper').cylinder([-6, 21, 1], 1, 2.2, '#B5713C').cylinder([5, 17, 1], 2, 3, STEEL).box([5, 18, 4], [6, 19, 8], IRON).box([4, 18, 0], [7, 19, 2], '#F2D35A');
      b.part('pipe').cylinder([4, 17, -5], h - 17, 1.8, 'dark_iron').cylinder([4, 24, -5], 1, 2.3, IRON);
      if (p.lit) b.anchor('fire', 'light', [-5, 9, 8]);
    }
    b.anchor('cook', 'work', [0, 0, p.style === 'brick' ? 20 : 14], 180);
    return b.done();
  },
});

export const cauldron = defineModel({
  id: 'cauldron', name: 'Cauldron', category: 'furniture', tags: ['witch', 'magic', 'kitchen', 'potion', 'fire'],
  description: 'Big iron cauldron over a small fire with a bubbling liquid: witch huts, laboratories, camp kitchens.',
  params: { radius: { type: 'number', default: 0.4, min: 0.25, max: 0.8, description: 'Radius in metres' }, liquid: { type: 'texture', default: 'crystal_green', description: 'Liquid texture: crystal_green, crystal_purple, water, lava, #B5713C for soup' }, lit },
  presets: { soup: { description: 'Kitchen soup', params: { liquid: '#B5713C' } }, witch: { description: 'Large purple brew', params: { liquid: 'crystal_purple', radius: 0.6 } } },
  footprint: (p) => ({ width: p.radius * 2 + 0.3, depth: p.radius * 2 + 0.3, height: p.radius * 1.7 + 0.35 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Cauldron'), r = vox(p.radius), top = 4 + Math.round(r * 1.6), cy = 4 + Math.round(r * 0.8);
    b.part('fire').cylinder([-r, 0, 1], 2 * r, 1, 'oak_bark', { axis: 'x' }).cylinder([1, 0, -r], 2 * r, 1, 'oak_bark', { axis: 'z' }).carve([-r - 2, -2, -r - 2], [r + 3, 0, r + 3]);
    if (p.lit) b.cylinder([0, 1, 0], 3, r * 0.6, '#F2661F', { glow: true }).cells([[r - 2, 2, 1], [-r + 2, 2, 0], [0, 2, r - 2]], FLAME, { glow: true });
    b.part('pot').ellipsoid([0, cy, 0], [r, r * 0.9, r], 'dark_iron').carve([-r - 1, top - 1, -r - 1], [r + 2, top + r, r + 2]).cylinder([0, top - 2, 0], 2, r + 0.5, IRON, { hollow: 2 });
    b.box([r - 2, 0, -1], [r - 1, 4, 1], IRON, { mirror: 'x' }).box([-1, 0, r - 2], [1, 4, r - 1], IRON, { mirror: 'z' });
    b.part('liquid').cylinder([0, top - 3, 0], 2, r - 1.5, p.liquid).cells([[1, top - 1, 1], [-2, top - 1, 0], [0, top, -2]], p.liquid);
    if (p.lit) b.anchor('fire', 'light', [0, 3, r + 1]);
    b.anchor('brew', 'work', [0, 0, r + 8], 180);
    return b.done();
  },
});

export const forge = defineModel({
  id: 'forge', name: 'Forge', category: 'furniture', tags: ['smithy', 'blacksmith', 'fire', 'light', 'crafting'],
  description: 'Blacksmith hearth: brick bed of hot coals, hood with chimney and bellows. Back against a wall; pair it with an anvil 1 m in front.',
  params: { height: { type: 'number', default: 2.7, min: 1.8, max: 5, description: 'Height of the chimney; use the ceiling height' }, stone: { type: 'texture', default: 'dark_stone_bricks', description: 'Masonry texture' }, bellows: { type: 'boolean', default: true, description: 'Bellows on the right side' }, lit },
  presets: { brick: { description: 'Red brick forge', params: { stone: 'red_brick' } }, cold: { description: 'Abandoned and cold', params: { lit: false, bellows: false } } },
  footprint: (p) => ({ width: p.bellows ? 2 : 1.4, depth: 1.1, height: p.height }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Forge'), h = vox(p.height), c = p.bellows ? -6 : 0;
    b.part('hearth').box([c - 14, 0, -11], [c + 14, 16, 10], p.stone).box([c - 14, 16, -11], [c + 14, 18, 10], 'dark_stone').carve([c - 10, 16, -7], [c + 10, 18, 7]).box([c - 10, 15, -7], [c + 10, 17, 7], p.lit ? 'ember' : 'ash').carve([c - 5, 2, 4], [c + 5, 10, 10]).box([c - 5, 2, 4], [c + 5, 4, 9], '#26262B');
    if (p.lit) b.part('fire').ellipsoid([c, 17, -1], [6, 2, 4], '#F2661F', { glow: true }).box([c - 2, 18, -2], [c + 2, 21, 1], FLAME, { glow: true }).box([c - 1, 21, -1], [c + 1, 22, 0], FLAME_TIP, { glow: true }).box([c + 2, 18, 0], [c + 3, 19, 12], STEEL).box([c + 2, 18, 0], [c + 3, 19, 4], '#FF9A3A', { glow: true });
    b.part('hood').box([c + 11, 18, -11], [c + 14, 30, -8], p.stone).box([c - 14, 18, -11], [c - 11, 30, -8], p.stone).box([c - 14, 18, -11], [c + 14, 30, -9], p.stone);
    for (let i = 0; i < 8; i++) b.box([c - 14 + i, 30 + i, -11], [c + 14 - i, 31 + i, 5 - Math.round(i * 1.4)], p.stone);
    b.box([c - 7, 38, -11], [c + 7, h, -4], p.stone).box([c - 7, h - 1, -11], [c + 7, h, -4], flat(p.stone));
    if (p.bellows) b.part('bellows').box([12, 0, -5], [13, 13, -4], 'oak_beam').box([17, 0, -5], [18, 13, -4], 'oak_beam').box([12, 0, 3], [13, 13, 4], 'oak_beam').box([17, 0, 3], [18, 13, 4], 'oak_beam').box([11, 11, -7], [19, 12, 6], 'polished_oak').box([12, 12, -6], [18, 16, 5], 'leather').box([11, 16, -7], [19, 17, 6], 'polished_oak').box([14, 17, 4], [16, 18, 10], 'polished_oak').box([8, 13, -1], [12, 15, 1], IRON);
    if (p.lit) b.anchor('fire', 'light', [c, 22, 0]);
    b.anchor('work', 'work', [c, 0, 18], 180);
    return b.done();
  },
});

export const candle = defineModel({
  id: 'candle', name: 'Candle', category: 'furniture', tags: ['light', 'tabletop', 'decoration'],
  description: 'Small light. candlestick, trio and lantern stand on a table (set y to its height); floor-stand is a 1.6 m candelabrum for halls and chapels.',
  params: { style: { type: 'enum', default: 'candlestick', options: ['candlestick', 'trio', 'lantern', 'floor-stand'], description: 'Kind of light' }, metal: { type: 'texture', default: GOLD, description: 'Holder texture' } },
  presets: { floor: { description: 'Tall floor candelabrum', params: { style: 'floor-stand', metal: IRON } }, lantern: { description: 'Iron lantern', params: { style: 'lantern', metal: IRON } } },
  footprint: (p) => (p.style === 'floor-stand' ? { width: 0.55, depth: 0.35, height: 1.8 } : { width: 0.25, depth: 0.25, height: 0.45 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Candle');
    if (p.style === 'floor-stand') {
      b.part('stand').box([-3, 0, -3], [4, 1, 4], p.metal).box([-1, 1, -1], [2, 2, 2], p.metal).box([0, 2, 0], [1, 27, 1], p.metal).box([-5, 24, 0], [6, 25, 1], p.metal).box([-5, 25, 0], [-4, 27, 1], p.metal).box([5, 25, 0], [6, 27, 1], p.metal).box([-1, 14, -1], [2, 15, 2], p.metal);
      b.part('candles'); for (const x of [-5, 0, 5]) candleStick(b, x, 27, 0, 4);
      b.anchor('flame', 'light', [0, 32, 0]);
    } else if (p.style === 'lantern') {
      b.part('frame').box([-2, 0, -2], [2, 1, 2], p.metal).box([1, 1, 1], [2, 5, 2], p.metal, { mirror: 'xz' }).box([-2, 5, -2], [2, 6, 2], p.metal).box([-1, 6, -1], [1, 8, 1], p.metal);
      b.part('light').box([-1, 1, -1], [1, 5, 1], 'lamp_light');
      b.anchor('flame', 'light', [0, 3, 0]);
    } else {
      b.part('holder').box([-2, 0, -2], [2, 1, 2], p.metal);
      b.part('candles'); candleStick(b, 0, 1, 0, 4);
      if (p.style === 'trio') { candleStick(b, -2, 1, -1, 2); candleStick(b, 1, 1, -2, 3); }
      b.anchor('flame', 'light', [0, 6, 0]);
    }
    return b.done();
  },
});

export const wallTorch = defineModel({
  id: 'wall-torch', name: 'Wall torch', category: 'furniture', tags: ['light', 'wall', 'dungeon', 'castle'],
  description: 'Torch in an iron bracket (back at -Z). Mount it at y = 1.5 m on the wall. Use sconce for homes and palaces.',
  params: { style: { type: 'enum', default: 'torch', options: ['torch', 'sconce'], description: 'Burning torch or a two-candle sconce' }, lit },
  presets: { sconce: { description: 'Elegant candle sconce', params: { style: 'sconce' } }, unlit: { description: 'Burnt out', params: { lit: false } } },
  footprint: () => ({ width: 0.35, depth: 0.4, height: 0.75 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Wall torch');
    if (p.style === 'sconce') {
      b.part('bracket').box([-1, 2, -4], [1, 9, -3], GOLD).box([-3, 4, -2], [3, 5, 0], GOLD).box([-1, 4, -3], [1, 5, -2], GOLD);
      b.part('candles');
      for (const x of [-3, 2]) { b.box([x, 5, -1], [x + 1, 9, 0], '#EFE6CF'); if (p.lit) b.cells([[x, 9, -1]], FLAME, { glow: true }).cells([[x, 10, -1]], FLAME_TIP, { glow: true }); }
    } else {
      b.part('bracket').box([-1, 2, -4], [1, 8, -3], IRON).box([-1, 5, -3], [1, 6, 0], IRON);
      b.part('torch').line([0, 1, -2], [0, 8, 1], 0.5, 1, 'oak_bark').box([-1, 8, 0], [2, 10, 3], IRON);
      if (p.lit) b.part('flame').box([-1, 10, 0], [2, 12, 3], '#F2661F', { glow: true }).box([-1, 12, 1], [1, 14, 2], FLAME, { glow: true }).cells([[0, 14, 1]], FLAME_TIP, { glow: true });
    }
    if (p.lit) b.anchor('flame', 'light', [0, 11, 1]);
    return b.done();
  },
});

export const chandelier = defineModel({
  id: 'chandelier', name: 'Chandelier', category: 'furniture', tags: ['light', 'ceiling', 'hall', 'tavern'],
  description: 'Hanging light. Its pivot is the bottom, so place it at y = ceiling height - (0.6 + chain). Styles: wheel (taverns), iron (halls), crystal (palaces).',
  params: { radius: { type: 'number', default: 0.55, min: 0.3, max: 1.6, description: 'Radius in metres' }, chain: { type: 'number', default: 0.4, min: 0, max: 5, description: 'Chain length above the frame in metres' }, style: { type: 'enum', default: 'wheel', options: ['wheel', 'iron', 'crystal'], description: 'Wood wheel, iron ring or gold with crystals' } },
  presets: { palace: { description: 'Large crystal chandelier', params: { style: 'crystal', radius: 0.9 } }, castle: { description: 'Iron ring', params: { style: 'iron', radius: 0.8 } } },
  footprint: (p) => ({ width: p.radius * 2 + 0.1, depth: p.radius * 2 + 0.1, height: 0.6 + p.chain }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Chandelier'), r = vox(p.radius), top = 12 + Math.round(p.chain / VOXEL), tex = p.style === 'wheel' ? 'polished_oak' : p.style === 'iron' ? IRON : GOLD, n = Math.max(6, Math.round(r / 1.6) + 2);
    b.part('ring').cylinder([0, 3, 0], p.style === 'iron' ? 1 : 2, r, tex, { hollow: 1.6 });
    if (p.style === 'wheel') b.box([-r + 1, 3, 0], [r, 4, 1], 'oak_beam').box([0, 3, -r + 1], [1, 4, r], 'oak_beam').box([-1, 3, -1], [2, 5, 2], 'oak_beam');
    else if (p.style === 'crystal') { b.box([0, 1, 0], [1, 12, 1], GOLD).cylinder([0, 7, 0], 1, r * 0.5, GOLD, { hollow: 1.4 }).cells([[0, 0, 0]], 'crystal_blue'); }
    b.part('chain').line([r - 1, 5, 0], [1, 11, 0], 0.5, 0.5, IRON).line([-r + 1, 5, 0], [-1, 11, 0], 0.5, 0.5, IRON).line([0, 5, r - 1], [0, 11, 1], 0.5, 0.5, IRON).line([0, 5, -r + 1], [0, 11, -1], 0.5, 0.5, IRON).box([0, 11, 0], [1, top, 1], IRON);
    b.part('candles');
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2, x = Math.round(Math.cos(a) * (r - 0.6)), z = Math.round(Math.sin(a) * (r - 0.6));
      candleStick(b, x, 5, z, 2);
      if (p.style === 'crystal') b.box([x, 1, z], [x + 1, 3, z + 1], '#D8F1FA', { glow: true });
    }
    b.anchor('flames', 'light', [0, 6, 0]);
    return b.done();
  },
});
