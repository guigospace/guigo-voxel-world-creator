import type { TextureRef, Vec2 } from '../../core/types.js';
import { rectDepth, rectWidth, SIDES, type Rect, type Side } from './facade.js';
import type { BuildingKit, Mass } from './building.js';
import { brace } from './walls.js';
import { windowAt } from './windows.js';

export const ROOF_KINDS = ['gable', 'hip', 'gambrel', 'pyramid', 'flat'] as const;
export type RoofKind = (typeof ROOF_KINDS)[number];

export interface RoofOptions {
  kind?: RoofKind;
  /** Direction of the ridge; default the longest side. */
  ridge?: 'x' | 'z';
  /** Rise per voxel of half span. */
  pitch?: number;
  overhang?: number;
  tex?: TextureRef; trim?: TextureRef; thickness?: number; swept?: boolean;
  /** Voxels the roof is extended (or cut, when negative) on a side instead of the overhang. Use 0 where a wing touches a taller mass. */
  ends?: Partial<Record<Side, number>>;
  /** Sides without overhang nor barge board, closed by a gable wall: row houses and parapets. */
  flush?: readonly Side[];
  /** Texture of the triangular walls; default the upper wall. */
  gable?: TextureRef;
  /** Small window in each gable, default true when it fits. */
  gableWindow?: boolean;
  /** Crossed boards at the ridge ends. */
  finials?: boolean;
}
export interface RoofInfo { kind: RoofKind; ridge: 'x' | 'z'; rect: Rect; y: number; top: number; heightAt(x: number, z: number): number }

/** Plain underside: attics are rarely seen and textures cost triangles. */
const UNDER = '#6B4B2E';
type Profile = readonly Vec2[];
const STRAIGHT: Profile = [[0, 0], [1, 1]], SWEPT: Profile = [[0, 0], [0.22, 0.13], [0.42, 0.34], [1, 1]], GAMBREL: Profile = [[0, 0], [0.12, 0.08], [0.42, 0.68], [1, 1]];
const at = (p: Profile, t: number): number => {
  for (let i = 1; i < p.length; i++) if (t <= p[i]![0]) { const a = p[i - 1]!, b = p[i]!; return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]); }
  return 1;
};

/** Pattern size for the roofs of a building, the same on every wing. Declare all the masses before the first roof. */
export function roofScale(k: BuildingKit): number {
  const area = k.masses.reduce((sum, m) => sum + rectWidth(m.rect) * rectDepth(m.rect), 0);
  return area > 12500 ? 2 : area > 7500 ? 1.5 : 1;
}
/** Bigger tiles on big roofs keep the pattern readable and the geometry light. */
const coarser = (t: TextureRef, scale: number): TextureRef => (scale === 1 ? t : typeof t === 'string' ? { id: t, scale } : { ...t, scale: (t.scale ?? 1) * scale });

/** Roof over a mass with overhanging eaves, barge boards, ridge cap and closed gables. Returns its surface for chimneys and dormers. */
export function roof(k: BuildingKit, m: Mass, o: RoofOptions = {}): RoofInfo { return (m.roof = drawRoof(k, m, o)); }
function drawRoof(k: BuildingKit, m: Mass, o: RoofOptions): RoofInfo {
  const s = k.style, kind = o.kind ?? s.roofKind, tex = coarser(o.tex ?? s.roof, roofScale(k)), trim = o.trim ?? s.frame, e = o.overhang ?? s.overhang, pitch = o.pitch ?? s.pitch, b = k.b;
  const W = rectWidth(m.rect), D = rectDepth(m.rect), ridge = o.ridge ?? (W >= D ? 'x' : 'z');
  const out = (side: Side): number => o.ends?.[side] ?? (o.flush?.includes(side) ? 0 : e), r = m.rect;
  const rect: Rect = { x0: r.x0 - out('left'), x1: r.x1 + out('right'), z0: r.z0 - out('back'), z1: r.z1 + out('front') };
  if (kind === 'flat') return flatRoof(k, m, tex);
  if (kind === 'hip' || kind === 'pyramid') {
    const span = Math.min(rectWidth(rect), rectDepth(rect)) / 2, rise = Math.round(span * pitch), th = Math.max(o.thickness ?? s.roofThickness, Math.ceil(pitch) + 1);
    const y = m.top + th - 1 - Math.round(((e + 1) / span) * rise), RW = rectWidth(rect), RD = rectDepth(rect);
    b.part('roof').roof(kind, [rect.x0, rect.z0], [rect.x1, rect.z1], y, rise, UNDER, { thickness: th }).roof(kind, [rect.x0, rect.z0], [rect.x1, rect.z1], y, rise, tex, { thickness: Math.ceil(pitch) + 1 });
    // eave board and ridge cap
    b.part('roof-trim').box([rect.x0, y - 1, rect.z0], [rect.x1, y, rect.z0 + 1], trim).box([rect.x0, y - 1, rect.z1 - 1], [rect.x1, y, rect.z1], trim)
      .box([rect.x0, y - 1, rect.z0], [rect.x0 + 1, y, rect.z1], trim).box([rect.x1 - 1, y - 1, rect.z0], [rect.x1, y, rect.z1], trim);
    const cx = (rect.x0 + rect.x1) / 2, cz = (rect.z0 + rect.z1) / 2, hx = kind === 'hip' ? Math.max(0, (RW - RD) / 2) : 0, hz = kind === 'hip' ? Math.max(0, (RD - RW) / 2) : 0, apex = y + rise;
    if (hx + hz > 5) b.box([Math.round(cx - hx) - 1, apex - 1, Math.round(cz - hz) - 1], [Math.round(cx + hx) + 1, apex + 1, Math.round(cz + hz) + 1], trim);
    m.roofTop = apex;
    const heightAt = (x: number, z: number): number => {
      const ex = Math.min(x - rect.x0 + 1, rect.x1 - x), ez = Math.min(z - rect.z0 + 1, rect.z1 - z);
      return y + Math.round(Math.min(1, kind === 'pyramid' ? Math.min(ex / (RW / 2), ez / (RD / 2)) : Math.min(ex, ez) / span) * rise);
    };
    return { kind, ridge, rect, y, top: apex, heightAt };
  }
  // gable family: one profile extruded along the ridge
  const c0 = ridge === 'x' ? rect.z0 : rect.x0, c1 = ridge === 'x' ? rect.z1 : rect.x1, half = (c1 - c0) / 2, mid = (c0 + c1) / 2;
  const a0 = ridge === 'x' ? rect.x0 : rect.z0, a1 = ridge === 'x' ? rect.x1 : rect.z1, axis = ridge;
  const profile = kind === 'gambrel' ? GAMBREL : (o.swept ?? s.swept) ? SWEPT : STRAIGHT, rise = Math.round(half * pitch);
  const steep = Math.max(...profile.slice(1).map((p, i) => ((p[1] - profile[i]![1]) * rise) / ((p[0] - profile[i]![0]) * half)));
  const th = Math.max(o.thickness ?? s.roofThickness, Math.ceil(steep) + 1), wallT = Math.max(0.01, (half - (ridge === 'x' ? D : W) / 2) / half);
  const y = Math.round(m.top + th - 1 - at(profile, wallT) * rise), apex = y + rise;
  const slab = (up: number, down: number): Vec2[] => {
    const left = profile.map(([t, h]): Vec2 => [c0 + t * half, y + h * rise]), right = profile.slice(0, -1).reverse().map(([t, h]): Vec2 => [c1 - t * half, y + h * rise]);
    const line = [...left, ...right];
    return [...line.map(([u, v]): Vec2 => [u, v + up]), ...line.slice().reverse().map(([u, v]): Vec2 => [u, v - down])];
  };
  b.part('roof').extrude(axis, slab(0, th), a0, a1, UNDER).extrude(axis, slab(0, Math.max(Math.ceil(steep) + 0.6, th - 2)), a0, a1, tex);
  b.part('roof-trim');
  const ends: [Side, number, number][] = ridge === 'x' ? [['left', a0, a0 + 2], ['right', a1 - 2, a1]] : [['back', a0, a0 + 2], ['front', a1 - 2, a1]];
  for (const [side, p, q] of ends) if (o.ends?.[side] === undefined && !o.flush?.includes(side)) b.extrude(axis, slab(1, th + 1), p, q, trim);
  const cap = (x0: number, x1: number, h0: number, h1: number, w: number): void => { const u = Math.round(mid); if (axis === 'x') b.box([x0, h0, u - w], [x1, h1, u + w], trim); else b.box([u - w, h0, x0], [u + w, h1, x1], trim); };
  cap(a0, a1, apex - 1, apex + 1, 1);
  // gable walls, only where the roof ends over the wall
  const g = o.gable ?? s.wall, slopeAt = (u: number): number => y + at(profile, Math.max(0, Math.min(1, Math.min(u - c0, c1 - u) / half))) * rise;
  for (const [side] of ends) {
    if (o.ends?.[side] !== undefined) continue;
    const f = k.facade(m, side, 'gables'), L = f.length, ts = profile.map((p) => p[0]).filter((t) => t > wallT), us = [0, ...ts.map((t) => t * half - (half - L / 2))];
    const up = us.map((u): Vec2 => [u, slopeAt(mid - L / 2 + u) - 1]), down = up.slice(0, -1).reverse().map(([u, v]): Vec2 => [L - u, v]);
    f.poly([[0, m.top], ...up, ...down, [L, m.top]], -Math.min(2, m.wall), 0, g);
    const height = apex - m.top;
    if (s.framing === 'timber' && height > 14 && !o.flush?.includes(side)) {
      const ff = k.facade(m, side, 'frame'), y0 = m.top + Math.round(height * 0.42), lim = (v: number): number => { let u = 0; while (u < L / 2 && slopeAt(mid - L / 2 + u) - 2 < v) u++; return u; };
      const uu = lim(y0 + 2);
      ff.box(uu, y0, 0, L - uu, y0 + 2, 1, s.frame).box(Math.round(L / 2) - 1, y0, 0, Math.round(L / 2) + 1, apex - th, 1, s.frame);
      for (const q of [0.2, 0.8]) { const u = Math.round(L * q); if (slopeAt(mid - L / 2 + u) - 3 > m.top + 6) ff.box(u - 1, m.top, 0, u + 1, Math.min(y0, Math.round(slopeAt(mid - L / 2 + u)) - 3), 1, s.frame); }
      brace(ff, [uu + 3, m.top + 1], [Math.min(L * 0.5 - 7, uu + 13), y0], s.frame); brace(ff, [L - uu - 3, m.top + 1], [Math.max(L * 0.5 + 7, L - uu - 13), y0], s.frame);
    }
    if ((o.gableWindow ?? !o.flush?.includes(side)) && height > 20 && k.isFree(m, side, { u0: L / 2 - 5, u1: L / 2 + 5, y0: m.top + 4, y1: m.top + 14 }))
      windowAt(k, k.facade(m, side), L / 2, m.top + 5, { width: 7, height: 8, shutters: null, box: false, style: s.window === 'arched' ? 'arched' : 'cross' });
  }
  if (o.finials) for (const [side, p, q] of ends) if (o.ends?.[side] === undefined) {
    b.part('roof-trim');
    for (const sgn of [1, -1]) b.extrude(axis, [[mid - 1.5 * sgn, apex - 2], [mid + 1.5 * sgn, apex - 2], [mid + 9 * sgn, apex + 9], [mid + 6 * sgn, apex + 10]], p, q, trim);
  }
  m.roofTop = apex;
  return { kind, ridge, rect, y, top: apex, heightAt: (x, z) => Math.floor(slopeAt((ridge === 'x' ? z : x) + 0.5)) };
}

/** Flat terrace with parapet and projecting beams (desert houses, towers). */
export function flatRoof(k: BuildingKit, m: Mass, tex: TextureRef = k.style.roof, o: { parapet?: number; beams?: boolean } = {}): RoofInfo {
  const r = m.rect, p = o.parapet ?? 7, b = k.b, t = k.style.wall;
  b.part('roof').box([r.x0, m.top - 2, r.z0], [r.x1, m.top + 1, r.z1], tex)
    .box([r.x0, m.top, r.z0], [r.x1, m.top + p, r.z0 + 2], t).box([r.x0, m.top, r.z1 - 2], [r.x1, m.top + p, r.z1], t)
    .box([r.x0, m.top, r.z0 + 2], [r.x0 + 2, m.top + p, r.z1 - 2], t).box([r.x1 - 2, m.top, r.z0 + 2], [r.x1, m.top + p, r.z1 - 2], t);
  // stepped corners and drain gaps
  for (const x of [r.x0, r.x1 - 5]) for (const z of [r.z0, r.z1 - 5]) {
    b.box([x, m.top + p, z === r.z0 ? z : z + 3], [x + 5, m.top + p + 3, z === r.z0 ? z + 2 : z + 5], t).box([x === r.x0 ? x : x + 3, m.top + p, z], [x === r.x0 ? x + 2 : x + 5, m.top + p + 3, z + 5], t);
  }
  if (o.beams ?? true) for (const side of ['front', 'back'] as const) {
    const f = k.facade(m, side, 'roof-trim'), n = Math.max(2, Math.floor((f.length - 12) / 9)), gap = Math.floor((f.length - 12) / n), start = Math.floor((f.length - gap * (n - 1)) / 2) - 1;
    f.box(start, m.top - 5, 0, start + 2, m.top - 3, 5, k.style.frame, { repeat: { count: n, step: f.step(gap) } });
  }
  m.roofTop = m.top + p + 3;
  return { kind: 'flat', ridge: 'x', rect: r, y: m.top, top: m.roofTop, heightAt: () => m.top + 1 };
}

/** Stepped parapet over a gable (brick town houses). Use it on a `flush` side. */
export function steppedGable(k: BuildingKit, m: Mass, info: RoofInfo, side: Side, o: { tex?: TextureRef; window?: boolean } = {}): void {
  const tex = o.tex ?? k.style.wall, f = k.facade(m, side, 'gables'), L = f.length, h = info.top - m.top + 4, n = Math.max(3, Math.round(L / 14)), run = L / 2 / (n + 0.5);
  for (let i = 0; i <= n; i++) {
    const a = Math.round(i * run), y1 = m.top + Math.round((h * (i + 1)) / (n + 1)) + 2;
    f.box(a, m.top, -3, L - a, y1, 0, tex).box(a, y1, -3, a + Math.ceil(run) + 1, y1 + 2, 1, k.style.trim).box(L - a - Math.ceil(run) - 1, y1, -3, L - a, y1 + 2, 1, k.style.trim);
  }
  f.box(Math.floor(L / 2) - 2, info.top + 6, -3, Math.ceil(L / 2) + 2, info.top + 11, 1, k.style.trim);
  if (h > 22 && o.window !== false) windowAt(k, k.facade(m, side), L / 2, m.top + 6, { width: 7, height: 10, shutters: null, box: false, wall: 3 });
}

export interface DormerOptions { width?: number; height?: number; /** Distance from the wall face to the dormer front, default 5. */ back?: number }
/** Gabled roof window on a slope, centred on `u` of that side. Skipped when it does not fit under the ridge. */
export function dormer(k: BuildingKit, m: Mass, info: RoofInfo, side: Side, u: number, o: DormerOptions = {}): boolean {
  if (info.kind === 'flat' || ((side === 'left' || side === 'right') === (info.ridge === 'x') && info.kind !== 'hip')) return false;
  const s = k.style, w = o.width ?? 13, h = o.height ?? 12, back = o.back ?? 5, f = k.facade(m, side, 'dormers'), u0 = Math.round(u - w / 2), u1 = u0 + w, mid = (u0 + u1) / 2;
  const height = (d: number): number => { const p = f.point(Math.floor(u), 0, d); return info.heightAt(p[0], p[2]); };
  const y0 = height(-back) - 1, y1 = y0 + h, rise = Math.round((w / 2 + 3) * 0.9), top = y1 + rise;
  let deep = back; while (deep < back + 60 && height(-deep) < top) deep++;
  if (top > info.top - 1 || height(-deep) < top) return false;
  f.box(u0, y0, -deep, u0 + 1, y1, -back, s.wall).box(u1 - 1, y0, -deep, u1, y1, -back, s.wall).box(u0, y0 - 2, -back - 1, u1, y1, -back, s.wall);
  f.poly([[u0, y1], [mid, top - 2], [u1, y1]], -back - 1, -back, s.wall);
  const slab: Vec2[] = [[u0 - 3, y1 - 2], [mid, top], [u1 + 3, y1 - 2], [u1 + 3, y1 - 4], [mid, top - 2.6], [u0 - 3, y1 - 4]];
  f.poly(slab, -deep, -back + 3, coarser(s.roof, roofScale(k))).poly(slab.map(([a, c], i): Vec2 => [a, i < 3 ? c + 0.6 : c - 0.4]), -back + 2, -back + 3, s.frame);
  if (s.framing !== 'none' && s.framing !== 'quoins') f.box(u0, y0, -back, u0 + 2, y1 - 1, 1 - back, s.frame).box(u1 - 2, y0, -back, u1, y1 - 1, 1 - back, s.frame);
  windowAt(k, f.offset(-back), mid, y0 + 3, { width: 7, height: 8, shutters: null, box: false, wall: 1, style: s.window === 'tall' ? 'cross' : s.window });
  return true;
}
/** Evenly spread dormers on a slope. */
export function dormers(k: BuildingKit, m: Mass, info: RoofInfo, side: Side, count: number, o: DormerOptions = {}): void {
  const L = k.facade(m, side).length;
  for (let i = 0; i < count; i++) dormer(k, m, info, side, (L * (i + 0.5)) / count, o);
}
/** Beam ends under the eaves of the two sloped sides (or the four of a hip roof). */
export function rafters(k: BuildingKit, m: Mass, info: RoofInfo, gap = 7): void {
  if (info.kind === 'flat') return;
  for (const side of SIDES) {
    if (info.kind !== 'hip' && (side === 'left' || side === 'right') === (info.ridge === 'x')) continue;
    const f = k.facade(m, side, 'roof-trim'), p = f.point(0, 0, 3), y = Math.min(m.top - 1, info.heightAt(p[0], p[2]) - 4), n = Math.floor((f.length - 4) / gap) + 1, start = Math.floor((f.length - (n - 1) * gap) / 2) - 1;
    if (k.isFree(m, side, { u0: 0, u1: f.length, y0: y - 1, y1: y })) f.box(start, y - 2, 0, start + 2, y, 3, k.style.frame, { repeat: { count: n, step: f.step(gap) } });
  }
}
