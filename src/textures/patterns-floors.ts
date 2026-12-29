/** Floor and masonry layouts: herringbone, parquet, weave, hexagons, ashlar, mosaic. */
import { hash2 } from '../core/rng.js';
import { blend, definePattern, num, shade, tone } from './patterns.js';

const mod = (a: number, n: number): number => ((a % n) + n) % n;

definePattern({
  id: 'herringbone', description: 'Zigzag of interlocked strips (wood floors, brick paving); accent = gaps',
  options: { width: 'strip width (2)', length: 'strip length, a multiple of the width (8)', gap: 'draw gaps, 0 or 1 (1)' },
  create: (c) => {
    const w = Math.max(1, num(c, 'width', 2)), n = Math.max(2, Math.round(num(c, 'length', 8) / w)), g = num(c, 'gap', 1);
    return (u, v) => {
      const i = Math.floor(u / w), j = Math.floor(v / w), k = mod(i - j, 2 * n), flat = k < n;
      const a = flat ? i - k : i, b = flat ? j : j + k - n, base = tone(c, hash2(a, b * 2 + (flat ? 0 : 1), c.seed));
      const edge = flat ? mod(v, w) === 0 || (k === 0 && mod(u, w) === 0) : mod(u, w) === 0 || (k === 2 * n - 1 && mod(v, w) === 0);
      if (g && w > 1 && edge) return blend(base, c.accent, 0.5);
      return shade(base, flat ? 1.03 : 0.93);
    };
  },
});
definePattern({
  id: 'parquet', description: 'Square panels of strips whose direction alternates; accent = gaps and optional frame',
  options: { strip: 'strip width (2)', count: 'strips per panel (4)', frame: 'frame around each panel in voxels, 0 = none (0)' },
  create: (c) => {
    const w = num(c, 'strip', 2), n = num(c, 'count', 4), f = num(c, 'frame', 0), S = w * n + 1, P = S + f;
    return (u, v) => {
      const pu = Math.floor(u / P), pv = Math.floor(v / P), a = mod(u, P), b = mod(v, P);
      if (f && (a < f || b < f)) return shade(tone(c, 0.999), a === 0 || b === 0 ? 0.82 : 1);
      const x = a - f, y = b - f, turn = mod(pu + pv, 2) === 1, along = turn ? y : x, across = turn ? x : y;
      if (x === S - 1 || y === S - 1) return blend(c.colors[0]!, c.accent, 0.65);
      const s = Math.floor(across / w), base = tone(c, hash2(pu * 7 + s, pv, c.seed));
      if (w > 2 && mod(across, w) === 0) return blend(base, c.accent, 0.35);
      return shade(base, (turn ? 0.93 : 1.02) + 0.05 * hash2(Math.floor(along / 4), pu + across, c.seed + 2));
    };
  },
});
definePattern({
  id: 'basket', description: 'Over-under weave (wicker, mats, baskets, canvas); accent = shadow between strands',
  options: { width: 'strand width (2)', length: 'visible strand length (4)' },
  create: (c) => {
    const w = num(c, 'width', 2), l = num(c, 'length', 4);
    return (u, v) => {
      const row = Math.floor(v / w), uu = u + (mod(row, 2) ? Math.floor(l / 2) : 0), k = mod(uu, l), base = tone(c, hash2(Math.floor(uu / l), row, c.seed));
      if (k === 0) return blend(base, c.accent, 0.6);
      return mod(v, w) === 0 && w > 1 ? shade(base, 0.86) : base;
    };
  },
});
definePattern({
  id: 'hexagons', description: 'Hexagonal tiles (floors, honeycomb); accent = joints',
  options: { size: 'distance between centres (7)', joint: 'joint width in voxels (1)' },
  create: (c) => {
    const s = num(c, 'size', 7), joint = num(c, 'joint', 1), rowH = s * 0.866;
    return (u, v) => {
      const r0 = Math.round(v / rowH);
      let d1 = 1e9, d2 = 1e9, cu = 0, cr = 0;
      for (let r = r0 - 1; r <= r0 + 1; r++) {
        const off = mod(r, 2) * 0.5, q0 = Math.round(u / s - off);
        for (let q = q0 - 1; q <= q0 + 1; q++) {
          const d = Math.hypot(u - (q + off) * s, v - r * rowH);
          if (d < d1) { d2 = d1; d1 = d; cu = q; cr = r; } else if (d < d2) d2 = d;
        }
      }
      return d2 - d1 < joint ? c.accent : tone(c, hash2(cu, cr, c.seed));
    };
  },
});
definePattern({
  id: 'ashlar', description: 'Cut stone blocks of mixed sizes, two half rows merging at random; accent = joints',
  options: { width: 'average block length (8)', height: 'full row height without joint (5)' },
  create: (c) => {
    const w = num(c, 'width', 8), h = num(c, 'height', 5), H = h + 1, half = Math.ceil(H / 2);
    return (u, v) => {
      const row = Math.floor(v / H), y = mod(v, H), uu = u + Math.floor(hash2(row, 1, c.seed) * w * 2), cell = Math.floor(uu / (w * 2)), x = mod(uu, w * 2);
      // each cell is split at a random point into two blocks; one of them may be two half-height blocks
      const cut = Math.round(w * (0.6 + 0.8 * hash2(cell, row, c.seed + 1))), right = x >= cut, split = hash2(cell * 2 + (right ? 1 : 0), row, c.seed + 2) < 0.35;
      if (y === H - 1 || x === 0 || x === cut || (split && y === half - 1)) return c.accent;
      const sub = split && y >= half ? 1 : 0;
      return tone(c, hash2(cell * 4 + (right ? 2 : 0) + sub, row, c.seed + 3));
    };
  },
});
definePattern({
  id: 'mosaic', description: 'Small tesserae arranged in a repeated panel; the first colours are the figure, the last one the background, accent = grout',
  options: { tile: 'tessera size (2)', panel: 'panel size in tesserae (12)', motif: '"rings", "star", "waves" or "random" ("rings")', grout: '0 or 1 (1)' },
  create: (c) => {
    const t = num(c, 'tile', 2), n = num(c, 'panel', 12), g = num(c, 'grout', 1), S = t + g, motif = c.options.motif ?? 'rings', last = c.colors.length - 1;
    const pick = (a: number, b: number): number => {
      const x = mod(a, n) - (n - 1) / 2, y = mod(b, n) - (n - 1) / 2, d = Math.hypot(x, y), R = n / 2;
      if (motif === 'random') return Math.floor(hash2(a, b, c.seed) * (last + 1));
      if (motif === 'waves') return mod(Math.floor((b + 1.4 * Math.sin((a / n) * 2 * Math.PI)) / 1.5), last + 1);
      if (motif === 'star') {
        const an = Math.atan2(y, x), r = R * (0.62 + 0.34 * Math.cos(an * 8));
        return d < R * 0.22 ? 0 : d < r ? Math.min(1, last) : d > R * 0.98 && last > 1 ? last - 1 : last;
      }
      return d >= R * 0.97 ? last : Math.min(last, Math.floor((d / (R * 0.97)) * last));
    };
    return (u, v) => {
      if (g && (mod(u, S) >= t || mod(v, S) >= t)) return c.accent;
      const a = Math.floor(u / S), b = Math.floor(v / S);
      return shade(c.colors[pick(a, b)]!, 0.92 + 0.16 * hash2(a, b, c.seed + 4));
    };
  },
});
