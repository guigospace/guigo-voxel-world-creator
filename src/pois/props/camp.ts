import { BlueprintBuilder } from './prop-builder.js';
import { defineModel } from '../../core/registry.js';
import { flame } from './util.js';

export const campfireProp = defineModel({
  id: 'campfire', name: 'Campfire', category: 'prop',
  description: 'Ring of stones with burning logs that glow, optionally a cooking pot on a tripod or a roasting spit. Heart of any camp.',
  tags: ['fire', 'light', 'camp', 'cooking', 'night'],
  params: {
    lit: { type: 'boolean', default: true, description: 'Burning; false leaves cold ashes' },
    cooking: { type: 'enum', default: 'none', options: ['none', 'pot', 'spit'], description: 'What hangs over the fire' },
    radius: { type: 'number', default: 0.6, min: 0.4, max: 1.4, description: 'Radius of the stone ring in metres' },
  },
  presets: { cooking: { description: 'Pot on a tripod', params: { cooking: 'pot' } }, bonfire: { description: 'Big bonfire', params: { radius: 1.2 } }, cold: { description: 'Abandoned, put out', params: { lit: false } } },
  footprint: (p) => ({ width: Math.max(p.radius * 2 + 0.3, p.cooking === 'none' ? 0 : 1.9), depth: p.radius * 2 + 0.3, height: p.cooking === 'none' ? p.radius * 1.8 : 1.6 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Campfire'), r = b.v(p.radius), rng = ctx.rng, n = Math.round(r * 0.9);
    b.part('ashes').cylinder([0, 0, 0], 1, r - 1, 'ash');
    b.part('stones');
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, s = rng.int(3, 4), x = Math.round(Math.cos(a) * r - s / 2), z = Math.round(Math.sin(a) * r - s / 2); b.box([x, 0, z], [x + s, rng.int(2, 4), z + s], rng.pick(['stone', 'dark_stone', 'cobblestone'])); }
    b.part('logs');
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3, x = Math.cos(a) * r * 0.75, z = Math.sin(a) * r * 0.75; b.line([x, 1, z], [-x * 0.12, p.lit ? r * 0.75 : 2, -z * 0.12], 1.4, 1.1, p.lit ? 'oak_bark' : '#2E2826'); }
    if (p.lit) { b.part('embers').cylinder([0, 1, 0], 1, r * 0.6, 'ember', { mode: 'fill', glow: true }); flame(b.part('flame'), [0, 2, 0], r * 0.55, Math.round(r * 1.5)); b.cells([[2, Math.round(r * 1.6), -1], [-3, Math.round(r * 1.45), 2], [4, Math.round(r * 1.2), 3]], '#FFB23A', { glow: true }); }
    if (p.cooking === 'pot') b.part('pot').line([15, 0, -8], [0, 30, 0], 0.8, 0.8, 'oak_beam', { mirror: 'x' }).line([0, 0, 13], [0, 30, 0], 0.8, 0.8, 'oak_beam').box([0, 21, 0], [1, 30, 1], 'dark_iron').ellipsoid([0, 17, 0], [6, 5, 6], 'dark_iron').cylinder([0, 20, 0], 3, 6, 'dark_iron', { mode: 'carve' }).cylinder([0, 19, 0], 1, 5, '#8A5A2C').cylinder([0, 20, 0], 1, 6, 'dark_iron', { hollow: 1.2 }).cells([[2, 20, 1], [-2, 20, 2], [0, 20, -3]], '#D9772B');
    if (p.cooking === 'spit') b.part('spit').box([15, 0, 0], [17, 22, 2], 'oak_bark', { mirror: 'x' }).box([-19, 20, 0], [19, 21, 1], 'iron').ellipsoid([0, 20, 0], [9, 4.5, 4.5], '#9A5A30').ellipsoid([9, 21, 0], [3, 2.5, 2.5], '#8A4A26').box([-13, 19, 0], [-8, 21, 1], '#8A4A26');
    if (p.lit) b.anchor('fire', 'light', [0, r, 0]).anchor('smoke', 'smoke', [0, r * 2, 0]);
    return b.anchor('cook', 'work', [0, 0, r + 8], 180).done();
  },
});

export const tentProp = defineModel({
  id: 'tent', name: 'Tent', category: 'prop',
  description: 'Hollow tent open to +Z: A-frame, round bell, noble pavilion with stripes, hide tipi or a lean-to shelter. Has a `bed` anchor.',
  tags: ['camp', 'shelter', 'army', 'traveller', 'hunter', 'bandit'],
  params: {
    style: { type: 'enum', default: 'ridge', options: ['ridge', 'bell', 'pavilion', 'tipi', 'lean-to'], description: 'Shape of the tent' },
    width: { type: 'number', default: 2.8, min: 1.8, max: 7, description: 'Width in metres' },
    depth: { type: 'number', default: 3.2, min: 1.8, max: 8, description: 'Depth in metres (round tents use the smaller of width and depth)' },
    cloth: { type: 'texture', default: 'canvas', description: 'Main cloth' },
    trim: { type: 'texture', default: 'cloth_red', description: 'Edges and pennant: the owner colour' },
    collapsed: { type: 'boolean', default: false, description: 'Fallen and torn (ridge and lean-to)' },
  },
  presets: { army: { description: 'White bell tent', params: { style: 'bell', width: 3.6, depth: 3.6, cloth: 'cloth_white', trim: 'cloth_blue' } }, noble: { description: 'Striped pavilion', params: { style: 'pavilion', width: 4.4, depth: 4.4, cloth: 'striped_red', trim: 'gold' } }, hunter: { description: 'Hide tipi', params: { style: 'tipi', width: 3.2, depth: 3.2, cloth: 'leather', trim: 'bone' } }, abandoned: { description: 'Collapsed tent', params: { collapsed: true, cloth: { id: 'canvas', shade: 0.75 } } } },
  footprint: (p) => { const m = Math.min(p.width, p.depth), round = p.style === 'bell' || p.style === 'tipi'; return round ? { width: m, depth: m, height: m } : { width: p.width + 0.4, depth: p.depth + 0.4, height: p.width * 0.85 }; },
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Tent'), a = Math.floor(b.v(p.width) / 2), d = Math.floor(b.v(p.depth) / 2), r = Math.min(a, d) - 0.5;
    const flat = p.collapsed && (p.style === 'ridge' || p.style === 'lean-to');
    if (flat) {
      b.part('cloth').ellipsoid([-1, 0, 0], [a * 0.95, 4, d * 0.95], p.cloth, { noise: 0.9, noiseScale: 5 }).ellipsoid([-a * 0.4, 2, -d * 0.3], [a * 0.4, 5, d * 0.4], p.cloth, { noise: 0.8 }).carve([-a - 9, -9, -d - 9], [a + 9, 0, d + 9]);
      b.part('poles').box([-2, 0, -d + 1], [0, 9, 3 - d], 'oak_beam').line([a - 3, 1, d - 3], [-a * 0.3, 5, -2], 0.8, 0.8, 'oak_beam');
    } else if (p.style === 'ridge') {
      const h = Math.round(a * 1.35);
      b.part('floor').box([2 - a, 0, 1 - d], [a - 2, 1, d - 1], { id: 'leather', shade: 0.9 });
      b.part('cloth').roof('gable', [-a, -d], [a, d], 0, h, p.cloth, { ridge: 'z', thickness: 3 }).extrude('z', [[2 - a, 0], [a - 2, 0], [0, h - 1]], -d, 1 - d, p.cloth);
      b.part('front').extrude('z', [[2 - a, 0], [Math.round(-a * 0.35), 0], [0, h - 1]], d - 1, d, p.cloth).extrude('z', [[a - 2, 0], [Math.round(a * 0.55), 0], [0, h - 1]], d - 1, d, p.cloth);
      b.part('trim').box([-1, h - 1, -d - 1], [1, h, d + 1], 'oak_beam').box([-a, 0, -d], [a, 1, d], p.trim, { mode: 'paint' }).box([2 - a, 0, 1 - d], [a - 2, 1, d - 1], { id: 'leather', shade: 0.9 }, { mode: 'paint' }).box([-1, 0, d], [0, h, d + 1], 'oak_beam');
      b.part('bedroll').box([-a + 5, 1, 3 - d], [-a + 11, 3, Math.min(d - 3, 21 - d)], 'cloth_green').box([-a + 5, 1, 3 - d], [-a + 11, 4, 6 - d], 'cloth_white');
    } else if (p.style === 'lean-to') {
      const h = Math.round(p.depth * 6);
      b.part('frame').box([a - 2, 0, d - 3], [a, h, d - 1], 'oak_bark', { mirror: 'x' }).box([-a, h - 1, d - 3], [a, h + 1, d - 1], 'oak_bark');
      b.part('cloth').extrude('x', [[-d, 0], [2 - d, 0], [d, h], [d, h + 2], [d - 2, h + 1]], -a, a, p.cloth);
      b.part('bedroll').box([-7, 0, 5 - d], [9, 2, 11 - d], 'leather').box([-7, 1, 5 - d], [-4, 3, 11 - d], 'cloth_white');
    } else if (p.style === 'pavilion') {
      const h = 21, top = Math.round(Math.min(a, d) * 0.75);
      b.part('walls').box([1 - a, 0, 1 - d], [a - 1, h, d - 1], p.cloth, { hollow: 1 }).carve([2 - a, h - 1, 2 - d], [a - 2, h, d - 2]).carve([-6, 0, d - 2], [6, h - 2, d - 1]);
      b.part('roof').roof('pyramid', [-a - 1, -d - 1], [a + 1, d + 1], h, top, p.cloth, { thickness: 2 }).box([-a - 1, h - 2, d], [a + 1, h, d + 1], p.trim, { mirror: 'z' }).box([a, h - 2, -d - 1], [a + 1, h, d + 1], p.trim, { mirror: 'x' });
      b.part('trim').box([6, 0, d - 1], [8, h - 2, d], p.trim, { mirror: 'x' }).box([-1, h + top, -1], [1, h + top + 5, 1], 'oak_beam').box([1, h + top + 2, 0], [7, h + top + 5, 1], p.trim).box([-1, 1, -1], [1, h + top, 1], 'oak_beam');
      b.part('floor').box([2 - a, 0, 2 - d], [a - 2, 1, d - 2], 'carpet_red');
    } else {
      const tipi = p.style === 'tipi', h = Math.round(r * (tipi ? 2 : 1.5)), wall = tipi ? 0 : 7;
      b.part('floor').cylinder([-0.5, 0, -0.5], 1, r - 1.5, 'leather');
      b.part('cloth');
      if (wall) b.cylinder([-0.5, 0, -0.5], wall, r, p.cloth, { hollow: 1.4 });
      b.cylinder([-0.5, wall, -0.5], h - wall, r, p.cloth, { radiusTop: tipi ? 1.2 : 1, hollow: 1.8 });
      b.cylinder([-0.5, wall ? wall - 1 : 2, -0.5], tipi ? 1 : 2, r + 2, p.trim, { mode: 'paint' });
      if (tipi) b.cylinder([-0.5, Math.round(h * 0.45), -0.5], 1, r, p.trim, { mode: 'paint' }).cylinder([-0.5, Math.round(h * 0.5), -0.5], 1, r, p.trim, { mode: 'paint' });
      b.part('entrance').extrude('z', [[-5, 0], [5, 0], [1, 16], [-1, 16]], Math.round(r * 0.35), Math.ceil(r) + 1, 'canvas', { mode: 'carve' });
      b.part('poles');
      if (tipi) b.line([-3, h - 3, -2], [4, h + 5, 3], 0.6, 0.6, 'oak_beam').line([3, h - 3, -2], [-4, h + 5, 2], 0.6, 0.6, 'oak_beam').line([0, h - 3, 3], [0, h + 6, -4], 0.6, 0.6, 'oak_beam');
      else b.box([-1, 1, -1], [0, h + 5, 0], 'oak_beam').box([0, h + 2, -1], [6, h + 5, 0], p.trim);
      b.part('bedroll').box([-9, 1, Math.round(-r * 0.6)], [7, 3, Math.round(-r * 0.6) + 6], ctx.rng.pick(['cloth_green', 'cloth_blue', 'leather'])).box([-9, 2, Math.round(-r * 0.6)], [-6, 4, Math.round(-r * 0.6) + 6], 'cloth_white');
    }
    return b.anchor('sleep', 'bed', [0, 2, -2], 0).anchor('entrance', 'door', [0, 0, d + 3], 0).done();
  },
});

export const woodpileProp = defineModel({
  id: 'woodpile', name: 'Firewood pile', category: 'prop',
  description: 'Stacked split firewood along X, cut ends facing +Z, optionally roofed, with a chopping block and axe.',
  tags: ['wood', 'winter', 'house', 'camp', 'fuel'],
  params: {
    width: { type: 'number', default: 2, min: 1, max: 5, description: 'Width in metres' },
    roof: { type: 'boolean', default: false, description: 'Small shed roof' },
    block: { type: 'boolean', default: false, description: 'Chopping block with an axe in front' },
  },
  presets: { shed: { description: 'Covered firewood shed', params: { roof: true, width: 3 } }, chopping: { description: 'With chopping block', params: { block: true } } },
  footprint: (p) => ({ width: p.width + 0.3, depth: p.block ? 2.6 : 1.1, height: p.roof ? 2 : 1.1 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Woodpile'), a = Math.floor(b.v(p.width) / 2), zc = p.block ? -15 : 0, rng = ctx.rng;
    b.part('logs');
    for (let row = 0; row < 5; row++) for (let x = -a + 4 + (row % 2) * 2; x <= a - 5; x += 4) {
      if (row === 4 && rng.chance(0.35)) continue;
      const y = row * 4 + 2, j = rng.int(0, 1);
      b.cylinder([x, y, zc - 8], 15 + j, 1.9, 'oak_bark', { axis: 'z' }).cylinder([x, y, zc + 6 + j], 1, 1.5, rng.pick(['#C9A063', '#D6B277', '#BB9156']), { axis: 'z' });
    }
    b.part('frame').box([a - 2, 0, zc - 8], [a, 22, zc - 6], 'oak_beam', { mirror: 'x' }).box([a - 2, 0, zc + 4], [a, 22, zc + 6], 'oak_beam', { mirror: 'x' });
    if (p.roof) b.part('roof').box([a - 2, 22, zc - 8], [a, 32, zc - 6], 'oak_beam', { mirror: 'x' }).box([a - 2, 22, zc + 4], [a, 36, zc + 6], 'oak_beam', { mirror: 'x' }).extrude('x', [[zc - 11, 31], [zc + 11, 37], [zc + 11, 39], [zc - 11, 33]], -a - 2, a + 2, 'wood_shingles');
    if (p.block) b.part('block').cylinder([4, 0, 12], 9, 6, 'oak_bark').cylinder([4, 8, 12], 1, 5, '#C9A063').line([4, 9, 12], [13, 20, 12], 0.8, 0.8, 'oak_beam').box([2, 9, 11], [7, 13, 13], 'iron').box([-10, 0, 8], [-2, 3, 12], 'oak_bark').box([-9, 0, 16], [-3, 3, 19], '#C9A063');
    return b.done();
  },
});

export const logPileProp = defineModel({
  id: 'log-pile', name: 'Log pile', category: 'prop',
  description: 'Pyramid of whole tree trunks lying along Z, held by stakes; or a stack of sawn planks. Sawmills, docks and building sites.',
  tags: ['wood', 'sawmill', 'timber', 'lumber', 'forest'],
  params: {
    length: { type: 'number', default: 4, min: 1.5, max: 10, description: 'Length along Z in metres' },
    rows: { type: 'int', default: 3, min: 1, max: 5, description: 'Trunks in the bottom row; also the number of layers' },
    planks: { type: 'boolean', default: false, description: 'Sawn planks instead of trunks' },
    bark: { type: 'texture', default: 'oak_bark', description: 'Bark texture' },
  },
  presets: { planks: { description: 'Stack of sawn planks', params: { planks: true } }, fallen: { description: 'Single trunk', params: { rows: 1 } } },
  footprint: (p) => ({ width: p.rows * 0.7 + 0.4, depth: p.length, height: p.rows * 0.6 + 0.2 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Log pile'), l = b.v(p.length), z0 = -Math.floor(l / 2), w = Math.round(p.rows * 3.5);
    if (p.planks) {
      b.part('planks');
      for (let i = 0; i < p.rows * 2; i++) { const j = ctx.rng.int(0, 2); b.box([-w, i * 3, z0 + j], [w, i * 3 + 2, z0 + l - 2 + j], i % 2 ? 'pine_planks' : 'birch_planks', { }); b.box([-w, i * 3 + 2, z0 + 4], [w, i * 3 + 3, z0 + 5], 'dark_oak_beam').box([-w, i * 3 + 2, z0 + l - 6], [w, i * 3 + 3, z0 + l - 5], 'dark_oak_beam'); }
    } else {
      b.part('logs');
      for (let row = 0; row < p.rows; row++) for (let i = 0; i < p.rows - row; i++) {
        const x = Math.round((i - (p.rows - row - 1) / 2) * 7), y = 3 + row * 6, j = ctx.rng.int(0, 3);
        b.cylinder([x, y, z0 + j], l - 3, 3, p.bark, { axis: 'z' }).cylinder([x, y, z0 + j], 1, 2.3, '#C9A063', { axis: 'z' }).cylinder([x, y, z0 + j + l - 4], 1, 2.3, '#C9A063', { axis: 'z' }).box([x, y, z0 + j + l - 4], [x + 1, y + 1, z0 + j + l - 3], '#8A5F37');
      }
      if (p.rows > 1) b.part('stakes').box([w, 0, z0 + 5], [w + 1, 8, z0 + 7], 'dark_oak_beam', { mirror: 'xz' });
    }
    return b.done();
  },
});

export const dryingRackProp = defineModel({
  id: 'drying-rack', name: 'Drying rack', category: 'prop',
  description: 'Wooden rack along X with hanging fish, meat, herbs, a fishing net or laundry.',
  tags: ['fishing', 'hunting', 'food', 'village', 'camp'],
  params: {
    hanging: { type: 'enum', default: 'fish', options: ['fish', 'meat', 'herbs', 'net', 'laundry'], description: 'What hangs from it' },
    width: { type: 'number', default: 2.4, min: 1.2, max: 5, description: 'Width in metres' },
  },
  presets: { net: { description: 'Fishing net', params: { hanging: 'net' } }, laundry: { description: 'Clothes line', params: { hanging: 'laundry', width: 3.4 } } },
  footprint: (p) => ({ width: p.width, depth: 1, height: 1.9 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Drying rack'), a = Math.floor(b.v(p.width) / 2), rng = ctx.rng;
    b.part('frame').line([a - 3, 0, -8], [a - 3, 34, 0], 0.9, 0.9, 'oak_bark', { mirror: 'x' }).line([a - 3, 0, 8], [a - 3, 34, 0], 0.9, 0.9, 'oak_bark', { mirror: 'x' }).box([-a, 33, 0], [a, 34, 1], p.hanging === 'laundry' ? 'hay' : 'oak_bark');
    b.part('hanging');
    if (p.hanging === 'net') { for (let x = 6 - a; x < a - 5; x += 3) b.box([x, 8 + Math.abs(x) % 4, 0], [x + 1, 33, 1], 'canvas'); for (let y = 11; y < 33; y += 3) b.box([6 - a, y, 0], [a - 6, y + 1, 1], 'canvas'); b.box([8 - a, 32, -1], [10 - a, 34, 2], 'cloth_red', { repeat: { count: Math.max(1, Math.floor((2 * a - 14) / 8)), step: [8, 0, 0] } }); return b.done(); }
    for (let x = 7 - a; x < a - 6;) {
      if (p.hanging === 'laundry') { const w = rng.int(6, 10), h = rng.int(10, 17); if (x + w > a - 5) break; b.box([x, 33 - h, 0], [x + w, 33, 1], rng.pick(['cloth_white', 'cloth_blue', 'cloth_red', 'plaster_cream', 'cloth_green'])); x += w + 2; continue; }
      if (p.hanging === 'fish') b.box([x, 30, 0], [x + 1, 33, 1], 'hay').box([x - 1, 21, 0], [x + 2, 28, 1], rng.pick(['#8FA3B0', '#A9BBC6'])).box([x, 28, 0], [x + 1, 30, 1], '#7A919F').box([x - 1, 19, 0], [x + 2, 20, 1], '#7A919F').box([x, 20, 0], [x + 1, 21, 1], '#7A919F');
      else if (p.hanging === 'meat') b.box([x, 29, 0], [x + 1, 33, 1], 'hay').ellipsoid([x, 24, 0], [2, 5, 1.6], rng.pick(['#8E3B2E', '#A3503C'])).box([x, 17, 0], [x + 1, 20, 1], 'bone');
      else b.box([x, 28, 0], [x + 1, 33, 1], 'hay').ellipsoid([x, 24, 0], [1.8, 5, 1.6], rng.pick(['moss', 'hedge', '#8A6FB0', '#C9B23A']));
      x += 5;
    }
    return b.done();
  },
});

export const hideFrameProp = defineModel({
  id: 'hide-frame', name: 'Hide frame', category: 'prop',
  description: 'Animal hide stretched on a wooden frame, for hunters, tanners and tribal camps.',
  tags: ['hunting', 'leather', 'tannery', 'camp'],
  params: { hide: { type: 'texture', default: 'leather', description: 'Hide texture, for example leather, cloth_white, #8A6A4A' }, antlers: { type: 'boolean', default: false, description: 'Deer antlers on top' } },
  presets: { trophy: { description: 'With antlers', params: { antlers: true } } },
  footprint: () => ({ width: 1.7, depth: 0.9, height: 2.2 }),
  build(p) {
    const b = new BlueprintBuilder(0.05, 'Hide frame');
    b.part('frame').box([13, 0, 0], [15, 36, 2], 'oak_bark', { mirror: 'x' }).box([-16, 32, 0], [16, 34, 2], 'oak_bark').box([-16, 5, 0], [16, 7, 2], 'oak_bark').line([14, 0, -14], [14, 20, 0], 0.8, 0.8, 'oak_bark', { mirror: 'x' });
    b.part('hide').extrude('z', [[-10, 9], [-6, 12], [6, 12], [10, 9], [11, 13], [7, 17], [7, 24], [11, 28], [9, 31], [4, 28], [2, 31], [-2, 31], [-4, 28], [-9, 31], [-11, 28], [-7, 24], [-7, 17], [-11, 13]], 0, 1, p.hide)
      .ellipsoid([0, 20, 0], [3, 7, 1], { id: 'leather', shade: 0.75 }, { mode: 'paint' }).box([10, 29, 0], [13, 30, 1], 'hay', { mirror: 'x' }).box([10, 10, 0], [13, 11, 1], 'hay', { mirror: 'x' });
    if (p.antlers) b.part('antlers').box([-2, 34, 0], [2, 39, 2], 'bone').curve([[2, 38, 1], [7, 41, 1], [9, 46, 1]], 0.8, 0.5, 'bone', { mirror: 'x' }).line([6, 41, 1], [6, 45, 1], 0.5, 0.5, 'bone', { mirror: 'x' });
    return b.done();
  },
});

export const targetProp = defineModel({
  id: 'target', name: 'Training target', category: 'prop',
  description: 'Archery target on a stand or a straw training dummy with shield, for barracks, camps and castles.',
  tags: ['training', 'archery', 'military', 'barracks'],
  params: { style: { type: 'enum', default: 'archery', options: ['archery', 'dummy'], description: 'Archery butt or melee dummy' }, arrows: { type: 'int', default: 3, min: 0, max: 8, description: 'Arrows stuck in it' } },
  presets: { dummy: { description: 'Melee dummy', params: { style: 'dummy' } } },
  footprint: () => ({ width: 1.6, depth: 1.3, height: 1.9 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Target');
    if (p.style === 'archery') {
      b.part('stand').line([12, 0, 4], [3, 34, -3], 1, 1, 'oak_beam', { mirror: 'x' }).line([0, 0, -12], [0, 30, -3], 1, 1, 'oak_beam');
      b.part('target').cylinder([-0.5, 20, 0], 4, 13, 'hay', { axis: 'z' });
      for (const [r, c] of [[12, 'cloth_white'], [9, 'cloth_blue'], [6, 'cloth_red'], [3, 'gold']] as const) b.cylinder([-0.5, 20, 4], 1, r, c, { axis: 'z' });
    } else {
      b.part('dummy').box([-1, 0, -1], [1, 36, 1], 'oak_beam').box([-9, 0, -1], [9, 1, 1], 'oak_beam').box([-1, 0, -9], [1, 1, 9], 'oak_beam').box([-14, 25, -1], [14, 27, 1], 'oak_beam').ellipsoid([0, 21, 0], [6, 8, 5], 'hay').ellipsoid([0, 33, 0], [4, 4.5, 4], 'canvas').box([-6, 20, -5], [7, 21, 6], 'leather', { mode: 'paint' }).box([-3, 33, 4], [-1, 35, 5], 'cloth_black').box([2, 33, 4], [4, 35, 5], 'cloth_black').cylinder([-13, 23, 1], 1, 6, 'dark_oak_boards', { axis: 'z' }).cylinder([-13, 23, 2], 1, 1.6, 'iron', { axis: 'z' });
    }
    b.part('arrows');
    for (let i = 0; i < p.arrows; i++) { const x = ctx.rng.int(-8, 7), y = ctx.rng.int(14, 27); if (p.style === 'dummy') b.box([Math.round(x / 2), y, 3], [Math.round(x / 2) + 1, y + 1, 11], 'birch_planks'); else b.box([x, y, 5], [x + 1, y + 1, 12], 'birch_planks').box([x, y - 1, 11], [x + 1, y + 2, 13], 'cloth_red'); }
    return b.anchor('train', 'work', [0, 0, 30], 180).done();
  },
});
