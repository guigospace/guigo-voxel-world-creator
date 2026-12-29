/** Natural layers and gradients: strata, ripples, vertical gradient, cracks. */
import { noise } from 'guigo-voxel-engine';
import { hash2, hash3 } from '../core/rng.js';
import { definePattern, num, shade, tone } from './patterns.js';

definePattern({
  id: 'gradient', description: 'Goes through the colours from bottom to top by height (dirty wall bases, leaves, flames, sky)',
  options: { from: 'height in voxels of the first colour (0)', to: 'height of the last colour (24)', dither: 'random mix between steps, 0..1 (0.6)' },
  create: (c) => {
    const a = num(c, 'from', 0), b = num(c, 'to', 24), d = num(c, 'dither', 0.6), n = c.colors.length;
    return (_u, _v, x, y, z) => {
      const t = Math.min(1, Math.max(0, (y - a) / (b - a || 1))) * (n - 1) + (hash3(x, y, z, c.seed) - 0.5) * d;
      return c.colors[Math.min(n - 1, Math.max(0, Math.round(t)))]!;
    };
  },
});
definePattern({
  id: 'strata', description: 'Horizontal rock layers that undulate (canyons, cliffs, sandstone); accent = thin dark seams',
  options: { thickness: 'average layer thickness (4)', wobble: 'undulation in voxels (3)', size: 'undulation length (24)' },
  create: (c) => {
    const th = num(c, 'thickness', 4), wob = num(c, 'wobble', 3), s = num(c, 'size', 24);
    return (_u, _v, x, y, z) => {
      const h = y + noise(x, 0, z, s, c.seed) * wob * 2 - wob, l = h / th, k = Math.floor(l);
      if (hash2(k, 7, c.seed) < 0.3 && h - k * th < 1) return c.accent;
      return tone(c, hash2(k, 0, c.seed));
    };
  },
});
definePattern({
  id: 'ripples', description: 'Soft wavy lines (dune sand, water, zen gardens); accent = crests',
  options: { size: 'distance between crests (6)', wobble: 'waviness in voxels (5)' },
  create: (c) => {
    const s = num(c, 'size', 6), w = num(c, 'wobble', 5);
    return (u, v, x, y, z) => {
      const p = (v + u * 0.25 + noise(x, y, z, 14, c.seed) * w * 2) / s, t = p - Math.floor(p);
      return t < 0.16 ? c.accent : tone(c, Math.min(0.999, (t - 0.16) / 0.84));
    };
  },
});
definePattern({
  id: 'cracked', description: 'Plates separated by thin irregular cracks (dry mud, old glaze, cooling lava); accent = cracks',
  options: { size: 'plate size (9)', width: 'crack width 0..1 (0.09)' },
  create: (c) => {
    const s = num(c, 'size', 9), w = num(c, 'width', 0.09);
    return (u, v) => {
      const gu = u / s, gv = v / s, iu = Math.floor(gu), iv = Math.floor(gv);
      let d1 = 9, d2 = 9, id = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const a = iu + i, b = iv + j, d = Math.hypot(a + hash2(a, b, c.seed) - gu, b + hash2(a, b, c.seed + 5) - gv);
        if (d < d1) { d2 = d1; d1 = d; id = hash2(a, b, c.seed + 11); } else if (d < d2) d2 = d;
      }
      const base = tone(c, id), k = d2 - d1;
      return k < w ? c.accent : k < w * 2.4 ? shade(base, 0.92) : base;
    };
  },
});
/** Shared by weathering and composite masks: vertical stains that start at random heights. */
export function streak(u: number, v: number, amount: number, length: number, seed: number): number {
  const col = hash2(u, 3, seed);
  if (col > amount) return 0;
  const k = Math.floor(v / length), start = hash2(u, k, seed + 1), t = (v - k * length) / length;
  return t < start ? 0.35 + 0.65 * (t / start) : 0;
}
