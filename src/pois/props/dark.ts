import { BlueprintBuilder } from './prop-builder.js';
import { defineModel } from '../../core/registry.js';
import { flame, rubble, vault } from './util.js';

export const magicPortalProp = defineModel({
  id: 'magic-portal', name: 'Magic portal', category: 'prop',
  description: 'Stone arch or ring with a glowing surface and runes, crossed along Z. Inactive leaves the frame empty.',
  tags: ['magic', 'portal', 'teleport', 'quest', 'dungeon'],
  params: {
    height: { type: 'number', default: 3.6, min: 2.4, max: 7, description: 'Total height in metres' },
    style: { type: 'enum', default: 'arch', options: ['arch', 'ring'], description: 'Shape of the frame' },
    energy: { type: 'texture', default: 'magic_glow', description: 'Surface texture: magic_glow, crystal_green, lava...' },
    stone: { type: 'texture', default: 'dark_stone_bricks', description: 'Frame texture' },
    active: { type: 'boolean', default: true, description: 'Open portal' },
  },
  presets: { inferno: { description: 'Lava gate', params: { energy: 'lava', stone: 'obsidian' } }, forest: { description: 'Green elven ring', params: { style: 'ring', energy: 'crystal_green', stone: 'mossy_stone_bricks' } }, dead: { description: 'Inactive', params: { active: false, stone: 'mossy_stone_bricks' } } },
  footprint: (p) => ({ width: p.height * 0.95 + 0.8, depth: 1.8, height: p.height + 0.3 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Portal'), h = b.v(p.height), step = 2;
    if (p.style === 'ring') {
      const r = Math.round((h - step) / 2), y = step + r - 1;
      b.part('energy'); if (p.active) b.cylinder([-0.5, y, 0], 1, r - 2, p.energy, { axis: 'z', glow: true });
      b.part('frame').cylinder([-0.5, y, -2], 4, r, p.stone, { axis: 'z', hollow: 3.4 });
      if (p.active) { b.part('runes'); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39, x = Math.round(Math.cos(a) * (r - 1.5) - 0.5), v = Math.round(y + Math.sin(a) * (r - 1.5)); b.box([x, v, 1], [x + 1, v + 2, 2], p.energy, { glow: true, mode: 'paint' }); } }
      b.part('steps').box([-r + 2, 0, -8], [r - 2, 1, 8], p.stone).box([-r + 4, 1, -5], [r - 4, step + 1, 5], p.stone, { mode: 'fill' });
      return b.anchor('portal', 'door', [0, step, 4], 0).done();
    }
    const a = Math.round(h * 0.42), w = 5, spring = h - a;
    b.part('energy'); if (p.active) b.box([-a + w, 0, 0], [a - w, spring, 1], p.energy, { glow: true }).extrude('z', vault(0, spring, a - w, a - w, a - w), 0, 1, p.energy, { glow: true });
    b.part('frame').box([a - w, 0, -3], [a, spring, 3], p.stone, { mirror: 'x' }).extrude('z', vault(0, spring, a, w), -3, 3, p.stone);
    b.part('details').box([a - w - 1, 0, -5], [a + 2, 4, 5], p.stone, { mirror: 'x' }).box([a - w - 1, spring - 1, -4], [a + 1, spring + 1, 4], 'stone', { mirror: 'x' }).box([-2, h - 5, -4], [2, h + 1, 4], 'stone');
    if (p.active) { b.part('runes').box([-1, h - 3, 4], [1, h - 1, 5], p.energy, { glow: true }); for (let y = 6; y < spring - 3; y += 5) b.box([a - 3, y, 3], [a - 2, y + 3, 4], p.energy, { glow: true, mirror: 'x' }); }
    b.part('steps').box([-a + w, 0, 1], [a - w, 1, 8], p.stone).box([-a + w, 0, -8], [a - w, 1, 0], p.stone);
    return b.anchor('portal', 'door', [0, 1, 6], 0).done();
  },
});

export const cageProp = defineModel({
  id: 'cage', name: 'Cage', category: 'prop',
  description: 'Iron-barred prison cage standing on the ground or hanging from a post, door facing +Z, optionally with a skeleton.',
  tags: ['prison', 'bandit', 'dungeon', 'rescue', 'captive'],
  params: { style: { type: 'enum', default: 'ground', options: ['ground', 'hanging'], description: 'Large cage on the ground or small hanging one' }, open: { type: 'boolean', default: false, description: 'Door open' }, bones: { type: 'boolean', default: false, description: 'Skeleton inside' } },
  presets: { gibbet: { description: 'Hanging cage with bones', params: { style: 'hanging', bones: true } } },
  footprint: (p) => (p.style === 'hanging' ? { width: 2.2, depth: 1.1, height: 3.6 } : { width: 1.9, depth: p.open ? 2.8 : 1.9, height: 2.1 }),
  build(p) {
    const b = new BlueprintBuilder(0.05, 'Cage'), hang = p.style === 'hanging', a = hang ? 7 : 17, y = hang ? 22 : 0, h = hang ? 26 : 38, cx = hang ? 10 : 0;
    if (hang) b.part('post').box([-20, 0, -2], [-16, 70, 2], 'oak_beam').box([-16, 64, -2], [14, 67, 2], 'oak_beam').line([-16, 52, 0], [-5, 64, 0], 1, 1, 'oak_beam').box([10, y + h, 0], [11, 64, 1], 'dark_iron');
    b.part('base').box([cx - a, y, -a], [cx + a, y + 2, a], hang ? 'dark_iron' : 'old_planks').box([cx - a, y + h - 2, -a], [cx + a, y + h, a], hang ? 'dark_iron' : 'dark_oak_planks');
    b.part('bars');
    const n = Math.floor((2 * a - 1) / 4) + 1;
    for (const z of [-a, a - 1]) b.box([cx - a, y + 2, z], [cx - a + 1, y + h - 2, z + 1], 'rusty_iron', { repeat: { count: n, step: [4, 0, 0] } });
    for (const x of [-a, a - 1]) b.box([cx + x, y + 2, -a], [cx + x + 1, y + h - 2, 1 - a], 'rusty_iron', { repeat: { count: n, step: [0, 0, 4] } });
    b.box([cx + a - 1, y + 2, a - 1], [cx + a, y + h - 2, a], 'rusty_iron').box([cx - a, y + Math.round(h / 2), -a], [cx + a, y + Math.round(h / 2) + 1, a], 'dark_iron').carve([cx - a + 1, y + Math.round(h / 2), 1 - a], [cx + a - 1, y + Math.round(h / 2) + 1, a - 1]);
    if (!hang) {
      if (p.open) b.part('door').carve([-7, 2, a - 1], [8, 30, a]).box([-8, 2, a], [-7, 30, a + 15], 'rusty_iron', {}).carve([-8, 4, a + 2], [-7, 28, a + 4], { repeat: { count: 4, step: [0, 0, 3] } });
      else b.part('door').box([-8, 2, a - 1], [-7, 30, a + 1], 'dark_iron').box([8, 2, a - 1], [9, 30, a + 1], 'dark_iron').box([-8, 29, a - 1], [9, 30, a + 1], 'dark_iron').box([6, 13, a], [10, 18, a + 2], 'bronze');
      b.part('straw').box([-13, 2, -13], [8, 3, 3], 'hay');
    }
    if (p.bones) b.part('bones').box([cx - 2, y + 3, -4], [cx + 2, y + 11, -2], 'bone').box([cx - 3, y + 11, -5], [cx + 3, y + 17, 1], 'bone').box([cx - 2, y + 13, 1], [cx - 1, y + 15, 2], '#26262B').box([cx + 1, y + 13, 1], [cx + 2, y + 15, 2], '#26262B').box([cx + 2, y + 2, -3], [cx + 4, y + 4, 5], 'bone').box([cx - 4, y + 2, -3], [cx - 2, y + 4, 5], 'bone');
    return b.anchor('captive', 'spawn', [cx, y + 3, 0], 0).done();
  },
});

export const trapProp = defineModel({
  id: 'trap', name: 'Trap', category: 'prop',
  description: 'Bear trap, spiked pit covered with branches, spike plate for dungeons, or a rope snare.',
  tags: ['trap', 'hunting', 'dungeon', 'danger'],
  params: { style: { type: 'enum', default: 'bear', options: ['bear', 'pit', 'spikes', 'snare'], description: 'Kind of trap' }, size: { type: 'number', default: 1.2, min: 0.6, max: 4, description: 'Width in metres' } },
  presets: { pit: { description: 'Half-covered pit', params: { style: 'pit', size: 2.4 } }, spikes: { description: 'Dungeon spikes', params: { style: 'spikes', size: 1.8 } } },
  footprint: (p) => ({ width: p.size + (p.style === 'snare' ? 0.6 : 0.1), depth: p.size, height: p.style === 'snare' ? 2 : 0.6 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Trap'), a = Math.floor(b.v(p.size) / 2), rng = ctx.rng;
    if (p.style === 'bear') {
      b.part('jaws').cylinder([-0.5, 0, -0.5], 2, a * 0.8, 'rusty_iron', { hollow: 1.4 }).cylinder([-0.5, 0, -0.5], 1, a * 0.3, 'dark_iron').box([-a, 0, -1], [a, 1, 1], 'dark_iron');
      for (let i = 0; i < 14; i++) { const q = (i / 14) * Math.PI * 2, x = Math.round(Math.cos(q) * a * 0.75 - 0.5), z = Math.round(Math.sin(q) * a * 0.75 - 0.5); b.box([x, 2, z], [x + 1, 4 + (i % 2), z + 1], 'iron'); }
      b.part('chain').box([-2, 0, -a], [-1, 1, -Math.round(a * 0.8)], 'iron');
    } else if (p.style === 'pit') {
      b.part('edge').box([-a, 0, -a], [a, 2, a], 'dirt', { hollow: 0 }).box([3 - a, 0, 3 - a], [a - 3, 2, a - 3], '#1C1510');
      b.part('spikes'); for (let x = 7 - a; x < a - 6; x += 7) for (let z = 7 - a; z < a - 6; z += 7) b.cylinder([x, 1, z], 5, 1.4, 'oak_beam', { radiusTop: 0.4 });
      b.part('cover'); for (let i = 0; i < a * 0.5; i++) { const x = rng.int(-a, -2); b.line([x, 3, rng.int(-a, 0)], [x + rng.int(4, 9), 3, rng.int(0, a - 1)], 0.5, 0.5, rng.pick(['oak_bark', 'dead_wood'])); }
      b.ellipsoid([-Math.round(a * 0.5), 3, -2], [a * 0.42, 1.2, a * 0.6], 'forest_floor', { noise: 0.9 });
    } else if (p.style === 'spikes') {
      b.part('plate').box([-a, 0, -a], [a, 1, a], 'dark_iron').box([-a, 0, -a], [a, 2, a], 'dark_stone', { hollow: 0 }).box([2 - a, 1, 2 - a], [a - 2, 2, a - 2], '#23252A');
      const n = Math.max(1, Math.floor((2 * a - 6) / 6) + 1); b.part('spikes');
      for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) b.cylinder([4 - a + i * 6, 2, 4 - a + k * 6], 8, 1.3, 'iron', { radiusTop: 0.4 });
    } else {
      b.part('snare').line([-a - 5, 0, 0], [-a + 2, 34, 0], 1.4, 0.8, 'oak_bark').line([-a + 2, 34, 0], [4, 38, 0], 0.8, 0.5, 'oak_bark').box([4, 8, 0], [5, 38, 1], 'hay').cylinder([4, 4, 0], 1, 5, 'hay', { axis: 'z', hollow: 1.2 }).ellipsoid([4, 0, 0], [6, 1.5, 6], 'forest_floor').box([4, 1, 0], [6, 3, 2], '#C94A2F');
    }
    return b.anchor('trigger', 'interact', [0, 0, 0]).done();
  },
});

export const gallowsProp = defineModel({
  id: 'gallows', name: 'Gallows', category: 'prop',
  description: 'Wooden platform with stairs, a beam and a noose; or stocks (pillory). Grim landmark for squares, fortresses and crossroads.',
  tags: ['justice', 'execution', 'grim', 'square', 'prison'],
  params: { style: { type: 'enum', default: 'gallows', options: ['gallows', 'stocks'], description: 'Gallows or pillory' } },
  presets: { stocks: { description: 'Pillory', params: { style: 'stocks' } } },
  footprint: (p) => (p.style === 'stocks' ? { width: 1.8, depth: 1.4, height: 1.7 } : { width: 3.4, depth: 4, height: 4.4 }),
  build(p) {
    if (p.style === 'stocks') {
      const b = new BlueprintBuilder(0.05, 'Stocks');
      return b.part('platform').box([-17, 0, -12], [17, 4, 12], 'oak_planks').part('posts').box([13, 4, -2], [16, 32, 2], 'dark_oak_beam', { mirror: 'x' }).part('board').box([-13, 20, -1], [13, 31, 1], 'oak_boards').cylinder([0, 25, -1], 2, 3, 'oak_boards', { axis: 'z', mode: 'carve' }).cylinder([8, 25, -1], 2, 1.6, 'oak_boards', { axis: 'z', mode: 'carve' }).cylinder([-8, 25, -1], 2, 1.6, 'oak_boards', { axis: 'z', mode: 'carve' }).box([-13, 25, 1], [-11, 27, 2], 'dark_iron').box([11, 25, 1], [13, 27, 2], 'dark_iron').anchor('captive', 'interact', [0, 4, -8], 0).done();
    }
    const b = new BlueprintBuilder(0.1, 'Gallows');
    b.part('platform').box([-16, 11, -18], [16, 13, 8], 'oak_floor').box([13, 0, 5], [15, 11, 7], 'oak_beam', { mirror: 'x' }).box([13, 0, -17], [15, 11, -15], 'oak_beam', { mirror: 'x' }).line([13, 1, 6], [-13, 10, 6], 0.8, 0.8, 'oak_beam');
    b.part('stairs').extrude('x', [[8, 13], [19, 1], [19, 0], [17, 0], [8, 10]], -14, -4, 'oak_boards');
    b.part('beam').box([-11, 13, -9], [-8, 42, -6], 'dark_oak_beam').box([-11, 39, -9], [11, 42, -6], 'dark_oak_beam').line([-8, 30, -8], [0, 39, -8], 1, 1, 'dark_oak_beam');
    b.part('noose').box([5, 30, -8], [6, 39, -7], 'hay').cylinder([5, 27, -8], 1, 2.6, 'hay', { axis: 'z', hollow: 1.2 });
    b.part('trapdoor').box([2, 12, -11], [9, 13, -4], 'dark_oak_boards', { mode: 'paint' });
    return b.anchor('platform', 'interact', [5, 13, -4], 0).done();
  },
});

export const totemProp = defineModel({
  id: 'totem', name: 'Totem', category: 'prop',
  description: 'Carved wooden pole of stacked painted faces with wings, or a skull totem of goblins and cultists.',
  tags: ['tribal', 'ritual', 'jungle', 'goblin', 'magic'],
  params: { style: { type: 'enum', default: 'carved', options: ['carved', 'skulls'], description: 'Painted faces or skulls on a stake' }, faces: { type: 'int', default: 3, min: 1, max: 5, description: 'Number of faces or skulls' } },
  presets: { skulls: { description: 'Skull totem', params: { style: 'skulls' } } },
  footprint: (p) => ({ width: p.style === 'carved' ? 2.4 : 1.4, depth: 1, height: p.faces * 0.8 + 0.6 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Totem'), rng = ctx.rng;
    if (p.style === 'skulls') {
      const h = p.faces * 13 + 10; b.part('stake').box([-1, 0, -1], [1, h, 1], 'dead_wood').box([-12, h - 14, -1], [12, h - 12, 1], 'dead_wood'); b.part('skulls');
      for (let i = 0; i < p.faces; i++) { const x = i === 1 ? -10 : i === 2 ? 10 : 0, y = i === 0 ? h - 2 : i < 3 ? h - 21 : h - 14 - (i - 2) * 11; b.box([x - 3, y + 2, -3], [x + 3, y + 8, 4], 'bone').box([x - 2, y, 0], [x + 2, y + 2, 4], 'bone').box([x - 2, y + 4, 3], [x, y + 6, 5], '#B03737', { glow: true }).box([x + 1, y + 4, 3], [x + 2, y + 6, 5], '#B03737', { glow: true }).box([x + 3, y + 7, 0], [x + 5, y + 11, 2], 'bone'); }
      b.part('cloth').box([-9, h - 24, 1], [-5, h - 12, 2], 'cloth_red').box([4, h - 28, 1], [8, h - 12, 2], 'cloth_red');
      return b.done();
    }
    b.part('base').box([-9, 0, -9], [9, 2, 9], 'cobblestone');
    const paints = rng.shuffle(['cloth_red', 'cloth_blue', 'cloth_yellow', 'cloth_green', 'cloth_purple']);
    for (let i = 0; i < p.faces; i++) {
      const y = 2 + i * 16, w = i % 2 ? 6 : 7, c = paints[i]!; b.part(`face-${i + 1}`).box([-w, y, -w], [w, y + 16, w], i % 2 ? 'oak_beam' : 'pine_bark').box([-w, y + 14, -w], [w, y + 16, w], c).box([2, y + 9, w], [5, y + 12, w + 1], 'cloth_white', { mirror: 'x' }).box([3, y + 9, w + 1], [4, y + 11, w + 2], 'cloth_black', { mirror: 'x' }).box([1, y + 12, w], [6, y + 13, w + 2], c, { mirror: 'x' });
      if (i % 2) b.box([-1, y + 5, w], [1, y + 9, w + 4], 'cloth_yellow').box([-3, y + 2, w], [3, y + 4, w + 1], 'cloth_red'); else b.box([-2, y + 6, w], [2, y + 9, w + 2], c).box([-5, y + 2, w], [5, y + 5, w + 1], 'cloth_black').box([-4, y + 3, w + 1], [-2, y + 5, w + 2], 'bone').box([2, y + 3, w + 1], [4, y + 5, w + 2], 'bone');
      if (i === p.faces - 1) b.part('wings').extrude('z', [[6, y + 6], [20, y + 10], [23, y + 16], [6, y + 13]], -1, 1, 'oak_boards', { mirror: 'x' }).extrude('z', [[12, y + 7], [20, y + 10], [23, y + 16], [16, y + 15]], -1, 1, c, { mirror: 'x', mode: 'paint' }).box([-4, y + 16, -2], [4, y + 20, 2], c);
    }
    return b.done();
  },
});

export const shrineProp = defineModel({
  id: 'shrine', name: 'Shrine', category: 'prop',
  description: 'Roadside shrine: roofed niche with a small figure and candles, an open-air altar stone, or an oriental style gate altar. Offering point.',
  tags: ['religion', 'road', 'altar', 'holy', 'sanctuary'],
  params: { style: { type: 'enum', default: 'niche', options: ['niche', 'altar', 'dark'], description: 'niche = roofed, altar = stone table with cloth, dark = blood altar with skulls' }, candles: { type: 'boolean', default: true, description: 'Lit candles' }, stone: { type: 'texture', default: 'stone_bricks', description: 'Stone texture' } },
  presets: { dark: { description: 'Cult altar', params: { style: 'dark', stone: 'obsidian' } }, altar: { description: 'Open-air altar', params: { style: 'altar', stone: 'limestone' } } },
  footprint: () => ({ width: 2.2, depth: 1.8, height: 2.6 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Shrine'), candle = (x: number, y: number, z: number, h: number): void => { b.box([x, y, z], [x + 2, y + h, z + 2], p.style === 'dark' ? '#5A1E1E' : 'cloth_white'); if (p.candles) b.box([x, y + h, z], [x + 1, y + h + 2, z + 1], '#FFC23A', { glow: true }); };
    if (p.style === 'niche') {
      b.part('base').box([-16, 0, -14], [16, 4, 16], 'cobblestone').box([-12, 4, -11], [12, 20, 9], p.stone);
      b.part('niche').box([-12, 20, -11], [12, 40, 7], p.stone).carve([-8, 21, -6], [8, 35, 8]).cylinder([-0.5, 34, -6], 14, 7.5, p.stone, { axis: 'z', mode: 'carve' });
      b.part('roof').roof('gable', [-16, -14], [16, 11], 40, 11, 'wood_shingles', { ridge: 'z', thickness: 3, gableTex: p.stone });
      b.part('figure').cylinder([-0.5, 20, -2], 10, 3.6, 'marble', { radiusTop: 2 }).box([-2, 30, -4], [2, 34, 0], 'marble').cylinder([-0.5, 32, -5], 1, 4, 'gold', { axis: 'z', hollow: 1.2 });
      b.part('candles'); candle(-7, 20, 4, 3); candle(5, 20, 4, 4); candle(-10, 4, 11, 4); candle(7, 4, 12, 3); b.box([-3, 4, 11], [3, 6, 14], '#D8425A').box([-1, 6, 12], [1, 7, 13], '#F0E4F2');
    } else {
      const dark = p.style === 'dark';
      b.part('base').box([-20, 0, -16], [20, 3, 16], p.stone).box([-17, 3, -12], [17, 6, 12], p.stone);
      b.part('altar').box([-12, 6, -6], [12, 19, 6], p.stone).box([-15, 19, -8], [15, 22, 8], dark ? 'black_marble' : 'stone');
      b.part('cloth').box([-5, 22, -8], [5, 23, 8], dark ? 'cloth_red' : 'cloth_white').box([-5, 12, 8], [5, 23, 9], dark ? 'cloth_red' : 'cloth_white').box([-1, 14, 9], [1, 21, 10], 'gold').box([-3, 17, 9], [3, 19, 10], 'gold');
      if (dark) { b.part('skulls'); for (const x of [-12, 9]) b.box([x, 22, -2], [x + 5, 27, 4], 'bone').box([x + 1, 24, 4], [x + 2, 26, 5], '#26262B').box([x + 3, 24, 4], [x + 4, 26, 5], '#26262B'); b.box([-2, 23, -2], [2, 24, 3], '#7A1414'); flame(b.part('flame'), [-18, 6, -10], 2.4, 9); flame(b, [17, 6, -10], 2.4, 9); }
      else b.part('bowl').cylinder([-0.5, 23, -1], 4, 2.4, 'bronze', { radiusTop: 4 });
      b.part('candles'); candle(-13, 22, dark ? 5 : -4, 5); candle(11, 22, dark ? 5 : -4, 4); candle(-18, 3, 9, 3); candle(15, 3, 10, 5);
      if (dark) rubble(b.part('stones'), ctx.rng, 3, 21, 17, 4, p.stone);
    }
    return b.anchor('offering', 'interact', [0, 0, 24], 180).done();
  },
});

export const bonesProp = defineModel({
  id: 'skeleton-remains', name: 'Skeleton remains', category: 'prop',
  description: 'Human skeleton lying on the ground, a heap of skulls, or the giant ribcage of a beast. Tells that something died here.',
  tags: ['bones', 'death', 'dungeon', 'desert', 'monster'],
  params: { style: { type: 'enum', default: 'human', options: ['human', 'heap', 'beast'], description: 'What remains' } },
  presets: { beast: { description: 'Giant ribcage to walk through', params: { style: 'beast' } } },
  footprint: (p) => (p.style === 'beast' ? { width: 3.4, depth: 7, height: 2.4 } : { width: 1.3, depth: 1.9, height: 0.7 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(p.style === 'beast' ? 0.1 : 0.05, 'Bones'), t = 'bone', skull = (x: number, y: number, z: number): void => { b.box([x - 3, y, z - 3], [x + 3, y + 5, z + 3], t).box([x - 2, y + 2, z + 3], [x - 1, y + 4, z + 4], '#26262B').box([x + 1, y + 2, z + 3], [x + 2, y + 4, z + 4], '#26262B'); };
    if (p.style === 'human') {
      b.part('skull'); skull(1, 0, -14); b.part('body').box([-1, 0, -10], [1, 2, 4], t);
      for (const z of [-8, -5, -2]) b.box([-5, 1, z], [5, 2, z + 1], t).box([4, 0, z], [5, 2, z + 1], t, { mirror: 'x' });
      b.box([-4, 0, 3], [4, 2, 6], t).line([3, 0, 6], [5, 0, 17], 0.6, 0.6, t).line([-3, 0, 6], [-8, 0, 15], 0.6, 0.6, t).line([5, 0, -8], [11, 0, 0], 0.6, 0.6, t).line([-5, 0, -8], [-9, 0, -15], 0.6, 0.6, t);
      b.part('sword').box([9, 0, 2], [10, 1, 16], 'rusty_iron').box([7, 0, 4], [12, 1, 5], 'bronze');
    } else if (p.style === 'heap') {
      b.part('heap').ellipsoid([0, 0, 0], [9, 4, 9], t, { noise: 0.8 }).carve([-14, -9, -14], [14, 0, 14]); skull(-4, 1, 5); skull(4, 2, 3); skull(0, 4, -2); skull(-6, 1, -5); for (let i = 0; i < 6; i++) { const x = ctx.rng.int(-9, 5), z = ctx.rng.int(-10, 8); b.line([x, 1, z], [x + 7, ctx.rng.int(1, 4), z + ctx.rng.int(-4, 4)], 0.6, 0.6, t); }
    } else {
      b.part('spine').curve([[0, 1, -33], [0, 3, -20], [0, 19, -12], [0, 20, 8], [0, 9, 18]], 0.7, 1.6, t); b.part('ribs');
      for (let i = 0; i < 5; i++) { const z = -11 + i * 6, w = 9 + (i > 0 && i < 4 ? 3 : 0); b.curve([[0, 19, z], [w, 15, z], [w + 2, 7, z], [w - 3, 0, z + 1]], 1, 0.6, t, { mirror: 'x' }); }
      b.part('skull').box([-6, 1, 18], [6, 11, 30], t).box([-4, 0, 30], [4, 6, 34], t).box([2, 6, 28], [5, 9, 31], '#26262B', { mirror: 'x' }).line([5, 10, 20], [13, 15, 17], 1.4, 0.6, t, { mirror: 'x' }).box([-3, 1, 34], [3, 3, 35], '#CFC5AC');
    }
    return b.done();
  },
});
