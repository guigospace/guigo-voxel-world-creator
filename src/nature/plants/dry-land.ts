import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import type { Vec3 } from '../../core/types.js';
import { dec, int, limit, ring, v3 } from '../shape.js';

export const cactus = defineModel({
  id: 'cactus', name: 'Cactus', category: 'nature',
  description: 'Desert cactus: saguaro with raised arms, round barrel group or prickly pear pads.',
  tags: ['desert', 'plant', 'saguaro', 'dry'],
  params: {
    height: { type: 'number', default: 2.8, min: 0.4, max: 7, description: 'Height in metres' },
    style: { type: 'enum', default: 'saguaro', options: ['saguaro', 'barrel', 'prickly-pear'], description: 'Shape' },
    flower: { type: 'boolean', default: true, description: 'Pink flowers on the tips' },
  },
  presets: { barrel: { description: 'Low round group', params: { style: 'barrel', height: 0.6 } }, 'prickly-pear': { description: 'Flat pads', params: { style: 'prickly-pear', height: 1.3 } }, giant: { description: 'Old giant saguaro', params: { height: 5.5 } } },
  footprint: (p) => { const w = p.style === 'saguaro' ? 0.7 + p.height * 0.55 : p.height * (p.style === 'barrel' ? 2.2 : 1.35) + 0.2; return { width: w, depth: w, height: p.height * 1.05 }; },
  build(p, { rng }) {
    const b = new BlueprintBuilder(p.style !== 'saguaro' && p.height < 1.6 ? 0.05 : 0.1, 'Cactus'), h = b.v(p.height), skin = 'cactus_skin', pink = '#EE6FA6';
    const tip = (x: number, y: number, z: number): void => { if (p.flower) b.part('flowers').box([x - 1, y, z - 1], [x + 1, y + 1, z + 1], pink).cells([[x, y + 1, z]], '#F8D65C'); };
    if (p.style === 'saguaro') {
      const r = Math.max(1.5, h * 0.062), reach = b.v(0.3 + p.height * 0.27);
      b.part('trunk').curve([[0, 0, 0], v3(0, h - r, 0)], dec(r), dec(r * 0.9), skin);
      tip(0, h, 0);
      for (const [i, a] of ring(rng, rng.int(2, 4), 0.5).entries()) {
        const y = h * rng.range(0.3, 0.5), out = Math.min(reach - r, h * rng.range(0.15, 0.22) + r), up = h * rng.range(0.2, 0.36) * (i ? 1 : 1.15), ar = dec(r * 0.68), x = Math.cos(a) * out, z = Math.sin(a) * out;
        b.part('arms').curve([v3(0, y, 0), v3(x * 0.85, y + 1, z * 0.85), v3(x, y + r * 1.6, z), v3(x, y + up, z)], ar, ar, skin);
        tip(int(x), int(y + up + r * 0.68) + 1, int(z));
      }
    } else if (p.style === 'barrel') {
      const R = h * 1.05;
      for (const [i, a] of [0, ...ring(rng, 4)].entries()) {
        const r = i ? h * rng.range(0.28, 0.42) : h * 0.55, [x, z] = i ? limit(Math.cos(a) * h, Math.sin(a) * h, R - r) : [0, 0];
        b.part('barrels').ellipsoid(v3(x, r * 0.8, z), [dec(r), dec(r), dec(r)], skin);
        tip(int(x), int(r * 1.8) + 1, int(z));
      }
    } else {
      const pad = (x: number, y: number, z: number, r: number, depth: number, side: number): void => {
        const thin = Math.max(1, r * 0.3), flat = depth % 2 === 0;
        b.part('pads').ellipsoid(v3(x, y + r, z), flat ? [dec(r * 0.8), dec(r), dec(thin)] : [dec(thin), dec(r), dec(r * 0.8)], depth % 2 ? '#5C9A52' : '#4B8848');
        if (depth === 0) { tip(int(x), int(y + r * 2), int(z)); return; }
        for (const s of [-1, 1]) if (depth > 1 || s === side || rng.chance(0.6)) pad(x + (flat ? s * r * 0.62 : 0), y + r * 1.5, z + (flat ? 0 : s * r * 0.62), r * rng.range(0.68, 0.8), depth - 1, s);
      };
      pad(0, 0, 0, h * 0.21, 2, 1);
      for (const s of [-1, 1]) pad(s * h * 0.3, 0, int(rng.range(-2, 2)), h * 0.14, 1, s);
    }
    const c = h * 2;
    b.op({ op: 'box', from: [-c, -h, -c], to: [c, 0, c], mode: 'carve' });
    return b.done();
  },
});

/** Corals double as alien plants, so they live with the other odd flora. */
const CORAL = { pink: 'coral_pink', orange: 'coral_orange', violet: 'coral_violet' } as const;
export const coral = defineModel({
  id: 'coral', name: 'Coral', category: 'nature',
  description: 'Coral colony: branching, fan or tube sponge. For sea beds, beaches and strange lands.',
  tags: ['sea', 'underwater', 'reef', 'beach', 'alien'],
  params: {
    height: { type: 'number', default: 1, min: 0.3, max: 3, description: 'Height in metres' },
    style: { type: 'enum', default: 'branching', options: ['branching', 'fan', 'tubes'], description: 'Shape' },
    color: { type: 'enum', default: 'pink', options: ['pink', 'orange', 'violet'], description: 'Colour' },
  },
  presets: { fan: { description: 'Violet fan', params: { style: 'fan', color: 'violet' } }, tubes: { description: 'Orange tubes', params: { style: 'tubes', color: 'orange' } } },
  footprint: (p) => ({ width: p.height * 1.3 + 0.2, depth: p.height * 1.3 + 0.2, height: p.height }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(p.height > 1.5 ? 0.1 : 0.05, 'Coral'), h = b.v(p.height), tex = CORAL[p.color], R = h * 0.6;
    b.part('base').ellipsoid([0, 0, 0], [dec(h * 0.3), dec(h * 0.12), dec(h * 0.3)], 'boulder', { noise: 0.4 });
    b.part('coral');
    if (p.style === 'tubes') for (const [i, a] of [0, ...ring(rng, 6)].entries()) {
      const d = i ? h * 0.32 : 0, tall = int(h * (i ? rng.range(0.4, 0.8) : 0.98)), r = h * rng.range(0.09, 0.13), c: Vec3 = v3(Math.cos(a) * d, 0, Math.sin(a) * d);
      b.cylinder(c, tall, dec(r * 0.7), tex, { radiusTop: dec(r) }).carve([c[0] - 1, tall - 3, c[2] - 1], [c[0] + 2, tall, c[2] + 2]);
    } else {
      const grow = (from: Vec3, a: number, tilt: number, len: number, r: number, depth: number): void => {
        const [x, z] = limit(from[0] + Math.cos(a) * len * Math.sin(tilt), from[2] + Math.sin(a) * len * Math.sin(tilt), R - 1), to = v3(x, Math.min(h - 1, from[1] + len * Math.cos(tilt)), p.style === 'fan' ? 0 : z);
        b.line(from, to, dec(r), dec(Math.max(0.6, r * 0.8)), tex);
        if (!depth) { b.cells([[to[0], to[1] + 1, to[2]]], '#FFE3E6'); return; }
        for (const s of [-1, 1]) grow(to, p.style === 'fan' ? (s > 0 ? 0 : Math.PI) : a + s * rng.range(0.4, 1.1), rng.range(0.15, 0.75), len * rng.range(0.66, 0.85), r * 0.75, depth - 1);
      };
      for (const a of p.style === 'fan' ? [0, Math.PI, 0] : ring(rng, 4)) grow([0, 0, 0], a, rng.range(0.15, 0.7), h * 0.34, h * 0.05, 3);
    }
    b.op({ op: 'box', from: [-h, -h, -h], to: [h, 0, h], mode: 'carve' });
    return b.done();
  },
});
