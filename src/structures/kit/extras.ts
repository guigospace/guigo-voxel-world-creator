import type { TextureRef, Vec2 } from '../../core/types.js';
import type { Facade, Side } from './facade.js';
import type { BuildingKit, Mass } from './building.js';

/** Free-standing stack from y0 to y1 with cap, flue and `smoke` anchor. `x`, `z` = centre. */
export function chimneyStack(k: BuildingKit, x: number, z: number, y0: number, y1: number, o: { width?: number; depth?: number; tex?: TextureRef } = {}): void {
  const w = o.width ?? 8, d = o.depth ?? 8, x0 = Math.round(x - w / 2), z0 = Math.round(z - d / 2), tex = o.tex ?? k.style.chimney, b = k.b.part('chimney');
  b.box([x0, y0, z0], [x0 + w, y1, z0 + d], tex).box([x0 - 1, y1 - 3, z0 - 1], [x0 + w + 1, y1 - 1, z0 + d + 1], tex);
  b.box([x0 + 2, y1 - 1, z0 + 2], [x0 + w - 2, y1, z0 + d - 2], '#1C1A1A');
  b.box([x0 + 2, y1, z0 + 2], [x0 + w - 2, y1 + 3, z0 + d - 2], '#A4573C').carve([x0 + 3, y1, z0 + 3], [x0 + w - 3, y1 + 3, z0 + d - 3]);
  k.b.anchor('smoke', 'smoke', [x0 + (w >> 1), y1 + 4, z0 + (d >> 1)]);
}
/** Chimney through the roof, near the ridge. `along` and `across` are 0..1 positions over the mass. */
export function roofChimney(k: BuildingKit, m: Mass, along = 0.75, across = 0.35, o: { width?: number; above?: number } = {}): void {
  const r = m.rect, ridgeX = (m.roof?.ridge ?? 'x') === 'x', fx = ridgeX ? along : across, fz = ridgeX ? across : along;
  chimneyStack(k, r.x0 + (r.x1 - r.x0) * fx, r.z0 + (r.z1 - r.z0) * fz, m.top - 1, (m.roof?.top ?? m.top) + (o.above ?? 7), { width: o.width ?? 8 });
}
/** Masonry chimney built against an outer wall, wide at the hearth and narrower above. Reserves the wall. */
export function wallChimney(k: BuildingKit, m: Mass, side: Side, u: number, o: { width?: number; out?: number; tex?: TextureRef } = {}): void {
  const f = k.facade(m, side, 'chimney'), w = o.width ?? 13, out = o.out ?? 6, tex = o.tex ?? k.style.chimney, a = Math.round(u - w / 2), y = m.y + 15, top = (m.roof?.top ?? m.top + 10) + 7;
  k.reserve(m, side, { u0: a - 1, u1: a + w + 1, y0: 0, y1: top });
  f.box(a, 0, 0, a + w, y, out, tex);
  f.poly([[a, y], [a + 3, y + 5], [a + w - 3, y + 5], [a + w, y]], 0, out, tex);
  const p = f.area(a + 3, a + w - 3, 0, out);
  chimneyStack(k, (p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, y, top, { width: p.x1 - p.x0, depth: p.z1 - p.z0, tex });
}

export interface PorchOptions { width?: number; depth?: number; /** Underside height of the roof at the wall. */ height?: number; railing?: boolean; tex?: TextureRef; posts?: number; floor?: TextureRef | null }
/** Covered porch around `u`: deck, posts, sloped roof and optional railing. Leave 12+ voxels free in the middle. */
export function porch(k: BuildingKit, m: Mass, side: Side, u: number, o: PorchOptions = {}): void {
  const f = k.facade(m, side, 'porch'), w = o.width ?? 30, D = o.depth ?? 13, h = m.y + (o.height ?? 26), a = Math.round(u - w / 2), b = a + w, s = k.style, n = o.posts ?? Math.max(2, Math.round(w / 18) + 1);
  if (o.floor !== null) f.box(a, 0, 0, b, m.y, D, o.floor ?? s.foundation).box(Math.round(u) - 8, 0, D, Math.round(u) + 8, m.y - 1, D + 3, s.foundation);
  const step = Math.floor((w - 4) / (n - 1)), low = h - Math.round(D * 0.35);
  for (let i = 0; i < n; i++) {
    // the way to the door stays free: a middle post becomes one on each side
    const p = a + 1 + i * step, near = Math.abs(p + 1 - u) < 10 && !(i === 0 || i === n - 1);
    for (const q of near ? [Math.round(u) - 11, Math.round(u) + 9] : [p]) if (q > a + 2 || !near) f.box(q, m.y, D - 3, q + 2, low, D - 1, s.frame);
  }
  f.box(a, low - 2, D - 3, b, low, D - 1, s.frame);
  f.profile([[0, h], [0, h + 3], [D + 3, low - 1], [D + 3, low - 4]], a - 3, b + 3, o.tex ?? s.roof);
  for (const [p, q] of [[a - 3, a - 1], [b + 1, b + 3]] as const) f.profile([[0, h], [0, h + 4], [D + 3, low], [D + 3, low - 4]], p, q, s.frame);
  if (o.railing) {
    for (const [p, q] of [[a + 3, Math.round(u) - 8], [Math.round(u) + 8, b - 3]] as const) if (q - p > 3)
      f.box(p, m.y + 8, D - 3, q, m.y + 9, D - 2, s.frame).box(p + 1, m.y, D - 3, p + 2, m.y + 8, D - 2, s.frame, { repeat: { count: Math.floor((q - p) / 3), step: f.step(3) } });
    for (const p of [a + 1, b - 2]) f.box(p, m.y + 8, 0, p + 1, m.y + 9, D - 3, s.frame);
  }
}
/** Balcony with a door-sized opening left to the caller (`door` with `floor`). */
export function balcony(k: BuildingKit, m: Mass, side: Side, u: number, floor: number, o: { width?: number; depth?: number; rail?: TextureRef } = {}): void {
  const f = k.facade(m, side, 'balcony'), w = o.width ?? 26, D = o.depth ?? 9, a = Math.round(u - w / 2), y = m.y + floor * m.storey, s = k.style, rail = o.rail ?? s.frame;
  f.box(a, y - 2, 0, a + w, y, D, s.framing === 'quoins' ? s.trim : s.frame);
  for (const p of [a + 2, a + w - 4]) f.profile([[0, y - 9], [0, y - 2], [D - 2, y - 2]], p, p + 2, s.framing === 'quoins' ? s.trim : s.frame);
  f.box(a, y + 8, D - 1, a + w, y + 9, D, rail).box(a, y, D - 1, a + 1, y + 8, D, rail, { repeat: { count: Math.floor((w - 1) / 3) + 1, step: f.step(3) } });
  for (const p of [a, a + w - 1]) f.box(p, y + 8, 0, p + 1, y + 9, D, rail).box(p, y, D - 1, p + 1, y + 9, D, rail).box(p, y, Math.floor(D / 2), p + 1, y + 8, Math.floor(D / 2) + 1, rail);
}
/** Brackets under an upper storey that sticks out `out` voxels over the facade of `m`. */
export function jettyBrackets(k: BuildingKit, m: Mass, side: Side, out: number, positions: readonly number[]): void {
  const f = k.facade(m, side, 'frame');
  f.box(0, m.top - 3, 0, f.length, m.top - 2, out, k.style.frame);
  for (const p of positions) f.profile([[0, m.top - 9], [0, m.top - 2], [out, m.top - 2], [out, m.top - 4]], Math.round(p) - 1, Math.round(p) + 1, k.style.frame);
}
/** Striped cloth awning over a shop window or door. `y` = where it meets the wall. */
export function awning(k: BuildingKit, m: Mass, side: Side, u: number, y: number, width: number, o: { depth?: number; tex?: TextureRef; stripe?: TextureRef; posts?: boolean } = {}): void {
  const f = k.facade(m, side, 'porch'), D = o.depth ?? 11, a = Math.round(u - width / 2), tex = o.tex ?? k.style.cloth, stripe = o.stripe ?? 'cloth_white', drop = Math.round(D * 0.5), n = Math.ceil(width / 8);
  const shape: Vec2[] = [[0, y - 1.5], [0, y], [D, y - drop], [D, y - drop - 1.5]];
  f.profile(shape, a, a + width, tex);
  for (let i = 0; i < n; i++) { const p = a + 2 + i * 8, q = Math.min(p + 4, a + width); f.profile(shape, p, q, stripe).box(p, y - drop - 4, D - 1, q, y - drop - 1, D, stripe); f.box(p - 4 < a ? a : p - 4, y - drop - 4, D - 1, p, y - drop - 1, D, tex); }
  if (o.posts) for (const p of [a, a + width - 1]) f.box(p, 0, D - 2, p + 1, y - drop, D - 1, k.style.frame);
}

const ICONS: Record<string, string[]> = {
  mug: ['.####..', '.#####.', '.####.#', '.####.#', '.#####.', '.####..'], anvil: ['#######', '.#####.', '...##..', '..###..', '.#####.'], bread: ['..###..', '.#####.', '#.#.#.#', '#######', '.#####.'],
  sword: ['...#...', '...#...', '...#...', '...#...', '.#####.', '...#...'], potion: ['..###..', '...#...', '..###..', '.#####.', '.#####.', '..###..'], coin: ['..###..', '.#...#.', '#..#..#', '#..#..#', '.#...#.', '..###..'],
  boot: ['.###...', '.###...', '.###...', '.#####.', '.######'], fish: ['..###.#', '.######', '#######', '.######', '..###.#'], gem: ['.#####.', '#######', '.#####.', '..###..', '...#...'], book: ['###.###', '#######', '#######', '#######', '###.###'],
  cloth: ['##...##', '#######', '.#####.', '.#####.', '.#####.'], shield: ['#######', '#######', '#######', '.#####.', '..###..', '...#...'], bed: ['#......', '#.....#', '#######', '#######', '#.....#'], leaf: ['...##..', '..####.', '.#####.', '.####..', '.##....', '#......'],
};
export const SIGN_ICONS = Object.keys(ICONS);
/** Hanging sign perpendicular to the wall, with a picture on both faces. `y` = bottom of the board. */
export function hangingSign(k: BuildingKit, m: Mass, side: Side, u: number, y: number, icon: string, o: { board?: TextureRef; ink?: TextureRef } = {}): void {
  const f = k.facade(m, side, 'signs'), a = Math.round(u), rows = ICONS[icon] ?? ICONS.coin!, ink = o.ink ?? '#F2D27A', iron = 'dark_iron';
  f.box(a, y + 11, 0, a + 1, y + 12, 13, iron).box(a, y + 10, 0, a + 1, y + 11, 2, iron).box(a, y + 9, 3, a + 1, y + 11, 4, iron).box(a, y + 9, 10, a + 1, y + 11, 11, iron);
  f.box(a - 1, y, 2, a + 2, y + 9, 13, 'dark_oak_beam').box(a - 1, y + 1, 3, a + 2, y + 8, 12, o.board ?? k.style.cloth);
  picture(rows, (c, r) => { f.box(a - 1, y + 1 + r, 4 + c, a + 2, y + 2 + r, 5 + c, ink); });
}
/** Board flat on the wall, centred on `u`, with a picture. */
export function wallSign(k: BuildingKit, m: Mass, side: Side, u: number, y: number, icon: string, o: { width?: number; board?: TextureRef; ink?: TextureRef } = {}): void {
  const f = k.facade(m, side, 'signs'), w = o.width ?? 26, a = Math.round(u - w / 2), rows = ICONS[icon] ?? ICONS.coin!;
  k.reserve(m, side, { u0: a - 1, u1: a + w + 1, y0: y - 1, y1: y + 10 });
  f.box(a, y, 0, a + w, y + 9, 2, 'dark_oak_beam').box(a + 1, y + 1, 1, a + w - 1, y + 8, 2, o.board ?? k.style.cloth);
  picture(rows, (c, r) => { f.box(Math.round(u) - 3 + c, y + 1 + r, 1, Math.round(u) - 2 + c, y + 2 + r, 3, o.ink ?? '#F2D27A'); });
}
function picture(rows: string[], put: (column: number, row: number) => void): void {
  rows.forEach((line, i) => [...line].forEach((ch, c) => { if (ch === '#') put(c, rows.length - 1 - i); }));
}
/** Long cloth banner hanging from `y`. */
export function banner(k: BuildingKit, m: Mass, side: Side, u: number, y: number, o: { width?: number; length?: number; tex?: TextureRef } = {}): void {
  const f = k.facade(m, side, 'signs'), w = o.width ?? 7, h = o.length ?? 20, a = Math.round(u - w / 2), tex = o.tex ?? k.style.cloth;
  f.box(a - 1, y, 0, a + w + 1, y + 1, 2, 'dark_oak_beam').box(a, y - h, 1, a + w, y, 2, tex).box(a, y - h + 2, 1, a + w, y - h + 3, 2, 'gold');
  f.carve(Math.floor(a + w / 2) - 1, y - h, 1, Math.floor(a + w / 2) + 1, y - h + 2, 2);
}
/** Climbing plant: soft patches over the wall. */
export function ivy(k: BuildingKit, f: Facade, u: number, height: number, width: number, tex: TextureRef = 'hedge'): void {
  const r = k.rng.fork(`ivy/${f.side}/${Math.round(u)}`); k.b.part('details');
  for (let i = 0, y = 0; y < height; i++, y += 6) {
    const p = f.point(Math.round(u + r.range(-width / 4, width / 4)), y + 3, 0), w = (width / 2) * (1 - (0.55 * y) / height), flat = f.side === 'front' || f.side === 'back';
    k.b.ellipsoid(p, flat ? [w, 5, 1.6] : [1.6, 5, w], tex, { mode: 'fill', noise: 0.7, noiseSeed: r.int(1, 999) });
  }
}
