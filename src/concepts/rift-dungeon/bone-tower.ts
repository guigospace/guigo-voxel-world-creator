import { defineModel } from '../../core/registry.js';
import { lerp } from '../../core/math.js';
import type { Vec2, Vec3 } from '../../core/types.js';
import { circle } from './plan.js';
import { Shaper } from './kit.js';

const RAD = Math.PI / 180, BONE = 'calcified_bone', OLD = 'old_bone', STEP = 0.25;
/** Direction in which the inner stairs begin and arrive, degrees from +X towards +Z. */
const STAIRS = 40;

export const boneTower = defineModel({
  id: 'bone-tower', name: 'Bone tower', category: 'cave',
  description: 'Column of woven calcified strands that opens like a tree under the ceiling of a cavern. With `platform` it has a door on +Z, spiral stairs inside and a round gallery with doors on +X, -X and -Z where bridges can arrive.',
  tags: ['tower', 'bone', 'organic', 'column', 'stairs', 'concept'],
  params: {
    height: { type: 'number', default: 28, min: 10, max: 40, description: 'Total height in metres' },
    radius: { type: 'number', default: 3.6, min: 3, max: 6, description: 'Radius of the waist in metres (needs 3.6 or more for the stairs)' },
    platform: { type: 'number', default: 8, min: 0, max: 12, description: 'Height of the gallery in metres, 0 = solid column without doors' },
    strands: { type: 'int', default: 7, min: 5, max: 14, description: 'Strands in each direction' },
  },
  presets: { column: { description: 'Only a column', params: { platform: 0, height: 20, radius: 3, strands: 6 } } },
  footprint: (p) => ({ width: p.radius * 5.4, depth: p.radius * 5.4, height: p.height }),
  build(p, { rng }) {
    const s = new Shaper(0.25, 'Bone tower'), R = p.radius, H = p.height, P = p.platform >= 4 ? Math.round(p.platform / STEP) * STEP : 0, reach = R * 2.5;
    const profile = (y: number): number => {
      const foot = Math.max(0, 1 - y / 4) ** 2 * R * 0.45, t = Math.max(0, (y - H * 0.62) / (H * 0.38)), ledge = P ? Math.exp(-(((y - P + 1) / 1.6) ** 2)) * R * 0.3 : 0;
      return Math.min(reach, R + foot + ledge + t ** 2 * R * 1.45);
    };
    const inner = R - 0.9;
    s.part('core').cone([0, 0, 0], H, R - 0.35, R - 0.35, OLD, P ? { hollow: 0.55 } : {});
    if (P) s.part('plug').cone([0, P + 3.5, 0], H - P - 3.5, R - 0.5, R - 0.5, OLD, { mode: 'fill' });
    s.part('strands');
    for (const dir of [-1, 1]) for (let k = 0; k < p.strands; k++) {
      const a0 = (k / p.strands) * 6.283 + (dir > 0 ? 0.2 : 0) + rng.range(-0.08, 0.08), line: Vec3[] = [], n = Math.ceil(H / 1.6), turn = dir * rng.range(0.09, 0.13);
      for (let j = 0; j <= n; j++) { const y = (j / n) * (H - 0.3), a = a0 + turn * y + Math.sin(j * 0.9 + k) * 0.05, r = profile(y) + (dir > 0 ? 0.45 : 0.15); line.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
      s.tube(line, 0.5, 0.42, k % 4 === 1 ? OLD : BONE);
    }
    s.part('branches');
    for (let k = 0; k < p.strands; k++) {
      const a = ((k + 0.5) / p.strands) * 6.283, y = H * rng.range(0.6, 0.72), e = a + rng.range(-0.35, 0.35);
      s.tube([[Math.cos(a) * R, y, Math.sin(a) * R], [Math.cos(a) * R * 1.7, lerp(y, H, 0.6), Math.sin(a) * R * 1.7], [Math.cos(e) * (reach - 0.4), H - 0.4, Math.sin(e) * (reach - 0.4)]], 0.5, 0.3, BONE, { mode: 'fill' });
    }
    // dark hollows with a cold light inside
    s.part('windows');
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4 + 0.3, y = P + 5 + (k / 9) * (H * 0.55 - 3), r = R - 0.35;
      if (y > H * 0.72) break;
      s.ball([Math.cos(a) * r, y, Math.sin(a) * r], [0.7, 1, 0.7], 'chitin', { mode: 'paint' });
    }
    if (!P) return s.b.done();

    s.part('gallery').prism(circle(0, 0, P > 0 ? 6.5 : R, 32), P - 0.5, P, 'abyss_floor', {}, circle(0, 0, inner, 20));
    for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283; s.tube([[Math.cos(a) * R, P - 3.2, Math.sin(a) * R], [Math.cos(a) * (R + 1.5), P - 1.3, Math.sin(a) * (R + 1.5)], [Math.cos(a) * 6.2, P - 0.5, Math.sin(a) * 6.2]], 0.42, 0.3, BONE, { mode: 'fill' }); }
    s.part('hall').cone([0, 0, 0], P + 3.5, inner, inner, OLD, { mode: 'carve' });
    const wedge = (a0: number, a1: number, r0: number, r1: number): Vec2[] => { const out: Vec2[] = [], n = 6; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n) * RAD; out.push([Math.cos(a) * r1, Math.sin(a) * r1]); } for (let i = n; i >= 0; i--) { const a = lerp(a0, a1, i / n) * RAD; out.push([Math.cos(a) * r0, Math.sin(a) * r0]); } return out; };
    s.part('floors').prism(circle(0, 0, inner + 0.3, 20), 0, 0.01 + STEP, 'abyss_floor');
    const steps = Math.round(P / STEP) - 1, each = 360 / steps, open = Math.ceil(3 / STEP);
    s.prism(wedge(STAIRS - 360 + open * each, STAIRS, 0, inner + 0.3).reverse(), P - 0.5, P, 'abyss_floor');
    // climbs against the angle and arrives after one whole turn
    s.part('stairs');
    for (let k = 0; k < steps; k++) { const top = STEP * (k + 2), a = STAIRS - k * each; s.prism(wedge(a - each - 0.5, a, 0.3, inner + 0.3), Math.max(STEP, top - 0.75), top, 'abyss_floor'); }
    s.cone([0, 0, 0], P + 1, 0.45, 0.45, BONE);
    s.part('doors').bore([0, 1.45, R * 0.4], [0, 1.45, R + 3], 1.25);
    for (const a of [0, 180, 270]) s.bore([Math.cos(a * RAD) * R * 0.5, P + 1.25, Math.sin(a * RAD) * R * 0.5], [Math.cos(a * RAD) * (R + 3), P + 1.25, Math.sin(a * RAD) * (R + 3)], 1.2);
    s.part('sills').prism([[-1, inner - 0.4], [1, inner - 0.4], [1, R + 1.8], [-1, R + 1.8]], 0, 0.25, 'abyss_floor');
    s.light('hall', [0, 3.5, 1.5], '#6fd6d2').light('gallery-light', [0, P + 2.6, 0], '#ffb765');
    s.b.anchor('entrance', 'door', [0, 1, s.b.v(R + 1)], 0);
    return s.b.done();
  },
});
