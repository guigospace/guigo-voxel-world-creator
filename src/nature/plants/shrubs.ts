import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import type { TextureRef, Vec3 } from '../../core/types.js';
import { dec, int, ring, shaded, v3 } from '../shape.js';

const BUSH_STYLES = ['round', 'berry', 'flowering', 'dry', 'topiary', 'topiary-cone', 'autumn', 'snowy', 'tropical'] as const;
const BUSH_LEAVES: Record<(typeof BUSH_STYLES)[number], TextureRef> = {
  round: 'canopy_oak', berry: 'canopy_cypress', flowering: 'canopy_jungle', dry: 'dead_wood', topiary: 'hedge', 'topiary-cone': 'hedge', autumn: 'canopy_autumn', snowy: 'canopy_pine', tropical: 'canopy_jungle',
};

/** Single-voxel dots on the surface of an ellipsoid, upper half. */
function dots(b: BlueprintBuilder, c: Vec3, r: Vec3, count: number, rng: { next(): number }, tex: string): void {
  const cells: Vec3[] = [];
  for (let i = 0; i < count; i++) {
    const a = rng.next() * 6.283, e = Math.asin(rng.next() * 0.95);
    cells.push(v3(c[0] + Math.cos(a) * Math.cos(e) * r[0], c[1] + Math.sin(e) * r[1], c[2] + Math.sin(a) * Math.cos(e) * r[2]));
  }
  b.cells(cells, tex);
}

export const bush = defineModel({
  id: 'bush', name: 'Bush', category: 'nature',
  description: 'Shrub: natural round, with berries, flowering, dry branches, clipped topiary, autumn, snowy or tropical leaves. Undergrowth, gardens and yards.',
  tags: ['shrub', 'plant', 'garden', 'topiary', 'undergrowth', 'berries', 'scatter'],
  params: {
    size: { type: 'number', default: 1.2, min: 0.4, max: 3.5, description: 'Width in metres' },
    style: { type: 'enum', default: 'round', options: BUSH_STYLES, description: 'Shape and leaves' },
    bloom: { type: 'string', default: '#EE8FB5', description: 'Colour (#RRGGBB) of the flowers in style flowering' },
  },
  presets: Object.fromEntries(BUSH_STYLES.map((style) => [style, { description: `Style ${style}`, params: { style } }])),
  footprint: (p) => ({ width: p.size + 0.1, depth: p.size + 0.1, height: p.size * (p.style.startsWith('topiary') ? 1.7 : 0.95) }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(p.size < 0.8 ? 0.05 : 0.1, 'Bush'), R = Math.max(3, b.v(p.size) / 2), leaves = BUSH_LEAVES[p.style];
    if (p.style === 'topiary' || p.style === 'topiary-cone') {
      const t = Math.max(1, R * 0.16);
      b.part('trunk').cylinder([0, 0, 0], int(R * 1.1), dec(t), 'oak_bark');
      if (p.style === 'topiary') b.part('leaves').ellipsoid(v3(0, R * 1.05, 0), [dec(R * 0.92), dec(R * 0.92), dec(R * 0.92)], leaves).ellipsoid(v3(0, R * 2.4, 0), [dec(R * 0.55), dec(R * 0.55), dec(R * 0.55)], leaves);
      else b.part('leaves').cylinder(v3(0, R * 0.3, 0), int(R * 2.7), dec(R * 0.92), leaves, { radiusTop: 0.5 });
      return b.done();
    }
    if (p.style === 'dry') {
      b.part('branches');
      for (const [i, a] of ring(rng, 9).entries()) {
        const d = R * rng.range(0.55, 0.92), y = R * rng.range(0.7, 1.5), mid = v3(Math.cos(a) * d * 0.5, y * 0.6, Math.sin(a) * d * 0.5);
        b.curve([[0, 0, 0], mid, v3(Math.cos(a) * d, y, Math.sin(a) * d)], 0.6, 0.5, shaded(leaves, i % 2 ? 1.05 : 0.85));
        b.line(mid, v3(Math.cos(a + 0.8) * d * 0.9, y * 0.8, Math.sin(a + 0.8) * d * 0.9), 0.5, 0.5, leaves);
      }
      b.op({ op: 'box', from: [int(-R) - 2, -3, int(-R) - 2], to: [int(R) + 2, 0, int(R) + 2], mode: 'carve' });
      return b.done();
    }
    const lumps: [Vec3, Vec3][] = [[v3(0, R * 0.62, 0), [dec(R * 0.74), dec(R * 0.7), dec(R * 0.74)]]];
    for (const a of ring(rng, rng.int(4, 5))) { const s = R * rng.range(0.42, 0.56); lumps.push([v3(Math.cos(a) * R * 0.43, s * rng.range(0.7, 1.4), Math.sin(a) * R * 0.43), [dec(s), dec(s * 0.95), dec(s)]]); }
    lumps.forEach(([c, r], i) => b.part('leaves').ellipsoid(c, r, shaded(leaves, i ? rng.range(0.86, 1) : 1.08), { noise: 0.35, noiseScale: 2.5, noiseSeed: rng.int(1, 999), mode: 'fill' }));
    if (p.style === 'berry') for (const [c, r] of lumps) dots(b.part('berries'), c, r, int(R * 1.1), rng, '#D3303A');
    if (p.style === 'flowering') for (const [c, r] of lumps) dots(b.part('blooms'), c, r, int(R * 2.2), rng, p.bloom);
    if (p.style === 'snowy') for (const [c, r] of lumps) b.part('snow').ellipsoid(v3(c[0], c[1] + r[1], c[2]), [r[0], dec(r[1] * 0.8), r[2]], 'snow', { mode: 'paint' });
    if (p.style === 'tropical') {
      b.part('fronds');
      for (const [i, a] of ring(rng, 8).entries()) b.curve([v3(0, R * 0.8, 0), v3(Math.cos(a) * R * 0.55, R * 1.55, Math.sin(a) * R * 0.55), v3(Math.cos(a) * R * 0.92, R * 1.1, Math.sin(a) * R * 0.92)], 1, 0.5, shaded('frond', i % 2 ? 1.1 : 0.92));
    }
    b.op({ op: 'box', from: [int(-R) - 2, int(-R), int(-R) - 2], to: [int(R) + 2, 0, int(R) + 2], mode: 'carve' });
    return b.done();
  },
});

export const hedge = defineModel({
  id: 'hedge', name: 'Hedge', category: 'nature',
  followsGround: true,
  description: 'Straight hedge running along X: clipped garden wall, flowering or wild. Chain several for gardens and mazes.',
  tags: ['garden', 'wall', 'plant', 'fence', 'maze'],
  params: {
    length: { type: 'number', default: 3, min: 0.5, max: 16, description: 'Length in metres (X)' },
    height: { type: 'number', default: 1.1, min: 0.3, max: 4, description: 'Height in metres' },
    thickness: { type: 'number', default: 0.6, min: 0.3, max: 2, description: 'Thickness in metres (Z)' },
    style: { type: 'enum', default: 'clipped', options: ['clipped', 'flowering', 'wild', 'snowy'], description: 'clipped has straight faces, wild is uneven' },
  },
  presets: { low: { description: 'Low border', params: { height: 0.5, thickness: 0.4 } }, maze: { description: 'Tall maze wall', params: { height: 2.4, thickness: 0.8 } }, wild: { description: 'Uneven field hedge', params: { style: 'wild', height: 1.4, thickness: 1 } } },
  footprint: (p) => ({ width: p.length, depth: p.thickness + 0.1, height: p.height + 0.1 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(0.1, 'Hedge'), n = Math.max(3, b.v(p.length)), h = Math.max(3, b.v(p.height)), d = Math.max(3, b.v(p.thickness)), x0 = -Math.floor(n / 2), z0 = -Math.floor(d / 2);
    const x1 = x0 + n, z1 = z0 + d;
    if (p.style === 'wild') {
      b.part('leaves').solid(true).box([x0, 0, z0 + 1], [x1, int(h * 0.7), z1 - 1], 'hedge');
      const r = Math.min(n / 2, Math.max(2.5, h * 0.42)), steps = Math.max(1, Math.round(n / (r * 1.1)));
      for (let i = 0; i < steps; i++) { const x = steps === 1 ? 0 : x0 + r + ((n - 2 * r) * i) / (steps - 1); b.ellipsoid(v3(x, h * rng.range(0.52, 0.66), 0), [dec(r), dec(h * 0.4), dec(d / 2)], shaded('canopy_oak', rng.range(0.88, 1.08)), { noise: 0.5, noiseSeed: rng.int(1, 999) }); }
      b.carve([x0 - 9, 0, z0 - 9], [x0, h * 2, z1 + 9]).carve([x1, 0, z0 - 9], [x1 + 9, h * 2, z1 + 9]);
    } else {
      b.part('leaves').solid(true).box([x0, 1, z0], [x1, h, z1], 'hedge').part('foot').box([x0 + 1, 0, z0 + 1], [x1 - 1, 1, z1 - 1], 'oak_bark');
      // a few leaves escape the clipped faces
      const loose: Vec3[] = [];
      for (let i = 0; i < n * 0.5; i++) loose.push([rng.int(x0, x1 - 1), h, rng.int(z0, z1 - 1)]);
      b.part('leaves').cells(loose, '#4F8C45');
      if (p.style === 'snowy') b.part('snow').box([x0, h, z0], [x1, h + 1, z1], 'snow');
      if (p.style === 'flowering') {
        const cells: Vec3[] = [];
        for (let i = 0; i < n * h * 0.12; i++) cells.push([rng.int(x0, x1 - 1), rng.int(2, h - 1), rng.chance(0.5) ? z0 : z1 - 1]);
        b.part('blooms').cells(cells.slice(0, cells.length >> 1), '#F2A7C3').cells(cells.slice(cells.length >> 1), '#F7F1EA');
      }
    }
    return b.done();
  },
});

export const bamboo = defineModel({
  id: 'bamboo', name: 'Bamboo', category: 'nature',
  description: 'Clump of tall jointed bamboo canes with light leaf sprays. Eastern gardens and tropical forests.',
  tags: ['plant', 'jungle', 'asian', 'garden', 'forest'],
  params: {
    height: { type: 'number', default: 5, min: 1.5, max: 12, description: 'Height in metres' },
    width: { type: 'number', default: 1.8, min: 0.6, max: 5, description: 'Width of the clump in metres' },
    canes: { type: 'int', default: 9, min: 2, max: 30, description: 'Number of canes' },
  },
  presets: { young: { description: 'Short thin clump', params: { height: 2.5, width: 1, canes: 6 } }, thicket: { description: 'Dense tall thicket', params: { height: 7, width: 3, canes: 20 } } },
  footprint: (p) => ({ width: p.width + 0.6, depth: p.width + 0.6, height: p.height }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(0.1, 'Bamboo'), h = b.v(p.height), r = b.v(p.width) / 2 - 1.5;
    for (const [i, a] of ring(rng, p.canes, 0.8).entries()) {
      const d = r * Math.sqrt(rng.range(0.03, 1)), x = int(Math.cos(a) * d), z = int(Math.sin(a) * d), tall = int(h * rng.range(0.68, 0.98)), tone = i % 3 === 0 ? '#A9B95A' : '#8DAE48';
      const lx = int(Math.cos(a) * 1.4), lz = int(Math.sin(a) * 1.4), bend = int(tall * 0.62);
      b.part('canes').box([x, 0, z], [x + 1, bend, z + 1], tone).box([x + lx, bend, z + lz], [x + lx + 1, tall, z + lz + 1], tone);
      for (let y = 5; y < tall - 2; y += 7) { const o = y >= bend ? 1 : 0; b.cells([[x + lx * o, y, z + lz * o]], '#5E7D2E'); }
      for (let k = 0; k < 6; k++) {
        const y = int(tall * (0.5 + k * 0.1)), s = rng.next() * 6.283, o = y >= bend ? 1 : 0, from = v3(x + lx * o, y, z + lz * o);
        b.part('leaves').line(from, v3(from[0] + Math.cos(s) * 4, y + 1, from[2] + Math.sin(s) * 4), 1.1, 0.5, k % 2 ? '#7DB04A' : '#66993D', { mode: 'fill' });
      }
    }
    return b.done();
  },
});
