import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import type { Vec3 } from '../../core/types.js';
import { dec, int, ring, v3 } from '../shape.js';

const WOOD = { oak: 'oak_bark', birch: 'birch_bark', pine: 'pine_bark', dead: 'dead_wood' } as const;
const woodParam = { type: 'enum', default: 'oak', options: ['oak', 'birch', 'pine', 'dead'], description: 'Bark' } as const;

export const fallenLog = defineModel({
  id: 'fallen-log', name: 'Fallen log', category: 'nature',
  description: 'Trunk lying along X, solid or hollow, with branch stubs, moss and shelf mushrooms. Cover, bridge or bench in forests.',
  tags: ['wood', 'forest', 'trunk', 'moss', 'cover'],
  params: {
    length: { type: 'number', default: 3, min: 0.8, max: 10, description: 'Length in metres (X)' },
    diameter: { type: 'number', default: 0.6, min: 0.2, max: 2.4, description: 'Diameter in metres' },
    wood: woodParam,
    moss: { type: 'boolean', default: true, description: 'Moss and mushrooms on the top' },
    hollow: { type: 'boolean', default: false, description: 'Open tube; walkable above 2.2 m of diameter' },
  },
  presets: { giant: { description: 'Huge hollow log to walk through', params: { length: 8, diameter: 2.4, hollow: true } }, birch: { description: 'Clean birch trunk', params: { wood: 'birch', moss: false, diameter: 0.35 } } },
  footprint: (p) => ({ width: p.length + 0.1, depth: p.diameter * 1.5 + 0.4, height: p.diameter * 1.3 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(p.diameter > 1.4 ? 0.1 : 0.05, 'Fallen log'), n = b.v(p.length), r = Math.max(2, b.v(p.diameter) / 2), y = Math.floor(r), x0 = -Math.floor(n / 2), bark = WOOD[p.wood];
    b.part('trunk').cylinder([x0, y, 0], n, dec(r), bark, { axis: 'x', radiusTop: dec(r * 0.88) });
    b.part('ends').cylinder([x0, y, 0], 1, dec(r * 0.8), 'log_end', { axis: 'x' }).cylinder([x0 + n - 1, y, 0], 1, dec(r * 0.7), 'log_end', { axis: 'x' });
    b.cylinder([x0, y, 0], 1, dec(r * 0.45), '#A87A48', { axis: 'x' }).cylinder([x0 + n - 1, y, 0], 1, dec(r * 0.4), '#A87A48', { axis: 'x' });
    b.part('stubs');
    for (let i = 0; i < 3; i++) {
      const x = int(x0 + n * (0.2 + 0.28 * i + rng.range(-0.05, 0.05))), s = i % 2 ? 1 : -1;
      b.line([x, y + 1, 0], v3(x + r * 0.5, y + r * 1.15, s * r * 1.25), dec(r * 0.3), dec(Math.max(0.5, r * 0.18)), bark);
    }
    if (p.moss) {
      b.part('moss');
      for (let i = 0; i < 4; i++) b.ellipsoid(v3(x0 + n * rng.range(0.1, 0.9), y + r, rng.range(-r, r) * 0.4), [dec(n * 0.11), dec(r * 0.55), dec(r * 0.8)], 'moss', { mode: 'paint', noise: 0.7, noiseSeed: rng.int(1, 99) });
      b.part('mushrooms');
      for (let i = 0; i < 3; i++) { const x = int(x0 + n * (0.55 + i * 0.09)), my = y + (i % 2) * 2 - 1; b.box([x, my, int(r * 0.92)], [x + 3, my + 1, int(r * 0.92) + 2], '#D9A45C'); }
    }
    if (p.hollow) {
      b.part('hollow').op({ op: 'cylinder', base: [x0 - 1, y, 0], height: n + 2, radius: dec(r * 0.76), axis: 'x', mode: 'carve' });
      b.anchor('inside', 'interact', [0, int(r * 0.3), 0], 90);
    } else b.anchor('sit', 'seat', [0, int(r * 1.9), 0], 0);
    return b.done();
  },
});

export const stump = defineModel({
  id: 'stump', name: 'Tree stump', category: 'nature',
  description: 'Cut tree stump with rings and roots, optionally with an axe left in it. Clearings, sawmills and camps; works as a seat.',
  tags: ['wood', 'forest', 'seat', 'axe', 'sawmill'],
  params: {
    diameter: { type: 'number', default: 0.7, min: 0.3, max: 3, description: 'Diameter of the cut in metres' },
    height: { type: 'number', default: 0.45, min: 0.15, max: 2, description: 'Height in metres' },
    wood: woodParam,
    axe: { type: 'boolean', default: false, description: 'Axe stuck on the top' },
  },
  presets: { chopping: { description: 'Chopping block with an axe', params: { axe: true } }, giant: { description: 'Remains of a giant tree', params: { diameter: 2.4, height: 0.9 } } },
  footprint: (p) => ({ width: p.diameter * 2 + 0.1, depth: p.diameter * 2 + 0.1, height: p.height + (p.axe ? 0.6 : 0.1) }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(p.diameter > 1.4 ? 0.1 : 0.05, 'Stump'), r = Math.max(3, b.v(p.diameter) / 2), h = Math.max(3, b.v(p.height)), bark = WOOD[p.wood];
    b.part('trunk').cylinder([0, 0, 0], h, dec(r * 1.12), bark, { radiusTop: dec(r) });
    b.part('roots');
    for (const a of ring(rng, 6)) b.line(v3(Math.cos(a) * r * 0.7, h * 0.4, Math.sin(a) * r * 0.7), v3(Math.cos(a) * r * rng.range(1.45, 1.8), 0, Math.sin(a) * r * rng.range(1.45, 1.8)), dec(r * 0.24), 0.5, bark);
    b.part('rings');
    for (const [k, tex] of [[0.84, '#CDA56E'], [0.62, '#B58A55'], [0.44, '#CDA56E'], [0.2, '#B58A55']] as const) b.cylinder([0, h - 1, 0], 1, dec(r * k), tex);
    if (p.axe) {
      const y = h;
      b.part('axe').box([0, y - 1, -1], [1, y + 3, 3], 'iron').line([0, y + 2, 1], [6, y + 8, 1], 0.6, 0.6, 'oak_beam');
    }
    const c = int(r * 3);
    b.part('ground-cut').carve([-c, -h, -c], [c, 0, c]);
    b.anchor('sit', 'seat', [0, h, 0] as Vec3, 0);
    return b.done();
  },
});
