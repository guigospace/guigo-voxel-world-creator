import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import type { TextureRef, Vec3 } from '../../core/types.js';
import { dec, int, limit, ring, v3 } from '../shape.js';

const CAPS: Record<'red' | 'brown' | 'glowing' | 'flat', { cap: TextureRef; spots?: string; gills: string; ratio: number }> = {
  red: { cap: 'mushroom_red', spots: '#F6F0E4', gills: '#EADFC8', ratio: 0.72 },
  brown: { cap: 'mushroom_brown', gills: '#D9C6A0', ratio: 0.62 },
  glowing: { cap: 'mushroom_blue', spots: '#D8F6FF', gills: '#9AD8F5', ratio: 0.85 },
  flat: { cap: '#C98B45', gills: '#EAD9B8', ratio: 0.3 },
};

/** One mushroom: curved stem, domed cap, pale gills, spots on the dome. */
function draw(b: BlueprintBuilder, style: keyof typeof CAPS, x: number, z: number, h: number, r: number, rng: { next(): number; range(a: number, b: number): number }): void {
  const s = CAPS[style], a = rng.next() * 6.283, lean = h * 0.07, stem = Math.max(0.5, r * 0.27), top = v3(x + Math.cos(a) * lean, h * 0.62, z + Math.sin(a) * lean), ry = Math.max(1.2, r * s.ratio);
  // caps come first: their flat underside is carved before any stem exists
  b.part('caps'); b.part('stems');
  if (r < 3) b.box([x, 0, z], [x + 1, top[1], z + 1], '#E8DFCB');
  const cy = top[1], c: Vec3 = r < 3 ? [x, cy, z] : top;
  if (r < 3) { // tiny: a stepped cap from two boxes
    const w = Math.max(1, Math.round(r));
    b.part('caps').box([c[0] - w, cy, c[2] - w], [c[0] + w + 1, cy + 1, c[2] + w + 1], s.cap).box([c[0] - w + 1, cy + 1, c[2] - w + 1], [c[0] + w, cy + 2, c[2] + w], s.cap);
    if (s.spots) b.cells([[c[0] + w - 1, cy + 1, c[2]], [c[0] - w, cy, c[2] + 1], [c[0], cy + 1, c[2] + w - 1]], s.spots);
    return;
  }
  b.part('caps').ellipsoid(c, [dec(r), dec(ry), dec(r)], s.cap).carve([c[0] - int(r) - 1, cy - int(ry) - 1, c[2] - int(r) - 1], [c[0] + int(r) + 2, cy, c[2] + int(r) + 2]);
  b.part('stems').curve([v3(x, stem * 0.6, z), v3(x + Math.cos(a) * lean * 0.2, h * 0.3, z + Math.sin(a) * lean * 0.2), v3(top[0], cy - 1, top[2])], dec(stem * 1.35), dec(stem), 'mushroom_stem', { mode: 'fill' });
  b.part('gills').cylinder([c[0], cy, c[2]], 1, dec(r * 0.86), s.gills);
  if (s.spots) {
    b.part('spots');
    const golden = 2.4, n = Math.round(9 + r * 0.5);
    for (let i = 0; i < n; i++) {
      const e = Math.asin(0.2 + 0.78 * (i / n)), q = i * golden + a, size = Math.max(0.6, r * rng.range(0.09, 0.17));
      b.ellipsoid(v3(c[0] + Math.cos(q) * Math.cos(e) * r, cy + Math.sin(e) * ry, c[2] + Math.sin(q) * Math.cos(e) * r), [dec(size), dec(size), dec(size)], s.spots, { mode: 'paint' });
    }
  }
}

export const mushroom = defineModel({
  id: 'mushroom', name: 'Mushroom', category: 'nature',
  description: 'Mushrooms from a small cluster (0.2 m) to a giant one that shades a camp (4 m or more). The glowing style lights caves and enchanted woods.',
  tags: ['fungus', 'forest', 'cave', 'fantasy', 'giant', 'glow', 'scatter'],
  params: {
    height: { type: 'number', default: 0.3, min: 0.1, max: 8, description: 'Height of the tallest in metres; above 1.5 it is a giant mushroom' },
    count: { type: 'int', default: 5, min: 1, max: 14, description: 'Number of mushrooms; the others are smaller' },
    style: { type: 'enum', default: 'red', options: ['red', 'brown', 'glowing', 'flat'], description: 'red with white dots, brown, glowing blue or flat parasol' },
  },
  presets: {
    giant: { description: 'Giant red mushroom with two young ones', params: { height: 4.5, count: 3 } },
    'glowing-giant': { description: 'Giant glowing mushroom for caves', params: { height: 3, count: 4, style: 'glowing' } },
    glowing: { description: 'Small glowing cluster', params: { style: 'glowing', count: 7 } },
  },
  footprint: (p) => { const w = 0.3 + p.height * (p.count > 1 ? 1.35 : 0.95); return { width: w, depth: w, height: p.height * 1.05 }; },
  build(p, { rng }) {
    const b = new BlueprintBuilder(p.height > 5 ? 0.2 : p.height > 1.2 ? 0.1 : 0.05, 'Mushroom'), h = Math.max(4, b.v(p.height)), R = b.v(0.15 + p.height * (p.count > 1 ? 0.66 : 0.47));
    const main = Math.min(h * 0.44, R - 1);
    const r0 = h < 9 ? Math.min(2, main) : main;
    draw(b, p.style, 0, 0, h, r0, rng);
    for (const a of ring(rng, Math.max(0, p.count - 1), 0.6)) {
      const k = rng.range(0.28, 0.5), r = h < 9 ? 1 : Math.max(1.2, main * k), [x, z] = limit(Math.cos(a) * R, Math.sin(a) * R, R - r - 1);
      draw(b, p.style, int(x), int(z), Math.max(3, h * k * rng.range(0.85, 1.2)), r, rng);
    }
    b.op({ op: 'box', from: [-R - 2, -4, -R - 2], to: [R + 2, 0, R + 2], mode: 'carve' });
    if (p.style === 'glowing') b.anchor('glow', 'light', [0, int(h * 1.1) + 2, 0], undefined, '#6FC3FF');
    if (p.height > 1.5) b.anchor('shade', 'interact', [0, 0, int(h * 0.12) + 5], 180);
    return b.done();
  },
});
