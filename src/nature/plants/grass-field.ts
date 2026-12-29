import { BlueprintBuilder } from '../../core/builder.js';
import { clamp, lerp, smoothstep } from '../../core/math.js';
import { defineModel } from '../../core/registry.js';
import type { Vec3 } from '../../core/types.js';

/** Dark at the foot, light at the tips: the depth of a dense field comes from the colours, not from shadows. */
const STYLES = {
  lush: ['#245F22', '#3F8A2E', '#79B53F'],
  green: ['#2C6A28', '#4C9436', '#86BE4C'],
  dark: ['#1D4A20', '#2F6B2B', '#548F3A'],
  dry: ['#7C6A32', '#A8914A', '#D6C078'],
  wheat: ['#86692A', '#BF9A40', '#EBCB6A'],
  autumn: ['#6A4A22', '#A66B2A', '#D99A3C'],
  snowy: ['#56705A', '#8FA797', '#EDF4F8'],
} as const;
export const FIELD_STYLES = Object.keys(STYLES) as (keyof typeof STYLES)[];
/** Fullness at which grass begins and at which it has its whole height. */
const FROM = 0.3, FULL = 0.72;

export const grassField = defineModel({
  id: 'grass-field', name: 'Grass field', category: 'nature', followsGround: 'area',
  description: 'Dense field of thick grass blades, from ankle to chest height, that people walk through. Lies on uneven ground by itself and leaves roads, water and buildings free. The wilderness makes meadows of many of these.',
  tags: ['grass', 'meadow', 'field', 'tall grass', 'plant', 'cover'],
  params: {
    width: { type: 'number', default: 8, min: 1, max: 16, description: 'Size along X in metres' },
    depth: { type: 'number', default: 8, min: 1, max: 16, description: 'Size along Z in metres' },
    height: { type: 'number', default: 0.95, min: 0.15, max: 1.8, description: 'Height of the full-grown grass in metres; 0.3 = lawn, 0.9 = waist, 1.3 = hides a child' },
    style: { type: 'enum', default: 'lush', options: FIELD_STYLES, description: 'Colours' },
    density: { type: 'number', default: 1, min: 0.2, max: 1.6, description: 'Blades per area; 1 = about 11 per square metre' },
    corners: { type: 'json', default: null, description: 'To join fields without a seam: fullness 0..1 at the corners [-x-z, +x-z, -x+z, +x+z]; below 0.3 bare, then short, from 0.7 full height. null = one field with a natural border' },
  },
  presets: {
    tall: { description: 'Chest-high grass', params: { height: 1.25 } },
    short: { description: 'Short grass', params: { height: 0.35, style: 'green' } },
    savanna: { description: 'Tall dry grass', params: { height: 1.1, style: 'dry' } },
    wheat: { description: 'Wild wheat', params: { height: 0.9, style: 'wheat', density: 1.3 } },
  },
  footprint: (p) => ({ width: p.width, depth: p.depth, height: p.height }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(0.1, 'Grass field'), nx = b.v(p.width), nz = b.v(p.depth), gap = 3 / Math.sqrt(p.density), colors = STYLES[p.style];
    const c = Array.isArray(p.corners) && p.corners.length === 4 ? p.corners.map((v) => clamp(Number(v) || 0, 0, 1)) : null, wave = rng.range(0, 6);
    const fullness = (u: number, v: number): number => {
      if (c) return lerp(lerp(c[0]!, c[1]!, u), lerp(c[2]!, c[3]!, u), v);
      const x = u * 2 - 1, z = v * 2 - 1, a = Math.atan2(z, x), r = (Math.abs(x) ** 3 + Math.abs(z) ** 3) ** (1 / 3);
      return 1.25 - r * (0.86 + 0.07 * Math.sin(a * 3 + wave) + 0.05 * Math.sin(a * 7 + wave * 2));
    };
    // two thirds of the blades are only drawn from close by
    const cells: Record<'near' | 'far', Vec3[][]> = { near: [[], [], []], far: [[], [], []] };
    let n = 0;
    for (let i = 0; i * gap < nx; i++) for (let j = 0; j * gap < nz; j++) {
      const x = Math.floor((i + rng.next()) * gap), z = Math.floor((j + rng.next()) * gap), size = rng.range(0.72, 1.12), roll = rng.next();
      if (x >= nx || z >= nz) continue;
      const f = fullness((x + 0.5) / nx, (z + 0.5) / nz) + (roll - 0.5) * 0.12;
      if (f < FROM) continue;
      const tall = Math.max(1, Math.round(b.v(p.height) * lerp(0.24, 1, smoothstep(FROM, FULL, f)) * size)), list = cells[(i + j * 2) % 3 === 0 ? 'far' : 'near'];
      const low = Math.round(tall * 0.36), mid = Math.round(tall * 0.68);
      for (let y = 0; y < tall; y++) list[y < low ? 0 : y < mid ? 1 : 2]!.push([x - (nx >> 1), y, z - (nz >> 1)]);
      n++;
    }
    if (!n) cells.far[0]!.push([0, 0, 0]);
    for (const [name, bands] of [['blades', cells.far], ['blades-near', cells.near]] as const) { b.part(name); bands.forEach((list, k) => { if (list.length) b.cells(list, colors[k]!); }); }
    const bp = b.done();
    for (const part of bp.parts) { part.solid = false; if (part.name === 'blades-near') part.detail = 'near'; }
    return bp;
  },
});
