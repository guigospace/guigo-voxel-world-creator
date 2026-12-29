import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import type { TextureRef, Vec2 } from '../../core/types.js';
import { dec, int, limit, pickTexture, ring, shaded, v3 } from '../shape.js';
import { facetedRock } from './facet.js';

const STYLES = ['boulder', 'flat', 'spire', 'mossy', 'sandstone', 'red', 'snowy', 'dark', 'cluster', 'arch'] as const;
const STONE: Record<(typeof STYLES)[number], TextureRef> = {
  boulder: 'boulder', flat: 'boulder', spire: 'boulder', mossy: 'boulder', sandstone: 'sand_rock', red: 'red_rock', snowy: 'boulder', dark: 'dark_stone', cluster: 'boulder', arch: 'red_rock',
};
/** Height / width of each style. */
const TALL: Record<(typeof STYLES)[number], number> = { boulder: 0.6, flat: 0.3, spire: 2.1, mossy: 0.58, sandstone: 0.8, red: 1.1, snowy: 0.62, dark: 0.75, cluster: 0.62, arch: 0.8 };

export const rock = defineModel({
  id: 'rock', name: 'Rock', category: 'nature',
  description: 'Angular rock from a pebble (0.2 m) to a landmark crag (12 m): boulder, flat slab, spire, mossy, layered sandstone or red rock, snowy, dark, cluster and natural arch.',
  tags: ['stone', 'boulder', 'cliff', 'desert', 'mountain', 'scatter', 'arch'],
  params: {
    size: { type: 'number', default: 1.4, min: 0.2, max: 12, description: 'Width in metres' },
    style: { type: 'enum', default: 'boulder', options: STYLES, description: 'Shape and material' },
    stone: { type: 'texture', default: '', description: 'Stone texture; empty uses the one of the style' },
  },
  presets: {
    pebble: { description: 'Small loose stone', params: { size: 0.4 } },
    mossy: { description: 'Forest boulder', params: { style: 'mossy', size: 1.8 } },
    slab: { description: 'Low flat rock to stand on', params: { style: 'flat', size: 2.6 } },
    spire: { description: 'Tall rock needle', params: { style: 'spire', size: 2.4 } },
    'desert-arch': { description: 'Natural red arch to walk under', params: { style: 'arch', size: 9 } },
    'red-butte': { description: 'Layered red desert rock', params: { style: 'red', size: 5 } },
  },
  footprint: (p) => ({ width: p.size + 0.2, depth: (p.style === 'arch' ? p.size * 0.45 : p.size) + 0.2, height: p.size * TALL[p.style] * 1.05 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(p.size < 0.7 ? 0.05 : p.size <= 5 ? 0.1 : 0.2, `Rock (${p.style})`), R = Math.max(2, b.v(p.size) / 2), h = Math.max(2, R * 2 * TALL[p.style]);
    const tex = pickTexture(p.stone, STONE[p.style]), part = (n: string): BlueprintBuilder => b.part(n);
    if (p.style === 'arch') {
      const depth = R * 0.42;
      for (const s of [-1, 1]) facetedRock(part('legs'), rng, { x: s * R * 0.66, z: 0, rx: R * 0.33, rz: depth, height: h * 0.96, bulge: 4, tex, step: 2, chip: 0.15, lean: [-s * R * 0.12, 0] });
      const y = h * 0.72;
      part('span').curve([v3(-R * 0.58, y * 0.9, 0), v3(-R * 0.25, y * 1.1, 0), v3(R * 0.25, y * 1.12, 0), v3(R * 0.58, y * 0.9, 0)], dec(h * 0.13), dec(h * 0.15), tex);
      facetedRock(b, rng, { x: 0, z: 0, rx: R * 0.62, rz: depth * 0.75, y: int(y * 1.08), height: h * 0.2, bulge: 2.5, tex, step: 2 });
      b.anchor('under', 'interact', [0, 0, 0], 0);
      return b.done();
    }
    const spire = p.style === 'spire', flat = p.style === 'flat', layered = p.style === 'sandstone' || p.style === 'red', a0 = rng.next() * 6.283;
    const lean: Vec2 = spire ? [dec(Math.cos(a0) * R * 0.3), dec(Math.sin(a0) * R * 0.3)] : [0, 0];
    const main = p.style === 'cluster' ? 0.55 : 0.82, off = p.style === 'cluster' ? R * 0.34 : R * 0.08;
    facetedRock(part('rock'), rng, {
      x: dec(Math.cos(a0) * off), z: dec(Math.sin(a0) * off), rx: R * (spire ? 0.62 : main + 0.05), rz: R * (spire ? 0.56 : main * rng.range(0.82, 1)), height: h, tex, lean,
      sides: rng.int(6, 8), bulge: spire ? 1.25 : flat ? 5 : layered ? 5 : 3.2, crown: spire ? 0.14 : flat ? 0.75 : layered ? 0.6 : 0.55, chip: spire ? 0.3 : layered ? 0.22 : 0.45, step: layered ? Math.max(1, int(h / 9)) : 1,
    });
    // smaller companions leaning on the main mass
    const n = p.style === 'cluster' ? 4 : flat ? 2 : 3;
    for (const [i, a] of ring(rng, n, 0.8).entries()) {
      const k = rng.range(0.3, 0.46) * (p.style === 'cluster' ? 1.05 : 1), r = R * k, [x, z] = limit(Math.cos(a) * R, Math.sin(a) * R, R - r);
      facetedRock(part('rubble'), rng, { x: dec(x), z: dec(z), rx: r, rz: r * rng.range(0.75, 1), height: h * (spire ? rng.range(0.15, 0.4) : rng.range(0.35, 0.65)), tex: shaded(tex, i % 2 ? 0.92 : 1.05), sides: 6, bulge: layered ? 4 : 2, chip: 0.45, mode: 'fill' });
    }
    if (p.style === 'mossy') {
      part('moss');
      for (const a of ring(rng, 3)) b.ellipsoid(v3(Math.cos(a) * R * 0.35, h * rng.range(0.75, 0.95), Math.sin(a) * R * 0.35), [dec(R * 0.55), dec(h * 0.42), dec(R * 0.55)], 'moss', { mode: 'paint', noise: 0.7, noiseSeed: rng.int(1, 999) });
    }
    if (p.style === 'snowy') part('snow').ellipsoid(v3(0, h * 1.02, 0), [dec(R * 1.05), dec(h * 0.55), dec(R * 1.05)], 'snow', { mode: 'paint', noise: 0.45, noiseSeed: rng.int(1, 999) });
    if (flat) b.anchor('top', 'spawn', [0, int(h), 0]);
    return b.done();
  },
});
