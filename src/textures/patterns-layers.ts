/** Textures made of other textures: `composite` (base + masked overlays) and `weathering`. */
import { noise } from 'guigo-voxel-engine';
import { hash3 } from '../core/rng.js';
import { blend, definePattern, num, shade, type PatternContext, type PatternSample } from './patterns.js';
import { streak } from './patterns-natural.js';
import { patternOf } from './registry.js';
import type { JsonValue } from '../core/types.js';

type Mask = (u: number, v: number, x: number, y: number, z: number) => number;
interface Layer { texture: string; mask: string; amount: number; size: number; height: number; opacity: number }
const MASKS = ['patches', 'speckle', 'streaks', 'bottom', 'top', 'cracks', 'all'] as const;

function createMask(l: Layer, seed: number): Mask {
  const { amount, size } = l;
  switch (l.mask) {
    case 'all': return () => 1;
    case 'speckle': return (_u, _v, x, y, z) => (hash3(x, y, z, seed) < amount ? 1 : 0);
    case 'patches': return (_u, _v, x, y, z) => (noise(x, y, z, size, seed) * 0.75 + noise(x, y, z, size / 2.5, seed + 3) * 0.25 < 0.18 + amount * 0.64 ? 1 : 0);
    case 'cracks': return (_u, _v, x, y, z) => (Math.abs(noise(x, y, z, size, seed) - 0.5) < amount * 0.12 && noise(x, y, z, size * 1.7, seed + 5) > 0.42 ? 1 : 0);
    case 'streaks': return (u, v) => streak(u, v, amount, size * 3, seed);
    // grows from the floor (or hangs from `height`) with a ragged border
    case 'bottom': return (_u, _v, x, y, z) => (y < l.height * (0.35 + 1.1 * noise(x, y * 0.3, z, size, seed)) && hash3(x, y, z, seed) < amount * 1.6 ? 1 : 0);
    case 'top': return (_u, _v, x, y, z) => (y > l.height - size * 1.6 * noise(x, y * 0.3, z, size / 2, seed) && hash3(x, y, z, seed) < amount * 1.6 ? 1 : 0);
    default: throw new Error(`Unknown mask "${l.mask}". Available: ${MASKS.join(', ')}`);
  }
}
function readLayers(raw: JsonValue | undefined): Layer[] {
  if (!Array.isArray(raw)) throw new Error('Pattern "composite" needs options.base (texture id) and options.layers [{ texture, mask, amount }]');
  return raw.map((r) => {
    const o = (r ?? {}) as Record<string, JsonValue>, n = (k: string, d: number): number => (typeof o[k] === 'number' ? (o[k] as number) : d);
    if (typeof o.texture !== 'string') throw new Error('Composite layer needs "texture"');
    return { texture: o.texture, mask: String(o.mask ?? 'patches'), amount: n('amount', 0.4), size: n('size', 6), height: n('height', 8), opacity: n('opacity', 1) };
  });
}
let depth = 0;
/** Samplers of the referenced textures; stops textures that contain themselves. */
function nested(ref: string, c: PatternContext, salt: number): PatternSample {
  if (depth > 4) throw new Error('Composite textures nested too deeply (does one contain itself?)');
  depth++;
  try { return patternOf(ref, c.seed + salt); } finally { depth--; }
}

definePattern({
  id: 'composite', description: 'Base texture covered by other textures through masks (moss over bricks, snow over grass). `colors` is only the representative colour',
  options: {
    base: 'texture id or #RRGGBB', layers: `array of { texture, mask: ${MASKS.join('|')}, amount: 0..1 (0.4), size: patch size (6), height: voxels for bottom/top (8), opacity: 0..1 (1) }`,
  },
  create: (c) => {
    const base = nested(String(c.options.base ?? ''), c, 0);
    const layers = readLayers(c.options.layers).map((l, i) => ({ mask: createMask(l, c.seed + 31 * (i + 1)), fn: nested(l.texture, c, i + 1), opacity: l.opacity }));
    return (u, v, x, y, z) => {
      let out = base(u, v, x, y, z);
      for (const l of layers) {
        const k = l.mask(u, v, x, y, z) * l.opacity;
        if (k > 0) out = k >= 1 ? l.fn(u, v, x, y, z) : blend(out, l.fn(u, v, x, y, z), k);
      }
      return out;
    };
  },
});
definePattern({
  id: 'weathering', description: 'Aged version of another texture: vertical stains, dirty base, faded patches and cracks in the accent colour',
  options: { base: 'texture id or #RRGGBB (default: plain colours)', stains: '0..1 (0.25)', dirt: 'height of the dirty base in voxels (5)', fade: '0..1 (0.35)', cracks: '0..1 (0.2)' },
  create: (c) => {
    const base = nested(typeof c.options.base === 'string' ? c.options.base : `#${c.colors[0]!.map((v) => Math.round(255 * Math.pow(v, 1 / 2.2)).toString(16).padStart(2, '0')).join('')}`, c, 0);
    const stains = num(c, 'stains', 0.25), dirt = num(c, 'dirt', 5), fade = num(c, 'fade', 0.35), cracks = num(c, 'cracks', 0.2);
    return (u, v, x, y, z) => {
      let out = base(u, v, x, y, z);
      if (cracks && Math.abs(noise(x, y, z, 9, c.seed + 2) - 0.5) < cracks * 0.07 && noise(x, y, z, 14, c.seed + 4) > 0.5) return blend(out, c.accent, 0.75);
      if (fade && noise(x, y, z, 8, c.seed + 6) > 1 - fade * 0.75) out = shade(out, 1.09);
      const s = stains ? Math.floor(streak(u, v, stains, 18, c.seed) * 3) / 3 : 0;
      if (s > 0) out = blend(out, c.accent, 0.42 * s);
      if (dirt && y < dirt * (0.4 + 1.2 * noise(x, 0, z, 5, c.seed + 8))) out = blend(out, c.accent, 0.45);
      return out;
    };
  },
});
