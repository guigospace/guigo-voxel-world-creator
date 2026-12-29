import { color, darken, mix, noise } from 'guigo-voxel-engine';
import { hash2, hash3 } from '../core/rng.js';
import type { JsonValue, RGB } from '../core/types.js';

/** Inputs already converted to linear colours. */
export interface PatternContext { colors: RGB[]; accent: RGB; options: Record<string, JsonValue>; seed: number }
/** u runs along the surface, v up (wall) or across (floor); x, y, z are the raw voxel coordinates. */
export type PatternSample = (u: number, v: number, x: number, y: number, z: number) => RGB;
export interface PatternDefinition { id: string; description: string; options: Record<string, string>; create(ctx: PatternContext): PatternSample }

const patterns = new Map<string, PatternDefinition>();
/** Adds a pattern usable by any texture definition. */
export function definePattern(def: PatternDefinition): PatternDefinition {
  if (patterns.has(def.id)) throw new Error(`Pattern "${def.id}" is already registered`);
  patterns.set(def.id, def);
  return def;
}
export const listPatterns = (): PatternDefinition[] => [...patterns.values()];
export function getPattern(id: string): PatternDefinition {
  const p = patterns.get(id);
  if (!p) throw new Error(`Unknown pattern "${id}". Available: ${[...patterns.keys()].join(', ')}`);
  return p;
}

/** Numeric option with default. */
export const num = (ctx: PatternContext, key: string, fallback: number): number => {
  const v = ctx.options[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
};
/** Picks a tone by a value in [0, 1). */
export const tone = (ctx: PatternContext, t: number): RGB => ctx.colors[Math.min(ctx.colors.length - 1, Math.max(0, Math.floor(t * ctx.colors.length)))]!;
export const blend = (a: RGB, b: RGB, t: number): RGB => mix(a, b, t) as RGB;
export const shade = (c: RGB, f: number): RGB => darken(c, f) as RGB;
export const toRgb = (hex: string): RGB => color(hex) as RGB;
const mod = (a: number, n: number): number => ((a % n) + n) % n;

definePattern({ id: 'solid', description: 'Single colour', options: {}, create: (c) => () => c.colors[0]! });
definePattern({
  id: 'speckle', description: 'Per-voxel random tones; accent appears with chance `accentChance`', options: { accentChance: '0..1 (0)' },
  create: (c) => { const p = num(c, 'accentChance', 0); return (_u, _v, x, y, z) => (p && hash3(x, y, z, c.seed + 9) < p ? c.accent : tone(c, hash3(x, y, z, c.seed))); },
});
definePattern({
  id: 'blotches', description: 'Soft patches of the tones (soil, plaster, grass, stone faces)', options: { size: 'patch size in voxels (5)', accentChance: 'isolated accent voxels, 0..1 (0)' },
  create: (c) => {
    const s = num(c, 'size', 5), p = num(c, 'accentChance', 0);
    return (_u, _v, x, y, z) => {
      if (p && hash3(x, y, z, c.seed + 9) < p) return c.accent;
      return tone(c, Math.min(0.999, Math.max(0, (noise(x, y, z, s, c.seed) - 0.5) * 1.7 + 0.5 + (hash3(x, y, z, c.seed) - 0.5) * 0.15)));
    };
  },
});
definePattern({
  id: 'bricks', description: 'Running-bond bricks or stone blocks with accent mortar', options: { width: 'brick length (4)', height: 'brick height (2)', mortar: 'joint thickness, 0 = none (1)' },
  create: (c) => {
    const w = num(c, 'width', 4), h = num(c, 'height', 2), m = num(c, 'mortar', 1), W = w + m, H = h + m;
    return (u, v) => {
      const row = Math.floor(v / H), uu = u + (row & 1 ? Math.floor(W / 2) : 0), col = Math.floor(uu / W);
      return mod(v, H) >= h || mod(uu, W) >= w ? c.accent : tone(c, hash2(col, row, c.seed));
    };
  },
});
definePattern({
  id: 'planks', description: 'Boards running along u with staggered ends; accent = gaps', options: { width: 'board width (3)', length: 'board length (16)', gap: 'draw gaps, 0 or 1 (1)' },
  create: (c) => {
    const w = num(c, 'width', 3), l = num(c, 'length', 16), g = num(c, 'gap', 1);
    return (u, v) => {
      const row = Math.floor(v / w), uu = u + Math.floor(hash2(row, 3, c.seed) * l), col = Math.floor(uu / l), base = tone(c, hash2(col, row, c.seed));
      if (g && (mod(uu, l) === 0 || (w > 2 && mod(v, w) === 0))) return blend(base, c.accent, 0.6);
      return shade(base, 0.94 + 0.12 * hash2(Math.floor(uu / 3), v, c.seed + 1));
    };
  },
});
definePattern({
  id: 'boards', description: 'Vertical boards (walls, doors, palisades); accent = gaps', options: { width: 'board width (3)' },
  create: (c) => {
    const w = num(c, 'width', 3);
    return (u, v) => { const col = Math.floor(u / w), base = tone(c, hash2(col, 0, c.seed)); return mod(u, w) === 0 ? blend(base, c.accent, 0.6) : shade(base, 0.93 + 0.14 * hash2(u, Math.floor(v / 3), c.seed)); };
  },
});
definePattern({
  id: 'shingles', description: 'Overlapping roof tiles; accent = lower edge shadow', options: { width: 'tile width (4)', height: 'row height (3)' },
  create: (c) => {
    const w = num(c, 'width', 4), h = num(c, 'height', 3);
    return (u, v) => {
      const row = Math.floor(v / h), uu = u + (row & 1 ? Math.floor(w / 2) : 0), base = tone(c, hash2(Math.floor(uu / w), row, c.seed));
      return mod(v, h) === 0 ? blend(base, c.accent, 0.55) : mod(uu, w) === 0 ? blend(base, c.accent, 0.3) : base;
    };
  },
});
definePattern({
  id: 'cobble', description: 'Irregular rounded stones with accent joints', options: { size: 'stone size (4)', joint: 'joint width 0..1 (0.16)' },
  create: (c) => {
    const s = num(c, 'size', 4), joint = num(c, 'joint', 0.16);
    return (u, v) => {
      const gu = u / s, gv = v / s, iu = Math.floor(gu), iv = Math.floor(gv);
      let d1 = 9, d2 = 9, id = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const a = iu + i, b = iv + j, d = Math.hypot(a + 0.2 + 0.6 * hash2(a, b, c.seed) - gu, b + 0.2 + 0.6 * hash2(a, b, c.seed + 5) - gv);
        if (d < d1) { d2 = d1; d1 = d; id = hash2(a, b, c.seed + 11); } else if (d < d2) d2 = d;
      }
      return d2 - d1 < joint ? c.accent : tone(c, id);
    };
  },
});
definePattern({
  id: 'tiles', description: 'Square floor tiles, checkered when there are two or more tones; accent = grout', options: { size: 'tile size (4)', grout: 'grout width (1)', checker: '1 = strict checkerboard (1)' },
  create: (c) => {
    const s = num(c, 'size', 4), g = num(c, 'grout', 1), S = s + g, k = num(c, 'checker', 1);
    return (u, v) => {
      if (mod(u, S) >= s || mod(v, S) >= s) return c.accent;
      const a = Math.floor(u / S), b = Math.floor(v / S);
      return k ? c.colors[mod(a + b, c.colors.length)]! : tone(c, hash2(a, b, c.seed));
    };
  },
});
definePattern({
  id: 'stripes', description: 'Repeating bands of the tones', options: { width: 'band width (3)', direction: '"u" or "v" ("u")' },
  create: (c) => { const w = num(c, 'width', 3), vertical = c.options.direction === 'v'; return (u, v) => c.colors[mod(Math.floor((vertical ? v : u) / w), c.colors.length)]!; },
});
definePattern({
  id: 'fibers', description: 'Fine strands (bark, thatch, wood grain, fur); accent = dark strands', options: { length: 'strand length (6)', direction: '"v" or "u" ("v")', accentChance: '0..1 (0.15)' },
  create: (c) => {
    const l = num(c, 'length', 6), p = num(c, 'accentChance', 0.15), along = c.options.direction === 'u';
    return (u, v) => {
      const a = along ? v : u, b = along ? u : v, k = Math.floor((b + hash2(a, 1, c.seed) * l) / l), t = hash2(a, k, c.seed);
      return t < p ? c.accent : tone(c, (t - p) / (1 - p));
    };
  },
});
definePattern({
  id: 'veins', description: 'Blotchy base crossed by accent veins (marble, ore, lava, magic rock)', options: { size: 'vein spacing (7)', width: 'vein width 0..1 (0.06)' },
  create: (c) => {
    const s = num(c, 'size', 7), w = num(c, 'width', 0.06);
    return (_u, _v, x, y, z) => (Math.abs(noise(x, y, z, s, c.seed) - 0.5) < w ? c.accent : tone(c, noise(x, y, z, s * 0.7, c.seed + 3) * 0.999));
  },
});
definePattern({
  id: 'image', description: 'Pixel image repeated over the surface (one pixel per voxel)',
  options: { width: 'pixels per row', pixels: 'array of "#RRGGBB" row by row from the top, or indexes into `colors`' },
  create: (c) => {
    const raw = c.options.pixels, w = Math.floor(num(c, 'width', 0));
    if (!Array.isArray(raw) || w < 1 || !raw.length || raw.length % w) throw new Error('Pattern "image" needs options.width and options.pixels (width x height entries)');
    const px = raw.map((p) => (typeof p === 'number' ? c.colors[p] : toRgb(String(p))));
    if (px.some((p) => !p)) throw new Error('Pattern "image": a pixel index is outside `colors`');
    const h = raw.length / w;
    return (u, v) => px[(h - 1 - mod(Math.floor(v), h)) * w + mod(Math.floor(u), w)]!;
  },
});
