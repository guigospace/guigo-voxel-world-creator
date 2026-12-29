import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import type { Vec3 } from '../../core/types.js';
import { int, ring, v3 } from '../shape.js';

/** Solid colours only: these plants are instanced by the hundreds and every colour change costs triangles. */
const GRASS = {
  green: { base: '#4A8236', tip: '#6FAE4C', blades: 9 },
  lush: { base: '#3C7530', tip: '#62A644', blades: 13 },
  dry: { base: '#A08F4B', tip: '#C9B86C', blades: 8 },
  wheat: { base: '#A88D3E', tip: '#E0C264', blades: 9 },
  snowy: { base: '#7E9480', tip: '#E9F1F6', blades: 7 },
  dark: { base: '#2F5A2B', tip: '#4C8038', blades: 9 },
} as const;
const GRASS_STYLES = Object.keys(GRASS) as (keyof typeof GRASS)[];

export const grassTuft = defineModel({
  id: 'grass-tuft', name: 'Grass tuft', category: 'nature',
  description: 'Small tuft of grass blades, very cheap to repeat. Scatter many with few seeds to cover meadows and the foot of trees and walls.',
  tags: ['grass', 'plant', 'meadow', 'scatter'],
  params: {
    height: { type: 'number', default: 0.4, min: 0.15, max: 1.5, description: 'Tallest blade in metres' },
    style: { type: 'enum', default: 'green', options: GRASS_STYLES, description: 'Colour and density of the blades' },
  },
  presets: {
    meadow: { description: 'Short lush tuft', params: { height: 0.35, style: 'lush' } },
    savanna: { description: 'Tall dry grass', params: { height: 0.9, style: 'dry' } },
  },
  footprint: (p) => { const w = 0.5 + p.height * 0.35; return { width: w, depth: w, height: p.height }; },
  build(p, { rng }) {
    const g = GRASS[p.style], b = new BlueprintBuilder(0.05, 'Grass tuft'), h = b.v(p.height), r = 4 + h * 0.12;
    b.part('blades');
    for (const [i, a] of ring(rng, g.blades, 0.9).entries()) {
      const d = r * Math.sqrt(rng.next()) * 0.85, x = int(Math.cos(a) * d), z = int(Math.sin(a) * d), tall = i === 0 ? h : Math.max(2, int(h * rng.range(0.45, 0.95)));
      const mid = Math.max(1, int(tall * 0.55)), lean = d > r * 0.35 ? 1 : 0, dx = int(Math.cos(a) * lean), dz = int(Math.sin(a) * lean);
      b.box([x, 0, z], [x + 1, mid, z + 1], g.base, { mode: 'fill' }).box([x + dx, mid, z + dz], [x + dx + 1, tall, z + dz + 1], g.tip, { mode: 'fill' });
    }
    return b.done();
  },
});

type Bloom = 'daisy' | 'poppy' | 'tulip' | 'lavender' | 'bluebell' | 'sunflower' | 'rose';
const KINDS = ['mixed', 'daisy', 'poppy', 'tulip', 'lavender', 'bluebell', 'sunflower', 'rose'] as const;
const STEM = '#4C8A3A', LEAF = '#5FA246';
/** Typical stem height in voxels of 5 cm. */
const STEM_HEIGHT: Record<Bloom, number> = { daisy: 6, poppy: 7, tulip: 7, lavender: 5, bluebell: 6, sunflower: 26, rose: 9 };
const plus = (x: number, y: number, z: number): Vec3[] => [[x + 1, y, z], [x - 1, y, z], [x, y, z + 1], [x, y, z - 1]];

function bloom(b: BlueprintBuilder, kind: Bloom, x: number, y: number, z: number, tone: number): void {
  const pick = (...c: string[]): string => c[tone % c.length]!;
  switch (kind) {
    case 'daisy': b.cells(plus(x, y, z), pick('#F6F3EA', '#FBE7F0', '#F6F3EA')).cells([[x, y, z]], '#F0BE36'); return;
    case 'poppy': b.box([x - 1, y, z - 1], [x + 2, y + 1, z + 2], pick('#D93A2B', '#E34B34', '#E8702F')).cells([[x, y + 1, z]], '#2B2326'); return;
    case 'tulip': b.box([x, y, z], [x + 2, y + 3, z + 2], pick('#E2476B', '#F2B632', '#B04CC0', '#EF7A3A')); return;
    case 'lavender': b.box([x, y, z], [x + 1, y + 4, z + 1], pick('#8E6BD1', '#7C5AC2')).cells([[x + 1, y + 1, z], [x - 1, y + 2, z]], '#A98BE2'); return;
    case 'bluebell': b.cells([[x, y, z], [x + 1, y - 1, z], [x, y - 1, z + 1], [x - 1, y - 2, z]], pick('#4D74D9', '#6B8CE8')); return;
    case 'sunflower':
      b.box([x - 2, y - 2, z + 1], [x + 3, y + 3, z + 2], '#F2B92E').box([x - 3, y - 1, z + 1], [x + 4, y + 2, z + 2], '#F7CB45').box([x - 1, y - 3, z + 1], [x + 2, y + 4, z + 2], '#F7CB45');
      b.box([x - 1, y - 1, z + 1], [x + 2, y + 2, z + 3], '#5A3A1E'); return;
    case 'rose': b.box([x - 1, y, z - 1], [x + 1, y + 2, z + 1], pick('#C22340', '#F0B7C4', '#F4EDE4')).cells([[x, y + 2, z]], pick('#E04A62', '#FAD6DE', '#FFFFFF'));
  }
}

export const flowers = defineModel({
  id: 'flowers', name: 'Flowers', category: 'nature',
  description: 'Small patch of flowers of one kind or a wild mix. Use for meadows, gardens, graves, window fronts and path borders.',
  tags: ['flower', 'plant', 'garden', 'meadow', 'scatter', 'sunflower', 'tulip'],
  params: {
    kind: { type: 'enum', default: 'mixed', options: KINDS, description: 'Flower species; mixed combines the small ones' },
    count: { type: 'int', default: 7, min: 1, max: 30, description: 'Number of flowers' },
    size: { type: 'number', default: 0.8, min: 0.3, max: 3, description: 'Width of the patch in metres' },
  },
  presets: {
    meadow: { description: 'Wild mix', params: { kind: 'mixed', count: 9, size: 1 } },
    sunflowers: { description: 'Tall sunflowers looking to the front', params: { kind: 'sunflower', count: 4, size: 1.2 } },
    lavender: { description: 'Dense lavender patch', params: { kind: 'lavender', count: 18, size: 0.9 } },
  },
  footprint: (p) => ({ width: p.size + 0.2, depth: p.size + 0.2, height: p.kind === 'sunflower' || p.kind === 'mixed' ? 1.5 : 0.6 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(0.05, 'Flowers'), r = b.v(p.size) / 2 - 1, used: [number, number][] = [], gap = p.kind === 'sunflower' ? 6 : 3;
    for (let i = 0; i < p.count; i++) {
      let x = 0, z = 0;
      for (let tries = 0; tries < 12; tries++) {
        const a = rng.next() * 6.283, d = Math.sqrt(rng.next()) * r;
        x = int(Math.cos(a) * d); z = int(Math.sin(a) * d);
        if (used.every(([ux, uz]) => Math.hypot(ux - x, uz - z) >= gap)) break;
      }
      used.push([x, z]);
      const kind: Bloom = p.kind === 'mixed' ? rng.pick(['daisy', 'daisy', 'poppy', 'tulip', 'lavender', 'bluebell']) : p.kind;
      const h = Math.max(2, int(STEM_HEIGHT[kind] * rng.range(0.75, 1.15)));
      b.part('stems').box([x, 0, z], [x + 1, h, z + 1], STEM);
      if (kind === 'sunflower') b.box([x + 1, int(h * 0.4), z], [x + 4, int(h * 0.4) + 1, z + 2], LEAF).box([x - 3, int(h * 0.6), z], [x, int(h * 0.6) + 1, z + 2], LEAF);
      else if (kind !== 'daisy') b.box([x + (i % 2 ? 1 : -1), 0, z], [x + (i % 2 ? 2 : 0), Math.min(3, h), z + 1], LEAF, { mode: 'fill' });
      bloom(b.part('blooms'), kind, x, h, z, rng.int(0, 11));
    }
    return b.done();
  },
});

const FERN = { green: ['#3F8038', '#56994A'], dark: ['#2C6236', '#3C7A44'], autumn: ['#A5682C', '#C48A3C'] } as const;
export const fern = defineModel({
  id: 'fern', name: 'Fern', category: 'nature',
  description: 'Fern with arching fronds for forest floors, cave mouths and shaded ruins.',
  tags: ['plant', 'forest', 'undergrowth', 'jungle', 'scatter'],
  params: {
    size: { type: 'number', default: 1, min: 0.4, max: 3, description: 'Width in metres' },
    style: { type: 'enum', default: 'green', options: ['green', 'dark', 'autumn'], description: 'Colour of the fronds' },
  },
  presets: { jungle: { description: 'Large dark fern', params: { size: 1.8, style: 'dark' } }, autumn: { description: 'Rusty fern', params: { style: 'autumn' } } },
  footprint: (p) => ({ width: p.size + 0.1, depth: p.size + 0.1, height: p.size * 0.6 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(p.size > 1.6 ? 0.1 : 0.05, 'Fern'), r = Math.max(4, b.v(p.size) / 2), tones = FERN[p.style];
    b.part('fronds');
    for (const [i, a] of ring(rng, rng.int(7, 8), 0.3).entries()) {
      const len = r * rng.range(0.82, 0.97), up = r * (i % 2 ? 0.62 : 0.9), c = Math.cos(a), s = Math.sin(a), cells: Vec3[] = [];
      const n = Math.ceil(len);
      for (let k = 1; k <= n; k++) {
        const t = k / n, y = up * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.72) * 1.05, w = Math.round(Math.sin(t * Math.PI) * r * (k % 3 ? 0.17 : 0.24));
        for (let j = -w; j <= w; j++) cells.push(v3(c * t * len - s * j, y - Math.abs(j) * 0.3, s * t * len + c * j));
      }
      b.cells(cells.filter((v) => v[1] >= 0), tones[i % 2]!, { mode: 'fill' });
    }
    return b.done();
  },
});

export const reeds = defineModel({
  id: 'reeds', name: 'Reeds', category: 'nature',
  description: 'Clump of reeds, optionally with brown cattails, for the edge of rivers, ponds and swamps.',
  tags: ['plant', 'water', 'swamp', 'river', 'cattail', 'scatter'],
  params: {
    height: { type: 'number', default: 1.4, min: 0.5, max: 3, description: 'Height in metres' },
    width: { type: 'number', default: 0.8, min: 0.3, max: 3, description: 'Width of the clump in metres' },
    cattails: { type: 'boolean', default: true, description: 'Brown seed heads on some stems' },
    dry: { type: 'boolean', default: false, description: 'Straw coloured' },
  },
  presets: { dry: { description: 'Winter reeds', params: { dry: true } }, bank: { description: 'Wide low clump', params: { width: 1.8, height: 1.1 } } },
  footprint: (p) => ({ width: p.width + 0.15, depth: p.width + 0.15, height: p.height }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(0.05, 'Reeds'), h = b.v(p.height), r = b.v(p.width) / 2 - 1, n = Math.min(40, Math.round(6 + p.width * 8));
    const tones = p.dry ? ['#B59E5C', '#C9B36E'] : ['#55813A', '#6C9A48'];
    for (let i = 0; i < n; i++) {
      const a = rng.next() * 6.283, d = Math.sqrt(rng.next()) * r, x = int(Math.cos(a) * d), z = int(Math.sin(a) * d), tall = int(h * rng.range(0.5, 1));
      const head = p.cattails && i % 3 === 0;
      b.part('stems').box([x, 0, z], [x + 1, head ? int(h * 0.72) : tall, z + 1], tones[i % 2]!, { mode: 'fill' });
      if (head) { const y = int(h * rng.range(0.7, 0.82)); b.box([x, int(h * 0.6), z], [x + 1, y, z + 1], tones[1]!).part('cattails').box([x, y, z], [x + 2, y + 5, z + 2], '#6B4426').box([x, y + 5, z], [x + 1, y + 7, z + 1], tones[1]!); }
    }
    return b.done();
  },
});

export const lilyPads = defineModel({
  id: 'lily-pads', name: 'Lily pads', category: 'nature',
  description: 'Floating leaves with a few white or pink water lilies. Place it at the water surface height, not on the ground.',
  tags: ['water', 'plant', 'pond', 'swamp', 'lily', 'scatter'],
  params: {
    size: { type: 'number', default: 2, min: 0.6, max: 5, description: 'Width of the group in metres' },
    count: { type: 'int', default: 6, min: 1, max: 20, description: 'Number of leaves' },
    blooms: { type: 'boolean', default: true, description: 'With flowers' },
  },
  presets: { swamp: { description: 'Leaves only', params: { blooms: false, count: 9, size: 2.6 } } },
  footprint: (p) => ({ width: p.size, depth: p.size, height: 0.25 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(0.05, 'Lily pads'), R = b.v(p.size) / 2;
    for (const [i, a] of ring(rng, p.count, 0.8).entries()) {
      const r = Math.min(R * 0.45, rng.range(3, 6)), d = (R - r - 1) * Math.sqrt(rng.range(0.1, 1)), x = int(Math.cos(a) * d), z = int(Math.sin(a) * d);
      b.part('pads').cylinder([x, 0, z], 1, int(r), i % 2 ? '#4C8F42' : '#3F7E3B').carve([x, 0, z], [x + 1, 1, z + int(r) + 1]);
      if (p.blooms && i % 3 === 0) b.part('blooms').cells(plus(x - 1, 1, z), i % 2 ? '#F6F1EA' : '#F2A9C4').cells([[x - 1, 1, z], [x - 1, 2, z]], '#F4CE57');
    }
    return b.done();
  },
});
