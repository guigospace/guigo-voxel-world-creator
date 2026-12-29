import { BlueprintBuilder } from './prop-builder.js';
import { defineModel } from '../../core/registry.js';
import type { Vec2 } from '../../core/types.js';

export const bridgeProp = defineModel({
  id: 'bridge', name: 'Bridge', category: 'prop',
  description: 'Walkable bridge crossed along Z (`length`), both ends at ground level: arched timber, stone with real arches, or a rope bridge. Supports go `supports` metres below ground to reach a river bed.',
  tags: ['bridge', 'river', 'road', 'crossing', 'canyon'],
  params: {
    length: { type: 'number', default: 8, min: 3, max: 40, description: 'Length along Z in metres' },
    width: { type: 'number', default: 2.4, min: 1.2, max: 8, description: 'Total width along X in metres' },
    style: { type: 'enum', default: 'wood', options: ['wood', 'stone', 'rope'], description: 'Construction' },
    rise: { type: 'number', default: 0.8, min: 0, max: 4, description: 'Height of the middle in metres (rope: height of the platforms)' },
    supports: { type: 'number', default: 1.5, min: 0, max: 8, description: 'Depth of the pillars below ground in metres' },
  },
  presets: { stone: { description: 'Stone road bridge', params: { style: 'stone', length: 12, width: 4, rise: 1.6 } }, rope: { description: 'Rope bridge', params: { style: 'rope', length: 12, width: 1.6 } }, footbridge: { description: 'Narrow plank bridge', params: { length: 5, width: 1.4, rise: 0.4 } } },
  footprint: (p) => ({ width: p.width, depth: p.length, height: p.rise + 1.4 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Bridge'), L = b.v(p.length), a = Math.floor(b.v(p.width) / 2), z0 = -Math.floor(L / 2), z1 = z0 + L, H = b.v(p.rise), low = -b.v(p.supports);
    if (p.style === 'rope') {
      const top = Math.max(4, H), run = Math.min(Math.round(L * 0.25), top * 2), inner = L - 2 * run;
      b.part('platforms').extrude('x', [[z1, 0], [z1, 1], [z1 - run + 2, top], [z1 - run, top], [z1 - run, 0]], -a, a, 'oak_planks', { mirror: 'z' });
      b.part('deck');
      const at = (z: number): number => { const t = (z + 0.5) / (inner / 2); return Math.max(1, Math.round(top - 1 - (1 - t * t) * Math.min(top - 1, inner * 0.06))); };
      for (let z = 0; z < inner / 2; z += 3) b.box([1 - a, at(z), z], [a - 1, at(z) + 1, z + 2], z % 2 ? 'old_planks' : 'oak_boards', { mirror: 'z' });
      b.part('ropes');
      for (let z = 0; z < inner / 2; z += 3) { const y = at(z); b.box([a - 1, y + 8, z], [a, y + 9, z + 3], 'hay', { mirror: 'xz' }).box([a - 1, y, z], [a, y + 1, z + 3], 'hay', { mirror: 'xz' }); if (z % 6 === 0) b.box([a - 1, y, z], [a, y + 8, z + 1], 'canvas', { mirror: 'xz' }); }
      const pz = Math.floor(inner / 2);
      b.part('posts').box([a - 2, low, pz], [a, top + 12, pz + 2], 'oak_beam', { mirror: 'xz' }).box([-a, top + 10, pz], [a, top + 11, pz + 1], 'oak_beam', { mirror: 'z' });
      return b.anchor('crossing', 'path', [0, top, 0]).done();
    }
    const curve = (z: number): number => { const t = (z + 0.5) / (L / 2); return Math.max(1, Math.round(1 + (H - 1) * (1 - t * t))); };
    const stone = p.style === 'stone', wall = stone ? 'stone_bricks' : 'oak_beam', arch = Math.min(Math.floor(L * 0.3), H + b.v(p.supports) + 20);
    b.part('body');
    for (let z = z0; z < z1;) {
      const y = curve(z); let e = z + 1; while (e < z1 && curve(e) === y) e++;
      if (stone) b.box([-a, low, z], [a, y, e], wall); else b.box([-a, y - 1, z], [a, y, e], 'oak_floor').box([a - 3, y - 3, z], [a - 1, y - 1, e], wall, { mirror: 'x', mode: 'fill' });
      z = e;
    }
    if (stone) {
      const n = Math.max(1, Math.round(L / 60)), span = L / n, r = Math.max(3, Math.min(span * 0.36, arch));
      b.part('arches');
      for (let i = 0; i < n; i++) {
        const c = Math.round(z0 + span * (i + 0.5)) - 0.5, crown = curve(Math.round(c)) - 4, foot = Math.min(low, crown - Math.round(r));
        const ring = (rr: number, dy: number): Vec2[] => { const pts: Vec2[] = [[c - rr, foot], [c + rr, foot]]; for (let k = 0; k <= 10; k++) { const q = (Math.PI * k) / 10; pts.push([Math.round((c + Math.cos(q) * rr) * 100) / 100, Math.round((crown + dy - r * 0.9 + Math.sin(q) * (rr * 0.9)) * 100) / 100]); } return pts; };
        b.extrude('x', ring(r + 2, 0), -a, a, 'limestone', { mode: 'paint' }).extrude('x', ring(r, 0), -a, a, wall, { mode: 'carve' });
      }
      b.part('road');
      for (let z = z0; z < z1;) { const y = curve(z); let e = z + 1; while (e < z1 && curve(e) === y) e++; b.box([-a, y - 1, z], [a, y, e], 'cobbled_street').box([a - 3, y, z], [a, y + 7, e], wall, { mirror: 'x' }).box([a - 3, y + 7, z], [a, y + 8, e], 'limestone', { mirror: 'x' }); z = e; }
      b.part('ends').box([a - 4, 0, z1 - 4], [a, 11, z1], 'limestone', { mirror: 'xz' });
    } else {
      b.part('rails');
      for (let z = z0; z < z1;) { const y = curve(z); let e = z + 1; while (e < z1 && curve(e) === y) e++; b.box([a - 1, y + 8, z], [a, y + 9, e], 'oak_boards', { mirror: 'x' }).box([a - 1, y + 4, z], [a, y + 5, e], 'oak_boards', { mirror: 'x' }); z = e; }
      const n = Math.max(2, Math.round(L / 16));
      for (let i = 0; i <= n; i++) { const z = Math.min(z1 - 2, z0 + Math.round((i * L) / n)), y = curve(z); b.box([a - 2, y, z], [a, y + 11, z + 2], 'dark_oak_beam', { mirror: 'x' }); if (i > 0 && i < n) b.box([a - 3, low, z], [a - 1, y, z + 2], 'dark_oak_beam', { mirror: 'x' }).box([-a, y - 4, z], [a, y - 2, z + 1], 'dark_oak_beam', { mode: 'fill' }); }
    }
    return b.anchor('crossing', 'path', [0, curve(0), 0]).done();
  },
});

export const dockProp = defineModel({
  id: 'dock', name: 'Dock', category: 'prop',
  description: 'Wooden pier that starts on land at -Z and goes out over the water to +Z, on piles, with mooring posts. Place boats beside it.',
  tags: ['water', 'harbor', 'pier', 'fishing', 'boat'],
  params: {
    length: { type: 'number', default: 8, min: 2, max: 40, description: 'Length along Z in metres' },
    width: { type: 'number', default: 2.2, min: 1.2, max: 10, description: 'Width in metres' },
    height: { type: 'number', default: 0.5, min: 0.2, max: 3, description: 'Deck height above the ground or water level in metres' },
    piles: { type: 'number', default: 2, min: 0, max: 8, description: 'Depth of the piles below y = 0 in metres' },
    lantern: { type: 'boolean', default: true, description: 'Lamp at the end' },
    old: { type: 'boolean', default: false, description: 'Grey planks, some missing' },
  },
  presets: { jetty: { description: 'Small old jetty', params: { length: 5, width: 1.5, old: true, lantern: false } } },
  footprint: (p) => ({ width: p.width + 0.2, depth: p.length, height: p.height + (p.lantern ? 2.4 : 0.9) }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Dock'), L = b.v(p.length), a = Math.floor(b.v(p.width) / 2), z0 = -Math.floor(L / 2), z1 = z0 + L, y = b.v(p.height), low = -b.v(p.piles);
    b.part('beams').box([a - 3, y - 2, z0], [a - 1, y - 1, z1], 'dark_oak_beam', { mirror: 'x' });
    b.part('deck').box([-a, y - 1, z0], [a, y, z1], p.old ? { id: 'old_planks', mapping: 'top' } : 'oak_floor');
    for (let z = z0 + 3; z < z1; z += 4) b.box([-a, y - 1, z], [a, y, z + 1], p.old ? '#4A4038' : '#6B4A2A', { mode: 'paint' });
    if (p.old) for (let i = 0; i < L / 14; i++) { const z = ctx.rng.int(z0 + 6, z1 - 6), x = ctx.rng.int(-a, 0); b.carve([x, y - 1, z], [x + a, y, z + 2]); }
    b.part('piles');
    const n = Math.max(1, Math.round(L / 25));
    for (let i = 0; i <= n; i++) { const z = Math.min(z1 - 2, z0 + Math.round((i * L) / n)); b.box([a - 1, low, z], [a + 1, y + (i % 2 || i === n ? 7 : 2), z + 2], 'oak_bark', { mirror: 'x' }); if (i % 2 || i === n) b.box([a - 1, y + 4, z], [a + 1, y + 5, z + 2], 'hay', { mirror: 'x', mode: 'paint' }); }
    if (p.lantern) b.part('lantern').box([a - 1, y, z1 - 2], [a + 1, y + 20, z1], 'oak_beam').box([a - 6, y + 18, z1 - 1], [a, y + 19, z1], 'oak_beam').box([a - 7, y + 13, z1 - 2], [a - 4, y + 17, z1 + 1], 'dark_iron').box([a - 7, y + 14, z1 - 2], [a - 4, y + 16, z1 + 1], 'lamp_light').anchor('light', 'light', [a - 6, y + 15, z1 - 1]);
    return b.anchor('mooring', 'interact', [0, y, z1 - 4], 0).done();
  },
});

export const boatProp = defineModel({
  id: 'boat', name: 'Boat', category: 'prop',
  description: 'Small vessel with the bow at +Z: rowboat, fishing boat with net, sailing boat or dugout canoe. The hull bottom is at y = 0; on water sink it about 0.2 m.',
  tags: ['water', 'harbor', 'fishing', 'ship', 'river'],
  params: {
    style: { type: 'enum', default: 'rowboat', options: ['rowboat', 'fishing', 'sail', 'canoe'], description: 'Type of boat' },
    length: { type: 'number', default: 3.6, min: 2.4, max: 12, description: 'Length in metres' },
    paint: { type: 'texture', default: 'cloth_blue', description: 'Painted band and sail stripe' },
    upturned: { type: 'boolean', default: false, description: 'Upside down on the shore' },
    afloat: { type: 'boolean', default: true, description: 'Rocks gently on the water; false on land' },
  },
  presets: { sail: { description: 'Sailing boat', params: { style: 'sail', length: 6.5 } }, fishing: { description: 'Fishing boat with net', params: { style: 'fishing', length: 5, paint: 'cloth_green' } }, canoe: { description: 'Canoe', params: { style: 'canoe', length: 4 } }, shore: { description: 'Upturned on the beach', params: { upturned: true } } },
  footprint: (p) => ({ width: p.length * (p.style === 'canoe' ? 0.24 : 0.4) + (p.upturned ? 0 : 0.6), depth: p.length + 0.2, height: p.upturned ? 0.8 : p.style === 'sail' ? p.length * 1.15 : 1 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Boat'), half = b.v(p.length) / 2, beam = p.style === 'canoe' ? half * 0.24 : half * 0.38, H = p.style === 'canoe' ? 5 : Math.max(6, Math.round(half * 0.32)), wood = p.style === 'canoe' ? 'oak_bark' : 'oak_planks';
    const outline = (t: number, inset: number): Vec2[] => {
      const w = beam * (0.55 + 0.45 * t) - inset, l = half * (0.82 + 0.18 * t) - inset, st = p.style === 'canoe' ? 0.12 : 0.62, r = (n: number): number => Math.round(n * 100) / 100;
      return [[r(-w * st), r(-l)], [r(w * st), r(-l)], [r(w * 0.95), r(-l * 0.5)], [r(w), 0], [r(w * 0.85), r(l * 0.45)], [r(w * 0.45), r(l * 0.8)], [0.6, r(l)], [-0.6, r(l)], [r(-w * 0.45), r(l * 0.8)], [r(-w * 0.85), r(l * 0.45)], [r(-w), 0], [r(-w * 0.95), r(-l * 0.5)]];
    };
    const Y = (y: number): number => (p.upturned ? H - 1 - y : y);
    b.part('hull');
    for (let y = 0; y < H; y++) b.extrude('y', outline(y / (H - 1), 0), Y(y), Y(y) + 1, y === H - 2 ? p.paint : y === H - 1 ? 'dark_oak_beam' : wood);
    for (let y = 1; y < H; y++) b.extrude('y', outline(y / (H - 1), 1.3), Y(y), Y(y) + 1, wood, { mode: 'carve' });
    if (p.upturned) return b.box([-1, H, Math.round(-half * 0.7)], [1, H + 1, Math.round(half * 0.7)], 'dark_oak_beam').done();
    b.part('seats');
    const w = (z: number): number => Math.max(2, Math.floor(beam * (z > 0 ? 0.85 : 0.92)) - 1);
    for (const f of [-0.45, 0.15]) { const z = Math.round(half * f); b.box([-w(z), H - 3, z], [w(z), H - 2, z + 3], 'oak_boards'); }
    if (p.style !== 'canoe') b.box([-1, H - 1, Math.round(half) - 3], [1, H + 2, Math.round(half)], 'dark_oak_beam');
    if (p.style === 'rowboat' || p.style === 'canoe') { const x = Math.round(beam); b.part('oars').line([x - 3, H, -4], [x + 3, H + 1, 6], 0.6, 0.6, 'birch_planks', { mirror: 'x' }).box([x + 1, H, 5], [x + 4, H + 1, 10], 'birch_planks', { mirror: 'x' }); }
    if (p.style === 'fishing') b.part('gear').ellipsoid([0, H - 3, Math.round(-half * 0.15)], [beam * 0.6, 3, 5], { id: 'canvas', tint: '#B8C9A0' }, { noise: 0.8 }).box([-1, 1, Math.round(half * 0.4)], [1, H + 16, Math.round(half * 0.4) + 2], 'oak_beam').line([0, H + 14, Math.round(half * 0.4)], [0, H + 4, Math.round(-half * 0.85)], 0.6, 0.6, 'hay').box([2, 1, Math.round(-half * 0.75)], [6, H, Math.round(-half * 0.75) + 4], 'oak_boards').box([3, H, Math.round(-half * 0.75) + 1], [5, H + 1, Math.round(-half * 0.75) + 3], '#8FA3B0');
    if (p.style === 'sail') {
      const m = Math.round(half * 1.95), z = Math.round(half * 0.1);
      b.part('mast').box([-1, 1, z], [1, m, z + 2], 'oak_beam').box([0, H + 3, Math.round(-half * 0.8)], [1, H + 4, z], 'oak_beam');
      b.part('sail').extrude('x', [[z - 1, H + 4], [z - 1, m - 2], [Math.round(-half * 0.8), H + 4]], 0, 1, 'cloth_white').extrude('x', [[z + 3, m - 5], [z + 3, H + 5], [Math.round(half) - 1, H + 3]], 0, 1, 'cloth_white').box([0, Math.round(m * 0.5), -Math.round(half)], [1, Math.round(m * 0.5) + 3, z], p.paint, { mode: 'paint' }).box([1, m, z], [2, m + 2, z + 5], p.paint);
    }
    const boat = b.anchor('seat', 'seat', [0, H - 2, 2], 0).done();
    // afloat, everything rocks together
    if (p.afloat) for (const part of boat.parts) part.motion = { kind: 'float' };
    return boat;
  },
});

export const pondProp = defineModel({
  id: 'pond', name: 'Pond', category: 'prop',
  description: 'Shallow round pond with a sandy, grassy or stone edge, lying on flat ground; no terrain digging needed. Add reeds, rocks or a dock.',
  tags: ['water', 'lake', 'garden', 'oasis', 'fishing'],
  params: {
    width: { type: 'number', default: 8, min: 2, max: 30, description: 'Width in metres' },
    depth: { type: 'number', default: 6, min: 2, max: 30, description: 'Depth (Z) in metres' },
    edge: { type: 'texture', default: 'sand', description: 'Shore texture, for example sand, moss, cobblestone' },
    lilies: { type: 'boolean', default: true, description: 'Water lilies' },
  },
  presets: { garden: { description: 'Stone-edged garden pond', params: { width: 4, depth: 3.4, edge: 'cobblestone' } } },
  footprint: (p) => ({ width: p.width, depth: p.depth, height: 0.2 }),
  build(p, ctx) {
    // 0.2 m voxels: a pond is large and flat
    const b = new BlueprintBuilder(0.2, 'Pond'), a = b.v(p.width) / 2, d = b.v(p.depth) / 2, wob = ctx.rng.range(0, 6.28);
    const ring = (inset: number): Vec2[] => Array.from({ length: 24 }, (_, i) => { const q = (i / 24) * Math.PI * 2, k = 0.9 + 0.09 * Math.sin(q * 3 + wob); return [Math.round(Math.cos(q) * (a * k - inset) * 100) / 100, Math.round(Math.sin(q) * (d * k - inset) * 100) / 100]; });
    b.part('edge').extrude('y', ring(0), 0, 1, p.edge);
    b.part('water').extrude('y', ring(3), 0, 1, 'water').extrude('y', ring(Math.min(a, d) * 0.55), 0, 1, { id: 'water', shade: 0.82 });
    if (p.lilies) { b.part('lilies'); for (let i = 0; i < Math.round((a * d) / 45) + 2; i++) { const q = ctx.rng.range(0, 6.28), k = ctx.rng.range(0.3, 0.62), x = Math.round(Math.cos(q) * a * k), z = Math.round(Math.sin(q) * d * k); b.box([x, 1, z], [x + 2, 2, z + 2], '#4F9A44'); if (i % 3 === 0) b.box([x, 2, z], [x + 1, 3, z + 1], '#F3C6DA'); } }
    return b.anchor('water', 'interact', [0, 1, 0]).done();
  },
});
