import type { TextureRef } from '../../core/types.js';
import { SIDES, type Side } from './facade.js';
import type { BuildingKit, Mass } from './building.js';
import { bays } from './walls.js';

/** Clock dial with rim, hour marks and hands on a facade, centred on (u, y). Radius 7 to 14. */
export function clock(k: BuildingKit, m: Mass, side: Side, u: number, y: number, r = 9, rim: TextureRef = k.style.trim): void {
  const f = k.facade(m, side, 'trim'), c = Math.floor(u);
  f.disc(c, y, r + 1.5, 0, 1, rim).disc(c, y, r, 0, 1, 'clock_face').disc(c, y, r + 1.5, 1, 2, rim, 1.6);
  for (let h = 0; h < 12; h++) { const a = (h * Math.PI) / 6, x = c + Math.round((r - 1.5) * Math.sin(a)), v = y + Math.round((r - 1.5) * Math.cos(a)); f.box(x, v, 1, x + 1, v + 1, 2, '#2B2622'); }
  f.box(c, y, 1, c + 1, y + r - 3, 2, '#2B2622').box(c, y, 1, c + Math.round(r * 0.55), y + 1, 2, '#2B2622').box(c, y, 1, c + 1, y + 1, 3, 'gold');
}
/** Round traceried window. */
export function roseWindow(k: BuildingKit, m: Mass, side: Side, u: number, y: number, r = 10): void {
  const f = k.facade(m, side, 'windows'), c = Math.floor(u), trim = k.style.trim, W = m.wall;
  f.disc(c, y, r + 2, 0, 1, trim).disc(c, y, r, -W, 1, 'stained_glass').disc(c, y, r + 2, 1, 2, trim, 2);
  f.box(c, y - r, 0, c + 1, y + r + 1, 1, trim).box(c - r, y, 0, c + r + 1, y + 1, 1, trim).disc(c, y, 3, 0, 2, trim).disc(c, y, 1.5, 1, 2, '#D9A72E');
  k.reserve(m, side, { u0: c - r - 2, u1: c + r + 3, y0: y - r - 2, y1: y + r + 3 });
}
/** Open belfry on top of a square tower: arched openings on four sides, floor, beam and bell. Call it with a mass whose top storey is the belfry. */
export function belfry(k: BuildingKit, m: Mass, y0: number, height: number): void {
  const r = m.rect, cx = (r.x0 + r.x1) >> 1, cz = (r.z0 + r.z1) >> 1;
  k.b.part('floors').box([m.inner.x0, y0 - 2, m.inner.z0], [m.inner.x1, y0, m.inner.z1], 'oak_planks');
  for (const side of SIDES) {
    const f = k.facade(m, side, 'windows'), L = f.length, w = Math.max(8, Math.round(L * 0.42)), a = Math.round((L - w) / 2), y1 = y0 + height, W = m.wall;
    k.reserve(m, side, { u0: 0, u1: L, y0, y1 });
    f.box(a - 2, y0 + 2, 0, a + w + 2, y1 - 1, 1, k.style.trim).box(a - 3, y0 + 1, 0, a + w + 3, y0 + 3, 2, k.style.trim).carve(a, y0 + 3, -W, a + w, y1 - 5, 1).carve(a + 1, y1 - 5, -W, a + w - 1, y1 - 4, 1).carve(a + 2, y1 - 4, -W, a + w - 2, y1 - 3, 1);
  }
  const b = k.b.part('bell'), top = y0 + height;
  b.box([m.inner.x0, top - 4, cz - 1], [m.inner.x1, top - 2, cz + 1], 'dark_oak_beam').cylinder([cx, top - 14, cz], 2, 6, 'bronze', { hollow: 2 }).cylinder([cx, top - 12, cz], 7, 5, 'bronze', { radiusTop: 3 }).box([cx, top - 16, cz], [cx + 1, top - 12, cz + 1], 'dark_iron').box([cx, top - 5, cz], [cx + 1, top - 3, cz + 1], 'dark_iron');
  k.b.anchor('bell', 'interact', [cx, y0, cz]);
}
/** Stepped buttresses between the bays of a side. */
export function buttresses(k: BuildingKit, m: Mass, side: Side, height: number, bay: number, o: { out?: number; tex?: TextureRef } = {}): void {
  const f = k.facade(m, side, 'frame'), out = o.out ?? 6, list = bays(f.length, bay), tex = o.tex ?? k.style.wall;
  for (const u of [2, ...list.slice(1).map((b) => b.u0), f.length - 2]) {
    f.profile([[0, 0], [0, height], [2, height - 2], [2, height * 0.62], [out, height * 0.55], [out, 0]], u - 2, u + 2, tex);
    f.box(u - 2, Math.round(height * 0.55), 2, u + 2, Math.round(height * 0.55) + 1, out + 1, k.style.trim);
  }
}
