import { BlueprintBuilder } from './prop-builder.js';
import { defineModel } from '../../core/registry.js';
import type { Vec3 } from '../../core/types.js';
import { flame, GOODS, pile, type Goods } from './util.js';

/** Hanging or standing lantern: metal frame around a lit core. `c` is the bottom centre, 6x9 voxels. */
export function lantern(b: BlueprintBuilder, [x, y, z]: Vec3, lit: boolean, metal = 'dark_iron'): void {
  b.box([x - 2, y + 1, z - 2], [x + 2, y + 7, z + 2], lit ? 'lamp_light' : 'glass').box([x - 3, y, z - 3], [x + 3, y + 1, z + 3], metal)
    .box([x - 3, y + 7, z - 3], [x + 3, y + 8, z + 3], metal).box([x - 1, y + 8, z - 1], [x + 1, y + 10, z + 1], metal);
  for (const [dx, dz] of [[-3, -3], [2, -3], [-3, 2], [2, 2]] as const) b.box([x + dx, y + 1, z + dz], [x + dx + 1, y + 7, z + dz + 1], metal);
}

export const lampPostProp = defineModel({
  id: 'lamp-post', name: 'Lamp post', category: 'prop',
  description: 'Street or path light: wooden post with a hanging lantern, iron street lamp, stone brazier or a torch stake. Has a `light` anchor.',
  tags: ['light', 'street', 'path', 'city', 'lantern', 'torch'],
  params: {
    style: { type: 'enum', default: 'wood', options: ['wood', 'iron', 'double', 'brazier', 'torch'], description: 'wood = hanging lantern, iron = city lamp, double = two lanterns, brazier = fire bowl, torch = simple stake' },
    height: { type: 'number', default: 2.8, min: 1, max: 5, description: 'Height in metres (brazier and torch use up to 1.8)' },
    lit: { type: 'boolean', default: true, description: 'Light on' },
  },
  presets: { city: { description: 'Iron street lamp', params: { style: 'iron', height: 3.2 } }, plaza: { description: 'Two-armed lamp', params: { style: 'double', height: 3.4 } }, camp: { description: 'Torch', params: { style: 'torch' } }, temple: { description: 'Fire bowl', params: { style: 'brazier' } } },
  footprint: (p) => ({ width: p.style === 'double' ? 1.9 : p.style === 'wood' ? 1.5 : 0.9, depth: p.style === 'brazier' ? 0.9 : 0.6, height: p.height }),
  build(p) {
    const b = new BlueprintBuilder(0.05, 'Lamp post'), h = b.v(p.style === 'brazier' ? Math.min(p.height, 1.2) : p.style === 'torch' ? Math.min(p.height, 1.8) : p.height);
    let light: Vec3 = [0, h, 0];
    if (p.style === 'wood' || p.style === 'double') {
      const sides = p.style === 'double' ? [1, -1] : [1];
      b.part('post').box([-3, 0, -3], [3, 6, 3], 'stone_bricks').box([-2, 6, -2], [2, h, 2], 'oak_beam').box([-3, h, -3], [3, h + 1, 3], 'dark_oak_beam');
      for (const s of sides) {
        const x = s * 12, lo = Math.min(0, x + s), hi = Math.max(0, x + s);
        b.box([lo, h - 5, -1], [hi, h - 3, 1], 'oak_beam').line([s * 2, h - 12, 0], [s * 8, h - 5, 0], 0.8, 0.8, 'oak_beam').box([x, h - 8, 0], [x + 1, h - 5, 1], 'dark_iron');
        lantern(b.part('lantern'), [x, h - 17, 0], p.lit); b.part('post');
      }
      light = [12, h - 13, 0];
    } else if (p.style === 'iron') {
      b.part('post').box([-4, 0, -4], [4, 3, 4], 'stone_bricks').cylinder([-0.5, 3, -0.5], 6, 3, 'dark_iron', { radiusTop: 1.5 }).box([-1, 9, -1], [1, h - 11, 1], 'dark_iron').box([-2, 20, -2], [2, 21, 2], 'dark_iron').box([-5, h - 14, -1], [5, h - 13, 1], 'dark_iron');
      b.part('lantern').box([-3, h - 11, -3], [3, h - 10, 3], 'dark_iron').box([-3, h - 10, -3], [3, h - 3, 3], p.lit ? 'lamp_light' : 'glass').box([-4, h - 3, -4], [4, h - 2, 4], 'dark_iron').box([-2, h - 2, -2], [2, h, 2], 'dark_iron').box([-1, h, -1], [1, h + 2, 1], 'bronze').box([3, h - 10, 3], [4, h - 3, 4], 'dark_iron', { mirror: 'xz' });
      light = [0, h - 7, 0];
    } else if (p.style === 'brazier') {
      b.part('post').box([-6, 0, -6], [6, 3, 6], 'stone_bricks').box([-4, 3, -4], [4, h - 7, 4], 'stone').cylinder([-0.5, h - 7, -0.5], 6, 5, 'dark_iron', { radiusTop: 8 }).cylinder([-0.5, h - 3, -0.5], 3, 6.5, 'ember', { glow: p.lit });
      if (p.lit) flame(b.part('flame'), [-0.5, h - 1, -0.5], 5, 14);
    } else {
      b.part('post').box([-1, 0, -1], [1, h - 6, 1], 'oak_bark').box([-2, h - 6, -2], [2, h, 2], 'dark_iron');
      if (p.lit) flame(b.part('flame'), [-0.5, h, -0.5], 2.6, 10);
    }
    return b.anchor('light', 'light', light).done();
  },
});

export const signpostProp = defineModel({
  id: 'signpost', name: 'Signpost', category: 'prop',
  description: 'Road sign with arrows, a notice board with papers, a hanging trade sign or a milestone. Place beside roads and gates.',
  tags: ['sign', 'road', 'crossroads', 'notice', 'quest'],
  params: {
    style: { type: 'enum', default: 'arrows', options: ['arrows', 'board', 'hanging', 'milestone', 'warning'], description: 'Kind of sign' },
    arrows: { type: 'int', default: 2, min: 1, max: 4, description: 'Number of arrows (style arrows)' },
    color: { type: 'texture', default: 'cloth_yellow', description: 'Emblem colour (style hanging)' },
  },
  presets: { quests: { description: 'Quest notice board', params: { style: 'board' } }, danger: { description: 'Skull warning', params: { style: 'warning' } } },
  footprint: (p) => ({ width: p.style === 'milestone' ? 0.7 : 1.9, depth: p.style === 'board' ? 0.9 : 0.5, height: 2.4 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Signpost'), post = 'oak_beam';
    if (p.style === 'milestone') {
      b.part('stone').box([-6, 0, -4], [6, 14, 4], 'stone').box([-5, 14, -4], [5, 16, 4], 'stone').box([-3, 16, -4], [3, 17, 4], 'stone').box([-1, 5, 4], [1, 12, 5], 'dark_stone').box([-3, 11, 4], [3, 12, 5], 'dark_stone').ellipsoid([4, 1, 2], [6, 4, 5], 'moss', { mode: 'paint', noise: 0.8 });
    } else if (p.style === 'board') {
      b.part('posts').box([14, 0, -1], [17, 40, 2], post, { mirror: 'x' });
      b.part('board').box([-15, 16, 0], [15, 36, 1], 'oak_planks').box([-15, 15, 0], [15, 17, 2], 'dark_oak_beam').box([-15, 35, 0], [15, 37, 2], 'dark_oak_beam');
      b.part('roof').roof('gable', [-19, -5], [19, 7], 40, 5, 'wood_shingles', { ridge: 'x' });
      b.part('papers');
      for (let i = 0; i < 5; i++) { const x = -12 + i * 5 + ctx.rng.int(0, 1), y = ctx.rng.int(19, 27), h = ctx.rng.int(5, 7); b.box([x, y, 1], [x + 4, y + h, 2], ctx.rng.pick(['paper', '#E9D9A8', 'cloth_white'])).box([x + 1, y + h - 1, 2], [x + 2, y + h, 3], '#B03737').box([x + 1, y + 2, 1], [x + 3, y + 3, 2], '#6A5A48'); }
    } else if (p.style === 'hanging') {
      b.part('post').box([-16, 0, -2], [-12, 46, 2], post).box([-12, 40, -1], [14, 42, 1], post).line([-12, 32, 0], [-5, 40, 0], 0.8, 0.8, post);
      b.part('sign').box([-5, 36, 0], [-4, 40, 1], 'dark_iron').box([10, 36, 0], [11, 40, 1], 'dark_iron').box([-7, 22, -1], [13, 36, 1], 'dark_oak_planks').box([-5, 24, 1], [11, 34, 2], p.color).box([1, 26, 2], [5, 32, 3], 'gold').box([-1, 28, 2], [7, 30, 3], 'gold');
    } else if (p.style === 'warning') {
      b.part('post').box([-1, 0, -2], [2, 40, 0], 'dead_wood');
      b.part('board').box([-10, 16, 0], [11, 26, 1], 'old_planks').box([-7, 20, 1], [-2, 22, 2], '#7A1E1A').box([3, 20, 1], [8, 22, 2], '#7A1E1A');
      b.part('skull').box([-3, 36, -3], [4, 43, 4], 'bone').box([-2, 34, 0], [3, 36, 4], 'bone').box([-2, 38, 3], [0, 40, 5], '#26262B').box([1, 38, 3], [3, 40, 5], '#26262B');
    } else {
      b.part('post').box([-2, 0, -2], [2, 46, 2], post).box([-3, 46, -3], [3, 47, 3], 'dark_oak_beam').ellipsoid([0, 0, 0], [6, 3, 6], 'cobblestone').carve([-9, -5, -9], [9, 0, 9]);
      b.part('arrows');
      for (let i = 0; i < p.arrows; i++) {
        const y = 37 - i * 8, s = i % 2 ? -1 : 1, z = i % 2 ? -3 : 2, l = ctx.rng.int(13, 16);
        b.extrude('z', [[-6 * s, y], [l * s, y], [(l + 4) * s, y + 3], [l * s, y + 6], [-6 * s, y + 6]], z, z + 1, i % 2 ? 'oak_boards' : 'birch_planks');
        b.box([Math.min(0, s * (l - 3)), y + 3, i % 2 ? z - 1 : z + 1], [Math.max(0, s * (l - 3)), y + 4, i % 2 ? z : z + 2], '#4A3222');
      }
    }
    return b.anchor('read', 'interact', [0, 0, 16], 180).done();
  },
});

export const benchProp = defineModel({
  id: 'bench', name: 'Bench', category: 'prop',
  description: 'Outdoor seat along X facing +Z: wooden with backrest, split log or stone. Has `seat` anchors.',
  tags: ['seat', 'park', 'square', 'garden', 'camp'],
  params: {
    style: { type: 'enum', default: 'wood', options: ['wood', 'log', 'stone', 'plain'], description: 'plain = without backrest' },
    width: { type: 'number', default: 1.6, min: 0.8, max: 3, description: 'Width in metres' },
  },
  presets: { camp: { description: 'Log seat', params: { style: 'log' } }, temple: { description: 'Stone bench', params: { style: 'stone' } } },
  footprint: (p) => ({ width: p.width, depth: 0.7, height: 0.95 }),
  build(p) {
    const b = new BlueprintBuilder(0.05, 'Bench'), a = Math.floor(b.v(p.width) / 2);
    if (p.style === 'log') b.part('seat').cylinder([-a, 4, -0.5], 2 * a, 4.6, 'oak_bark', { axis: 'x' }).box([-a, 7, -5], [a, 10, 6], 'oak_planks', { mode: 'carve' }).box([-a, 6, -4], [a, 7, 3], 'oak_planks').cylinder([-a, 4, -0.5], 1, 3.6, '#C9A063', { axis: 'x', mode: 'paint' }).cylinder([a - 1, 4, -0.5], 1, 3.6, '#C9A063', { axis: 'x', mode: 'paint' });
    else if (p.style === 'stone') b.part('legs').box([a - 7, 0, -4], [a - 2, 7, 4], 'stone_bricks', { mirror: 'x' }).part('seat').box([-a, 7, -6], [a, 10, 6], 'limestone');
    else {
      const back = p.style === 'wood';
      b.part('legs').box([a - 4, 0, -5], [a - 2, 8, 5], 'dark_oak_beam', { mirror: 'x' });
      b.part('seat').box([-a, 8, -6], [a, 9, -2], 'oak_boards').box([-a, 8, -1], [a, 9, 2], 'oak_boards').box([-a, 8, 3], [a, 9, 6], 'oak_boards');
      if (back) b.part('back').box([a - 4, 8, -7], [a - 2, 18, -6], 'dark_oak_beam', { mirror: 'x' }).box([-a, 11, -6], [a, 14, -5], 'oak_boards').box([-a, 15, -6], [a, 18, -5], 'oak_boards');
    }
    b.anchor('seat-left', 'seat', [-Math.round(a / 2), 9, 0], 0).anchor('seat-right', 'seat', [Math.round(a / 2), 9, 0], 0);
    return b.done();
  },
});

export const bannerProp = defineModel({
  id: 'banner', name: 'Banner', category: 'prop',
  description: 'Coloured cloth with an emblem: vertical banner on a pole, waving flag, or hanging against a wall (style wall, back at -Z). Shows who owns a place.',
  tags: ['flag', 'heraldry', 'castle', 'owner', 'war'],
  params: {
    color: { type: 'texture', default: 'cloth_red', description: 'Cloth texture or #RRGGBB: the owner colour' },
    emblem: { type: 'enum', default: 'cross', options: ['none', 'cross', 'sun', 'crown', 'skull', 'stripe'], description: 'Emblem' },
    emblemColor: { type: 'texture', default: 'gold', description: 'Emblem colour' },
    style: { type: 'enum', default: 'pole', options: ['pole', 'flag', 'wall'], description: 'pole = vertical banner, flag = waving sideways to +X, wall = hung on a wall' },
    height: { type: 'number', default: 3.4, min: 1.2, max: 8, description: 'Total height in metres' },
  },
  presets: { bandit: { description: 'Black flag with skull', params: { color: 'cloth_black', emblem: 'skull', emblemColor: 'bone' } }, flag: { description: 'Tall waving flag', params: { style: 'flag', height: 5 } }, wall: { description: 'Wall hanging', params: { style: 'wall', height: 2.2 } } },
  footprint: (p) => ({ width: p.style === 'flag' ? 3.6 : 1.1, depth: p.style === 'wall' ? 0.3 : 0.5, height: p.height }),
  build(p) {
    const b = new BlueprintBuilder(0.05, 'Banner'), h = b.v(p.height);
    const emblem = (cx: number, cy: number, z: number): void => {
      const e = (x: number, y: number, w: number, k: number): void => { b.box([cx + x, cy + y, z], [cx + x + w, cy + y + k, z + 1], p.emblemColor, { mode: 'paint' }); };
      b.part('emblem');
      if (p.emblem === 'cross') { e(-1, -6, 2, 11); e(-4, 0, 8, 2); }
      else if (p.emblem === 'sun') { e(-2, -3, 4, 6); e(-3, -2, 6, 4); e(-1, -6, 2, 2); e(-1, 4, 2, 2); e(-6, -1, 2, 2); e(4, -1, 2, 2); }
      else if (p.emblem === 'crown') { e(-5, -4, 10, 3); e(-5, -1, 2, 4); e(-1, -1, 2, 5); e(3, -1, 2, 4); }
      else if (p.emblem === 'skull') { e(-4, -1, 8, 6); e(-2, -4, 4, 3); b.box([cx - 3, cy, z], [cx - 1, cy + 2, z + 1], p.color, { mode: 'paint' }).box([cx + 1, cy, z], [cx + 3, cy + 2, z + 1], p.color, { mode: 'paint' }).box([cx, cy - 4, z], [cx + 1, cy - 2, z + 1], p.color, { mode: 'paint' }); }
      else if (p.emblem === 'stripe') e(-3, -12, 6, 24);
    };
    if (p.style === 'flag') {
      b.part('pole').box([-1, 0, -1], [1, h, 1], 'oak_beam').box([-2, h, -2], [2, h + 2, 2], 'gold').box([-3, 0, -3], [3, 3, 3], 'cobblestone');
      b.part('cloth');
      const top = h - 2, hh = Math.min(20, Math.round(h * 0.32));
      for (let i = 0; i < 8; i++) { const z = [0, 1, 1, 0, -1, -1, 0, 1][i]!, d = i > 6 ? 3 : 0; b.box([1 + i * 4, top - hh + Math.round(i * 0.4) + d, z], [5 + i * 4, top - Math.round(i * 0.3) - d, z + 1], p.color, { motion: { kind: 'flag' } }); }
      if (p.emblem !== 'none') for (let z = -1; z <= 1; z++) emblem(15, top - Math.round(hh / 2), z);
    } else {
      const wall = p.style === 'wall', z = wall ? 0 : 1, bottom = wall ? 4 : Math.max(8, Math.round(h * 0.35)), top = h - 3;
      b.part('pole');
      if (!wall) b.box([-1, 0, -1], [1, h, 1], 'oak_beam').box([-3, 0, -3], [3, 2, 3], 'cobblestone').box([-2, h, -2], [2, h + 2, 2], 'gold');
      b.box([-10, top, z - 1], [10, top + 1, z + 1], 'dark_oak_beam').box([9, top - 1, z - 1], [10, top + 2, z + 1], 'gold', { mirror: 'x' });
      b.part('cloth').box([-8, bottom + 5, z], [8, top, z + 1], p.color, { motion: { kind: 'hang' } }).extrude('z', [[-8, bottom + 5], [8, bottom + 5], [8, bottom], [0, bottom + 5], [-8, bottom]], z, z + 1, p.color, { motion: { kind: 'hang' } });
      b.box([-8, bottom, z], [-7, top, z + 1], p.emblemColor, { mode: 'paint', mirror: 'x' });
      if (p.emblem !== 'none') emblem(0, Math.round((top + bottom + 5) / 2), z);
    }
    return b.done();
  },
});

export const marketStallProp = defineModel({
  id: 'market-stall', name: 'Market stall', category: 'prop',
  description: 'Stall with a striped awning and visible goods on a sloped counter facing the customer (+Z). The merchant stands behind it.',
  tags: ['market', 'shop', 'merchant', 'city', 'trade'],
  params: {
    goods: { type: 'enum', default: 'apples', options: GOODS, description: 'Goods for sale' },
    awning: { type: 'texture', default: 'striped_red', description: 'Awning cloth: striped_red, striped_blue, striped_green, striped_yellow or any texture' },
    width: { type: 'number', default: 2.6, min: 1.6, max: 5, description: 'Width in metres' },
    abandoned: { type: 'boolean', default: false, description: 'Without goods, torn awning' },
  },
  presets: { fish: { description: 'Fishmonger', params: { goods: 'fish', awning: 'striped_blue' } }, cloth: { description: 'Cloth merchant', params: { goods: 'cloth', awning: 'striped_yellow', width: 3.2 } }, alchemist: { description: 'Potions', params: { goods: 'potions', awning: 'cloth_purple' } }, vegetables: { description: 'Greengrocer', params: { goods: 'vegetables', awning: 'striped_green' } } },
  footprint: (p) => ({ width: p.width + 0.3, depth: 2.3, height: 2.7 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Market stall'), a = Math.floor(b.v(p.width) / 2);
    b.part('posts').box([a - 2, 0, 15], [a, 42, 17], 'oak_beam', { mirror: 'x' }).box([a - 2, 0, -17], [a, 50, -15], 'oak_beam', { mirror: 'x' });
    b.part('counter').box([-a, 0, 6], [a, 14, 7], 'oak_planks').box([-a, 0, -4], [1 - a, 14, 7], 'oak_planks', { mirror: 'x' }).box([-a, 14, -5], [a, 16, 14], 'oak_boards').box([-a, 16, 13], [a, 18, 14], 'dark_oak_beam').box([-a, 0, 13], [2 - a, 14, 14], 'dark_oak_beam', { mirror: 'x' });
    // mapping topRotated makes the stripes run from back to front
    const cloth = { ...(typeof p.awning === 'string' ? { id: p.awning } : p.awning), mapping: 'topRotated' as const };
    b.part('awning');
    for (let i = 0; i < 9; i++) { const y = 50 - i, z = -20 + i * 5; if (p.abandoned && i > 3 && i < 7) b.box([-a - 2, y, z], [0, y + 1, z + 5], cloth); else b.box([-a - 2, y, z], [a + 2, y + 1, z + 5], cloth); }
    b.box([-a - 2, 39, 24], [a + 2, 43, 25], cloth).box([-a - 1, 38, 24], [-a + 1, 39, 25], cloth, { repeat: { count: Math.floor((2 * a + 3) / 4), step: [4, 0, 0] } });
    if (!p.abandoned) {
      b.part('goods');
      const bins = Math.max(2, Math.round((2 * a) / 17)), w = Math.floor((2 * a - 2) / bins);
      for (let i = 0; i < bins; i++) { const x = 1 - a + i * w; b.box([x, 16, -3], [x + w - 1, 19, 13], 'birch_planks').carve([x + 1, 17, -2], [x + w - 2, 19, 12]).box([x + 1, 16, -2], [x + w - 2, 17, 12], 'dark_oak_boards'); pile(b, ctx.rng, p.goods as Goods, [x + 1, -2], [x + w - 2, 12], 17, 1); }
      b.part('stock').box([a - 13, 0, -14], [a - 3, 9, -6], 'oak_boards').cylinder([10 - a, 0, -10], 12, 5, 'oak_boards').cylinder([10 - a, 3, -10], 1, 7, 'dark_iron', { mode: 'paint' });
    }
    return b.anchor('merchant', 'work', [0, 0, -10], 0).anchor('customer', 'interact', [0, 0, 22], 180).done();
  },
});
