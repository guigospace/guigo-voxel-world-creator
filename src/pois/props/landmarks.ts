import { defineModel } from '../../core/registry.js';
import type { Vec2 } from '../../core/types.js';
import { BlueprintBuilder } from './prop-builder.js';
import { rubble } from './util.js';

export const mageTowerProp = defineModel({
  id: 'mage-tower', name: 'Mage tower', category: 'building',
  description: 'Tall crooked round tower with a pointed hat roof, lit windows, a balcony and crystals floating around the top. Door faces +Z.',
  tags: ['wizard', 'magic', 'tower', 'landmark', 'fantasy'],
  params: {
    height: { type: 'number', default: 15, min: 9, max: 28, description: 'Total height in metres' },
    radius: { type: 'number', default: 2.8, min: 2, max: 5, description: 'Radius of the base in metres' },
    stone: { type: 'texture', default: 'stone_bricks', description: 'Wall texture' },
    roof: { type: 'texture', default: 'blue_roof_tiles', description: 'Roof texture' },
    crystal: { type: 'enum', default: 'crystal_purple', options: ['crystal_purple', 'crystal_blue', 'crystal_green'], description: 'Magic colour' },
    ruined: { type: 'boolean', default: false, description: 'Without roof, broken top and no lights' },
  },
  presets: { dark: { description: 'Necromancer tower', params: { stone: 'dark_stone_bricks', roof: 'slate_roof', crystal: 'crystal_green' } }, ruined: { description: 'Fallen tower', params: { ruined: true, stone: 'mossy_stone_bricks' } } },
  footprint: (p) => ({ width: p.radius * 2 + 2.4, depth: p.radius * 2 + 2.8, height: p.height }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.2, 'Mage tower'), H = b.v(p.height), r = b.v(p.radius), wall = Math.round(H * 0.62), n = 3, rng = ctx.rng, lit = p.ruined ? 'dark_stone' : 'window_lit';
    b.part('base').cylinder([0, 0, 0], 3, r + 1.5, 'cobblestone', { radiusTop: r + 0.6 });
    b.part('walls');
    const off = (i: number): number => [0, 1, 0, -1][i % 4]!, seg = Math.floor(wall / n);
    for (let i = 0; i < n; i++) {
      const y = 3 + i * seg, rr = r - i * 1.1, x = off(i);
      b.cylinder([x, y, 0], seg, rr, p.stone, { radiusTop: rr - 0.6, hollow: 2.2 }).cylinder([x, y + seg - 1, 0], 1, rr + 0.6, 'dark_oak_beam', { hollow: 3 });
      if (i) b.box([x, y + 3, Math.floor(rr) - 2], [x + 2, y + 8, Math.ceil(rr) + 1], lit, { mode: 'paint' }).box([Math.ceil(x + rr) - 3, y + 3, -1], [Math.ceil(x + rr) + 1, y + 7, 1], lit, { mode: 'paint' }).box([Math.floor(x - rr) - 1, y + 2, 0], [Math.floor(x - rr) + 3, y + 6, 2], lit, { mode: 'paint' });
    }
    b.part('floors').cylinder([0, 2, 0], 1, r - 2, 'oak_floor').cylinder([off(1), 3 + seg, 0], 1, r - 3, 'oak_floor').cylinder([off(2), 3 + seg * 2, 0], 1, r - 4, 'oak_floor');
    b.part('door').carve([-3, 3, r - 4], [3, 14, r + 3]).box([-4, 3, r - 2], [4, 15, r + 1], 'dark_oak_beam').carve([-3, 3, r - 4], [3, 14, r + 3]).box([-3, 3, r - 2], [3, 14, r - 1], 'dark_oak_boards').box([1, 8, r - 1], [2, 9, r], 'gold').box([-4, 0, r], [4, 2, r + 4], 'stone').box([-3, 2, r], [3, 3, r + 2], 'stone');
    const top = 3 + seg * n, x = off(n - 1), hr = r - 1;
    if (p.ruined) {
      b.part('break').carve([x, top - 8, -r - 2], [x + r + 2, top + 2, r + 2]).carve([x - r - 2, top - 4, 0], [x + 1, top + 2, r + 2]);
      rubble(b.part('rubble'), rng, 9, r + 5, r + 5, 4, p.stone); b.box([-3, 0, r + 1], [3, 2, r + 2], 'stone');
    } else {
      b.part('study').cylinder([x, top, 0], 2, hr - 1.5, 'dark_oak_beam', { radiusTop: hr + 0.6 }).cylinder([x, top + 2, 0], 9, hr, p.stone, { hollow: 2.2 }).cylinder([x, top + 2, 0], 1, hr - 2, 'oak_floor');
      for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) { const cx = x + dx * hr, cz = dz * hr; b.box([Math.round(cx - (dz ? 2 : 2)), top + 4, Math.round(cz - 2)], [Math.round(cx + 2), top + 8, Math.round(cz + 2)], lit, { mode: 'paint' }); }
      const ry = top + 11, rh = H - ry;
      b.part('roof').cylinder([x, ry, 0], Math.round(rh * 0.45), hr + 2.5, p.roof, { radiusTop: hr * 0.5, hollow: 2 }).cylinder([x, ry + Math.round(rh * 0.45), 0], Math.round(rh * 0.35), hr * 0.5, p.roof, { radiusTop: 1.4 }).cylinder([x + 1, ry + Math.round(rh * 0.8), 0], Math.max(2, Math.round(rh * 0.14)), 1.2, p.roof, { radiusTop: 0.5 }).box([x + 1, H - 2, 0], [x + 2, H, 1], 'gold');
      b.part('balcony').box([x - 5, top + 1, hr - 1], [x + 6, top + 2, hr + 5], 'oak_floor').box([x - 5, top + 2, hr + 4], [x + 6, top + 5, hr + 5], 'dark_oak_beam').carve([x - 4, top + 2, hr + 4], [x - 3, top + 4, hr + 5], { repeat: { count: 5, step: [2, 0, 0] } }).box([x - 2, top + 2, hr - 2], [x + 3, top + 9, hr + 1], 'dark_oak_boards', { mode: 'paint' });
      b.part('crystals');
      for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.28 + 0.8, cx = Math.round(x + Math.cos(a) * (hr + 4)), cz = Math.round(Math.sin(a) * (hr + 4)), y = top + 6 + (i % 2) * 5; b.cylinder([cx, y, cz], 3, 0.5, p.crystal, { radiusTop: 1.3 }).cylinder([cx, y + 3, cz], 3, 1.3, p.crystal, { radiusTop: 0.5 }); }
      b.anchor('light', 'light', [x, top + 6, 0]);
    }
    return b.anchor('door', 'door', [0, 3, r + 4], 0).anchor('study', 'spawn', [x, p.ruined ? 3 : top + 3, 0], 0).done();
  },
});

export const burntHouseProp = defineModel({
  id: 'ruined-house', name: 'Ruined house', category: 'building',
  description: 'Shell of a house destroyed by fire or time: jagged walls, fallen beams, door gap facing +Z. Replaces a house in burnt or abandoned places.',
  tags: ['ruin', 'burnt', 'abandoned', 'house', 'war'],
  params: {
    width: { type: 'number', default: 7, min: 3, max: 16, description: 'Width in metres' },
    depth: { type: 'number', default: 6, min: 3, max: 14, description: 'Depth in metres' },
    burnt: { type: 'boolean', default: true, description: 'Charred by fire; false = overgrown' },
    wall: { type: 'texture', default: 'cobblestone', description: 'Lower wall texture' },
  },
  presets: { overgrown: { description: 'Fallen long ago', params: { burnt: false, wall: 'mossy_cobblestone' } } },
  footprint: (p) => ({ width: p.width, depth: p.depth, height: 4 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Ruined house'), a = Math.floor(b.v(p.width) / 2), d = Math.floor(b.v(p.depth) / 2), rng = ctx.rng, coal = p.burnt ? '#2B2523' : 'dead_wood';
    b.part('floor').box([-a, 0, -d], [a, 1, d], p.burnt ? 'ash' : 'old_planks').ellipsoid([rng.int(-9, 9), 0, 0], [a * 0.6, 2, d * 0.6], p.burnt ? 'dirt' : 'moss', { noise: 1, mode: 'paint' });
    b.part('walls');
    const side = (len: number, put: (u0: number, u1: number, h: number) => void, low: number): void => { for (let u = -len; u < len;) { const w = Math.min(len - u, rng.int(3, 7)), e = Math.abs(u + w / 2) / len; put(u, u + w, Math.round(low + 20 * e * e + rng.int(0, 5))); u += w; } };
    side(a, (u, v, h) => b.box([u, 0, -d], [v, h, 3 - d], p.wall), 8);
    side(a, (u, v, h) => b.box([u, 0, d - 3], [v, h, d], p.wall), 6);
    side(d, (u, v, h) => b.box([-a, 0, u], [3 - a, h, v], p.wall), 9);
    side(d, (u, v, h) => b.box([a - 3, 0, u], [a, h, v], p.wall), 5);
    b.part('door').carve([-6, 1, d - 3], [6, 40, d]);
    b.part('timbers').box([a - 3, 0, -d], [a, 27, 3 - d], coal, { mirror: 'x' }).box([-a, 0, d - 3], [3 - a, 24, d], coal).box([-a, 24, -d], [a, 26, 2 - d], coal).line([3 - a, 24, 2 - d], [Math.round(a * 0.4), 2, Math.round(d * 0.4)], 1.1, 1.1, coal).line([a - 4, 26, 2 - d], [Math.round(a * 0.5), 2, Math.round(d * 0.6)], 1.1, 1.1, coal).line([0, 26, 2 - d], [-Math.round(a * 0.5), 3, Math.round(d * 0.3)], 1, 1, coal);
    b.part('chimney').box([-Math.round(a * 0.4) - 5, 0, -d], [-Math.round(a * 0.4) + 5, 34, 8 - d], 'brown_brick').carve([-Math.round(a * 0.4) - 3, 1, 5 - d], [-Math.round(a * 0.4) + 3, 9, 8 - d]).carve([-Math.round(a * 0.4), 30, -d], [-Math.round(a * 0.4) + 5, 34, 8 - d]);
    if (p.burnt) b.part('embers').ellipsoid([Math.round(a * 0.35), 0, Math.round(d * 0.2)], [6, 1.6, 5], 'ember', { mode: 'paint', noise: 0.9, glow: true });
    else b.part('ivy').ellipsoid([-a, 6, 0], [6, 11, d * 0.7], 'hedge', { mode: 'paint', noise: 1 }).ellipsoid([a, 3, -d], [9, 14, 9], 'hedge', { mode: 'paint', noise: 1 });
    return b.anchor('door', 'door', [0, 1, d + 3], 0).done();
  },
});

export const openShedProp = defineModel({
  id: 'open-shed', name: 'Open shed', category: 'building',
  description: 'Work shed open towards +Z: posts, sloped roof and a plank back wall. Shelter for sawmills, mines, markets, carts and animals.',
  tags: ['shed', 'workshop', 'sawmill', 'mine', 'farm', 'storage'],
  params: {
    width: { type: 'number', default: 5, min: 2, max: 16, description: 'Width in metres, roof included' },
    depth: { type: 'number', default: 4, min: 2, max: 10, description: 'Depth in metres, roof included' },
    walls: { type: 'enum', default: 'back', options: ['none', 'back', 'three'], description: 'Closed sides' },
    roof: { type: 'texture', default: 'wood_shingles', description: 'Roof texture' },
    wood: { type: 'texture', default: 'oak_planks', description: 'Wall texture' },
  },
  presets: { hall: { description: 'Sawmill hall, open all around', params: { width: 9, depth: 6, walls: 'none' } }, stall: { description: 'Animal shelter', params: { walls: 'three', roof: 'thatch', width: 4 } } },
  footprint: (p) => ({ width: p.width, depth: p.depth, height: 3.4 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Open shed'), a = Math.floor(b.v(p.width) / 2), d = Math.floor(b.v(p.depth) / 2), x = a - 3, z = d - 3, n = Math.max(1, Math.round((2 * x) / 30));
    b.part('posts');
    for (let i = 0; i <= n; i++) { const px = Math.min(x - 2, -x + Math.round((i * 2 * x) / n)); b.box([px, 0, z - 2], [px + 2, 29, z], 'oak_beam').box([px, 0, -z], [px + 2, 24, 2 - z], 'oak_beam'); }
    b.box([-x, 27, z - 2], [x, 29, z], 'oak_beam').box([-x, 22, -z], [x, 24, 2 - z], 'oak_beam').box([-x, 0, -z], [2 - x, 2, z], 'cobblestone', { mode: 'fill' });
    if (p.walls !== 'none') b.part('walls').box([-x, 0, -z], [x, 22, 1 - z], p.wood, { mode: 'fill' });
    if (p.walls === 'three') b.box([-x, 0, -z], [1 - x, 22, z], p.wood, { mode: 'fill', mirror: 'x' });
    b.part('roof').extrude('x', [[-d, 23], [d, 30], [d, 32], [-d, 25]], -a, a, p.roof);
    return b.anchor('work', 'work', [0, 0, 0], 0).done();
  },
});

export const siloProp = defineModel({
  id: 'silo', name: 'Silo', category: 'building',
  description: 'Round wooden grain silo on a stone ring with a conical roof, ladder and hatch.',
  tags: ['farm', 'grain', 'storage', 'tower'],
  params: { radius: { type: 'number', default: 1.5, min: 1, max: 3, description: 'Radius in metres' }, height: { type: 'number', default: 5.5, min: 3, max: 10, description: 'Total height in metres' }, roof: { type: 'texture', default: 'red_roof_tiles', description: 'Roof texture' } },
  presets: { thatched: { description: 'Low thatched granary', params: { height: 3.8, roof: 'thatch' } } },
  footprint: (p) => ({ width: p.radius * 2 + 0.6, depth: p.radius * 2 + 0.6, height: p.height }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Silo'), r = b.v(p.radius), h = b.v(p.height), rh = Math.round(r * 1.1), w = h - rh;
    b.part('base').cylinder([-0.5, 0, -0.5], 5, r + 1, 'cobblestone');
    b.part('walls').cylinder([-0.5, 5, -0.5], w - 5, r, 'oak_boards', { hollow: 2 });
    for (const t of [0.25, 0.55, 0.85]) b.cylinder([-0.5, Math.round(w * t), -0.5], 1, r + 2, 'dark_iron', { mode: 'paint' });
    b.part('roof').cylinder([-0.5, w, -0.5], rh, r + 2.5, p.roof, { radiusTop: 1, hollow: 3 }).box([-1, h - 1, -1], [1, h + 2, 1], 'dark_oak_beam');
    b.part('hatch').box([-4, 5, r - 1], [4, 15, r + 1], 'dark_oak_planks').box([-4, 9, r + 1], [4, 10, r + 2], 'dark_iron');
    b.part('ladder').box([r, 0, 2], [r + 1, w, 3], 'oak_beam').box([r, 0, -3], [r + 1, w, -2], 'oak_beam').box([r, 3, -3], [r + 1, 4, 3], 'oak_beam', { repeat: { count: Math.floor((w - 4) / 4), step: [0, 4, 0] } });
    return b.anchor('hatch', 'storage', [0, 0, r + 5], 180).done();
  },
});

export const wreckHullProp = defineModel({
  id: 'wreck-hull', name: 'Shipwreck hull', category: 'prop',
  description: 'Wooden ship broken in two along Z (bow at +Z), ribs showing, leaning mast and torn sail; half buried in the ground.',
  tags: ['shipwreck', 'ship', 'beach', 'pirate', 'ruin', 'treasure'],
  params: {
    length: { type: 'number', default: 15, min: 8, max: 26, description: 'Length in metres' },
    decay: { type: 'number', default: 0.5, min: 0, max: 1, description: '0 = fresh wreck, 1 = only ribs left' },
    sail: { type: 'texture', default: 'canvas', description: 'Torn sail texture' },
  },
  presets: { old: { description: 'Skeleton of a ship', params: { decay: 1 } }, recent: { description: 'Just wrecked', params: { decay: 0.15 } } },
  footprint: (p) => ({ width: p.length * 0.52, depth: p.length + 0.6, height: p.length * 0.65 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.2, 'Shipwreck'), half = b.v(p.length) / 2, beam = half * 0.33, H = Math.round(half * 0.36), rng = ctx.rng, r2 = (n: number): number => Math.round(n * 100) / 100;
    const outline = (t: number, inset: number): Vec2[] => { const w = beam * (0.5 + 0.5 * Math.sqrt(t)) - inset, l = half * (0.8 + 0.2 * t) - inset; return [[r2(-w * 0.7), r2(-l)], [r2(w * 0.7), r2(-l)], [r2(w), r2(-l * 0.4)], [r2(w), r2(l * 0.2)], [r2(w * 0.6), r2(l * 0.72)], [0.6, r2(l)], [-0.6, r2(l)], [r2(-w * 0.6), r2(l * 0.72)], [r2(-w), r2(l * 0.2)], [r2(-w), r2(-l * 0.4)]]; };
    b.part('hull');
    for (let y = 0; y < H; y++) b.extrude('y', outline(y / (H - 1), 0), y, y + 1, y % 5 === 4 ? 'dark_oak_planks' : 'old_planks');
    for (let y = 1; y < H; y++) b.extrude('y', outline(y / (H - 1), 1.2), y, y + 1, 'old_planks', { mode: 'carve' });
    b.part('damage');
    const gap = Math.round(half * (0.12 + p.decay * 0.2)), B = Math.ceil(beam) + 1;
    b.carve([-B, 1, -gap], [B, H, gap]);
    for (let i = 0; i < 5 + p.decay * 12; i++) { const z = rng.int(Math.round(-half), Math.round(half * 0.7)), y = rng.int(3, H - 1), s = rng.chance(0.5) ? 0 : -B; b.carve([s, y, z], [s + B, y + rng.int(2, 6), z + rng.int(3, 8)]); }
    if (p.decay > 0.8) b.carve([-B, Math.round(H * 0.4), Math.round(-half * 0.7)], [B, H, Math.round(half * 0.6)]);
    b.part('ribs');
    for (let z = Math.round(-half * 0.75); z < half * 0.6; z += 5) { const k = beam * (z > half * 0.2 ? 0.85 : 0.97), top = H + rng.int(-3, 1); b.curve([[0, 0, z], [r2(k * 0.6), 1, z], [r2(k * 0.92), Math.round(H * 0.45), z], [r2(k), top, z]], 0.7, 0.5, 'dark_oak_beam', { mirror: 'x' }); }
    b.box([-1, 0, Math.round(-half * 0.8)], [1, 1, Math.round(half * 0.8)], 'dark_oak_beam');
    const zs = Math.round(-half * 0.98), ze = Math.round(-half * 0.45);
    b.part('stern').box([Math.round(-beam * 0.68), Math.round(H * 0.7), zs + 1], [Math.round(beam * 0.68), Math.round(H * 0.7) + 1, ze], 'oak_floor').box([Math.round(-beam * 0.68), H, zs], [Math.round(beam * 0.68), H + 4, zs + 1], 'dark_oak_planks').box([-5, Math.round(H * 0.75), zs], [-2, H - 1, zs + 1], 'glass').box([2, Math.round(H * 0.75), zs], [5, H - 1, zs + 1], 'glass');
    b.part('mast').line([0, 1, Math.round(half * 0.25)], [Math.round(beam * 1.2), Math.round(half * 1.15), Math.round(half * 0.1)], 1.3, 0.8, 'oak_beam').line([Math.round(beam * 0.3), Math.round(half * 0.85), Math.round(half * 0.5)], [Math.round(beam * 1.35), Math.round(half * 0.8), Math.round(-half * 0.3)], 0.7, 0.7, 'oak_beam');
    b.part('sail'); for (let i = 0; i < 8; i++) { const t = i / 8, x = Math.round(beam * (0.35 + t * 0.95)), y = Math.round(half * (0.85 - t * 0.05)), z = Math.round(half * (0.5 - t * 0.8)); b.box([x, y - rng.int(3, Math.max(4, Math.round(half * 0.42))), z - 3], [x + 1, y, z + 1], p.sail); }
    b.line([0, H, Math.round(half * 0.85)], [0, H + 5, Math.round(half) + 1], 0.8, 0.5, 'dark_oak_beam');
    b.part('moss').ellipsoid([0, 0, -4], [B + 2, 4, half * 0.8], 'moss', { mode: 'paint', noise: 1.1 });
    return b.anchor('hold', 'storage', [0, 1, ze - 4], 0).done();
  },
});

export const battleDebrisProp = defineModel({
  id: 'battle-debris', name: 'Battle debris', category: 'prop',
  description: 'Swords and spears stuck in the ground, dropped shields, arrows, helmets and a torn standard scattered over an area. For battlefields and ambushes.',
  tags: ['war', 'battlefield', 'weapon', 'debris', 'ambush'],
  params: { size: { type: 'number', default: 3, min: 1.2, max: 6, description: 'Width of the area in metres' }, amount: { type: 'int', default: 7, min: 1, max: 24, description: 'Number of items' }, color: { type: 'texture', default: 'cloth_red', description: 'Colour of shields and cloth' } },
  presets: { dense: { description: 'Heavy fighting', params: { amount: 16, size: 4 } } },
  footprint: (p) => ({ width: p.size + 0.4, depth: p.size + 0.4, height: 1.7 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Battle debris'), a = Math.floor(b.v(p.size) / 2) - 5, rng = ctx.rng;
    for (let i = 0; i < p.amount; i++) {
      const x = rng.int(-a, a), z = rng.int(-a, a), kind = rng.weighted([['sword', 3], ['spear', 3], ['shield', 3], ['arrow', 4], ['helmet', 2], ['axe', 1]] as const);
      b.part(`${kind}s`);
      if (kind === 'sword') b.box([x, 0, z], [x + 1, 14, z + 2], 'iron').box([x, 14, z - 2], [x + 1, 15, z + 4], 'bronze').box([x, 15, z], [x + 1, 19, z + 2], 'leather');
      else if (kind === 'spear') { const l = rng.int(3, 7) * (rng.chance(0.5) ? 1 : -1); b.line([x, 0, z], [Math.max(-a, Math.min(a, x + l)), 30, z], 0.5, 0.5, 'birch_planks'); }
      else if (kind === 'shield') b.cylinder([x, 0, z], 1, 5, 'oak_boards').cylinder([x, 1, z], 1, 4.4, p.color).box([x - 1, 1, z - 1], [x + 1, 3, z + 1], 'iron');
      else if (kind === 'arrow') b.line([x, 0, z], [x + 3, 9, z + 1], 0.5, 0.5, 'birch_planks').box([x + 3, 8, z], [x + 4, 11, z + 2], 'cloth_white');
      else if (kind === 'helmet') b.ellipsoid([x, 1, z], [3.4, 3.4, 3.4], 'rusty_iron').box([x - 2, 1, z + 2], [x + 2, 2, z + 4], '#1E1A18').carve([x - 4, -4, z - 4], [x + 5, 0, z + 5]);
      else b.line([x, 0, z], [x + 5, 15, z], 0.7, 0.7, 'oak_beam').box([x, 0, z - 1], [x + 5, 4, z + 1], 'iron');
    }
    return b.done();
  },
});

export const stoneCryptProp = defineModel({
  id: 'stone-crypt', name: 'Crypt', category: 'building',
  description: 'Small stone mausoleum with columns, a pediment and a heavy door facing +Z, open or closed. Graveyards and dungeon entrances.',
  tags: ['grave', 'cemetery', 'tomb', 'undead', 'dungeon', 'entrance'],
  params: { stone: { type: 'texture', default: 'stone_bricks', description: 'Wall texture' }, open: { type: 'boolean', default: false, description: 'Door open to a dark stair' }, mossy: { type: 'boolean', default: true, description: 'Moss on the roof' } },
  presets: { open: { description: 'Open door with a green glow', params: { open: true } }, marble: { description: 'Rich family tomb', params: { stone: 'marble', mossy: false } } },
  footprint: () => ({ width: 4.4, depth: 4.2, height: 4 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Crypt');
    b.part('base').box([-22, 0, -21], [22, 2, 19], 'stone').box([-9, 0, 19], [9, 1, 21], 'stone');
    b.part('walls').box([-18, 2, -18], [18, 26, 11], p.stone, { hollow: 3 }).box([-13, 6, 10], [-9, 20, 12], 'dark_stone', { mirror: 'x' });
    b.part('columns').box([13, 2, 13], [18, 4, 18], 'stone', { mirror: 'x' }).cylinder([15, 4, 15], 20, 1.8, 'limestone', { mirror: 'x' }).box([13, 24, 13], [18, 26, 18], 'stone', { mirror: 'x' });
    b.part('roof').box([-20, 26, -20], [20, 28, 19], 'stone').roof('gable', [-20, -20], [20, 19], 28, 11, 'slate_roof', { ridge: 'z', thickness: 2, gableTex: p.stone });
    b.part('emblem').box([-1, 30, 18], [1, 37, 19], 'dark_stone').box([-3, 33, 18], [3, 35, 19], 'dark_stone');
    b.part('door').carve([-6, 2, 8], [6, 21, 11]).box([-8, 2, 10], [-6, 23, 12], 'limestone', { mirror: 'x' }).box([-8, 21, 10], [8, 23, 12], 'limestone');
    if (p.open) b.box([-6, 2, 7], [6, 21, 8], '#121216').box([-4, 2, 7], [4, 5, 8], 'crystal_green', { glow: true }).box([-7, 2, 12], [-6, 21, 18], 'dark_iron');
    else b.box([-6, 2, 9], [6, 21, 10], 'dark_iron').box([-1, 2, 9], [0, 21, 11], 'iron').box([2, 10, 10], [3, 13, 11], 'gold');
    if (p.mossy) b.part('moss').ellipsoid([-14, 32, 0], [10, 9, 16], 'moss', { mode: 'paint', noise: 1 }).ellipsoid([18, 6, -8], [6, 9, 12], 'moss', { mode: 'paint', noise: 1 });
    return b.anchor('door', 'door', [0, 2, 21], 0).done();
  },
});
