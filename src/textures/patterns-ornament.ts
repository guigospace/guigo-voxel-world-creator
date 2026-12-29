/** Decorated surfaces: wallpaper, carved trim, scales, lattice, plaid, metal plates, round logs. */
import { hash2 } from '../core/rng.js';
import { blend, definePattern, num, shade, tone } from './patterns.js';

const mod = (a: number, n: number): number => ((a % n) + n) % n;
/** Left halves (mirrored when drawn) or full tiles of small motifs, top row first: `#` main figure, `+` secondary. */
const MOTIFS: Record<string, { rows: string[]; mirror: boolean }> = {
  damask: { mirror: true, rows: ['......#', '.....##', '...+.##', '..++.#+', '.+...#+', '.#..##+', '##.##.#', '##.#..#', '.###.+#', '..##.+#', '...##.#', '+...###', '++...##', '.+.....'] },
  fleur: { mirror: true, rows: ['.....#', '....##', '....##', '.##.##', '#..#.#', '#..#.#', '.#..##', '..####', '...+++', '....##', '...#.#', '......', '......'] },
  flower: { mirror: true, rows: ['.....', '...##', '..###', '..##+', '..###', '...##', '....+', '.+..+', '..+++', '....+', '.....'] },
  diamond: { mirror: true, rows: ['.....#', '....#.', '...#..', '..#..+', '.#..++', '#..+++', '.#..++', '..#..+', '...#..', '....#.'] },
};
const CARVED: Record<string, { rows: string[]; mirror: boolean }> = {
  key: { mirror: false, rows: ['########', '#.......', '#.#####.', '#.#...#.', '#.#.#.#.', '#.###.#.', '#.....#.', '#######.', '........'] },
  arches: { mirror: true, rows: ['.....', '..###', '.#...', '#..##', '#.#..', '#.#..', '#.#..', '#.#..', '.....'] },
  rosette: { mirror: true, rows: ['######', '#.....', '#...##', '#.#.##', '#..#.#', '#.##.+', '#..#.#', '#.#.##', '#...##', '#.....'] },
  zigzag: { mirror: false, rows: ['......', '..##..', '.#..#.', '#....#', '..##..', '.#..#.', '#....#', '......'] },
  panel: { mirror: true, rows: ['.......', '.######', '.#.....', '.#.++++', '.#.+...', '.#.+...', '.#.+...', '.#.+...', '.#.++++', '.#.....', '.######'] },
};
/** Reader of a motif as a repeated tile; v grows upwards. */
function reader(m: { rows: string[]; mirror: boolean }): { width: number; height: number; at(u: number, v: number): string } {
  const h = m.rows.length, half = m.rows[0]!.length, width = m.mirror ? half * 2 - 1 : half;
  return { width, height: h, at: (u, v) => { const x = mod(u, width); return m.rows[h - 1 - mod(v, h)]![x < half ? x : width - 1 - x]!; } };
}
const choose = (set: typeof MOTIFS, id: unknown, fallback: string): ReturnType<typeof reader> => {
  const m = set[String(id ?? fallback)];
  if (!m) throw new Error(`Unknown motif "${String(id)}". Available: ${Object.keys(set).join(', ')}`);
  return reader(m);
};

definePattern({
  id: 'wallpaper', description: 'Repeated ornament over a plain wall or cloth: colours[0] = background, colours[1] = secondary detail, accent = figure',
  options: { motif: `${Object.keys(MOTIFS).map((m) => `"${m}"`).join(', ')} ("damask")`, gap: 'extra space between figures (3)', stripes: '1 = subtle vertical stripes (0)' },
  create: (c) => {
    const m = choose(MOTIFS, c.options.motif, 'damask'), gap = num(c, 'gap', 3), W = m.width + gap, H = m.height + gap, stripes = num(c, 'stripes', 0);
    const bg = c.colors[0]!, second = c.colors[1] ?? blend(bg, c.accent, 0.5);
    return (u, v) => {
      const row = Math.floor(v / H), uu = u + (mod(row, 2) ? Math.floor(W / 2) : 0), x = mod(uu, W), y = mod(v, H);
      const k = x < m.width && y < m.height ? m.at(x, y) : '.';
      return k === '#' ? c.accent : k === '+' ? second : stripes && mod(Math.floor(u / 4), 2) ? shade(bg, 0.95) : bg;
    };
  },
});
definePattern({
  id: 'carved', description: 'Relief carved in stone or wood (friezes, trims, altars): accent = carved shadow, with a light lower edge',
  options: { motif: `${Object.keys(CARVED).map((m) => `"${m}"`).join(', ')} ("key")` },
  create: (c) => {
    const m = choose(CARVED, c.options.motif, 'key');
    return (u, v) => {
      const k = m.at(u, v);
      if (k === '#') return c.accent;
      const base = tone(c, hash2(Math.floor(u / m.width), Math.floor(v / m.height), c.seed));
      return k === '+' ? blend(base, c.accent, 0.45) : m.at(u, v + 1) === '#' ? shade(base, 1.12) : base;
    };
  },
});
definePattern({
  id: 'scales', description: 'Rounded overlapping scales (fish, dragon, church roofs); accent = shadow under each scale',
  options: { width: 'scale width (6)', height: 'visible row height (4)' },
  create: (c) => {
    const w = num(c, 'width', 6), h = num(c, 'height', 4), R = w / 2;
    return (u, v) => {
      // rounded tips point down; the corners between two tips show the row below, in shadow
      for (let row = Math.floor(v / h); ; row--) {
        const uu = u + 0.5 + (mod(row, 2) ? R : 0), x = Math.abs(mod(uu, w) - R) / R, y = v + 0.5 - row * h, tip = (1 - Math.sqrt(Math.max(0, 1 - x * x))) * h;
        if (y < tip) continue;
        const base = tone(c, hash2(Math.floor(uu / w), row, c.seed));
        return y < tip + 1 ? blend(base, c.accent, 0.55) : y >= h ? blend(base, c.accent, 0.3) : y < tip + 2 ? shade(base, 1.08) : base;
      }
    };
  },
});
definePattern({
  id: 'lattice', description: 'Diamond or square leads over panes (leaded windows, trellis, quilts); accent = bars',
  options: { size: 'pane size (6)', diagonal: '1 = diamonds, 0 = squares (1)' },
  create: (c) => {
    const s = num(c, 'size', 6), diag = num(c, 'diagonal', 1);
    return (u, v) => {
      const a = diag ? u + v : u, b = diag ? u - v : v;
      return mod(a, s) === 0 || mod(b, s) === 0 ? c.accent : tone(c, hash2(Math.floor(a / s), Math.floor(b / s), c.seed));
    };
  },
});
definePattern({
  id: 'plaid', description: 'Tartan cloth: colours[0] = background, colours[1] = wide bands, accent = thin lines', options: { size: 'repeat size (12)' },
  create: (c) => {
    const s = num(c, 'size', 12), band = Math.round(s / 3), line = band + Math.round((s - band) / 2), bg = c.colors[0]!, wide = c.colors[1] ?? shade(bg, 0.6);
    return (u, v) => {
      const a = mod(u, s), b = mod(v, s), n = (a < band ? 1 : 0) + (b < band ? 1 : 0);
      return a === line || b === line ? blend(bg, c.accent, 0.75) : n === 2 ? wide : n ? blend(bg, wide, 0.5) : bg;
    };
  },
});
definePattern({
  id: 'plates', description: 'Riveted metal sheets with a lit upper edge; accent = seams and rivets', options: { width: 'sheet width (12)', height: 'sheet height (8)', rivets: 'distance between rivets, 0 = none (4)' },
  create: (c) => {
    const w = num(c, 'width', 12), h = num(c, 'height', 8), r = num(c, 'rivets', 4);
    return (u, v) => {
      const row = Math.floor(v / h), uu = u + (mod(row, 2) ? Math.floor(w / 2) : 0), x = mod(uu, w), y = mod(v, h), base = tone(c, hash2(Math.floor(uu / w), row, c.seed));
      if (x === 0 || y === 0) return blend(base, c.accent, 0.7);
      if (r && (y === 2 || y === h - 2) && mod(x - 2, r) === 0) return shade(base, 1.35);
      return y === h - 1 ? shade(base, 1.12) : base;
    };
  },
});
definePattern({
  id: 'logs', description: 'Stacked round logs, shaded from a light top to a dark joint; accent = joint', options: { width: 'log thickness (5)', length: 'log length (60)' },
  create: (c) => {
    const w = num(c, 'width', 5), l = num(c, 'length', 60);
    return (u, v) => {
      const row = Math.floor(v / w), y = mod(v, w), uu = u + Math.floor(hash2(row, 5, c.seed) * l), base = tone(c, hash2(Math.floor(uu / l), row, c.seed));
      if (y === 0) return c.accent;
      const crack = hash2(Math.floor(uu / 7), v, c.seed + 2) < 0.1 ? 0.86 : 1;
      return shade(base, (0.82 + 0.32 * (y / (w - 1))) * crack);
    };
  },
});
