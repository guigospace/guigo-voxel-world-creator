import { BlueprintBuilder } from '../core/builder.js';
import { defineModel } from '../core/registry.js';
import { PARAPET, VOXEL } from './dims.js';
import { battlement, corbels, doorway, finish, flag, hangingCloth, opening, roofedCrown, ruin, weather } from './parts.js';
import type { JsonValue, SceneNode } from '../core/types.js';
import { fill, grown, spot, type Plan } from './plan.js';
import { flat, fortressStyle, scaled, styleParam } from './styles.js';

const FLOOR = 20, SHELL = 5, PLINTH = 6;

export const keep = defineModel({
  id: 'keep', name: 'Keep', category: 'fortress',
  description: 'Main tower of a castle: a massive enterable block with several storeys joined by stairs, corner turrets, battlements, banners and front steps. The lord lives here; put it at the back of the courtyard facing the gate.',
  tags: ['castle', 'donjon', 'tower', 'lord', 'palace', 'main'],
  params: {
    width: { type: 'number', default: 14, min: 10, max: 24, description: 'Width of the block in metres, turrets not included' },
    depth: { type: 'number', default: 12, min: 10, max: 22, description: 'Depth of the block in metres' },
    floors: { type: 'int', default: 3, min: 1, max: 5, description: 'Storeys of 4 m' },
    style: styleParam(),
    turrets: { type: 'enum', default: 'auto', options: ['auto', 'battlement', 'cone', 'dome', 'none'], description: 'Top of the corner turrets; auto follows the style' },
    roof: { type: 'boolean', default: true, description: 'Pitched roof set back behind the battlements' },
    banners: { type: 'boolean', default: true, description: 'Banners on the front and flag' },
  },
  presets: {
    castle: { description: 'Three storeys with blue roof', params: {} },
    small: { description: 'Two storeys for small forts', params: { width: 11, depth: 10, floors: 2 } },
    citadel: { description: 'Huge dark keep', params: { width: 15, depth: 13, floors: 4, style: 'dark' } },
    palace: { description: 'White elven palace tower', params: { style: 'elven', width: 16, floors: 3 } },
    desert: { description: 'Sandstone keep with domed turrets', params: { style: 'desert', roof: false, turrets: 'dome' } },
    hall: { description: 'Nordic timber keep', params: { style: 'nordic', floors: 2 } },
    broken: { description: 'Ruined keep', params: { style: 'ruined', roof: false, floors: 2, banners: false } },
  },
  footprint: (p) => ({ width: p.width + 4, depth: p.depth + 8, height: p.floors * 4 + 10 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(VOXEL, 'Keep'), s = fortressStyle(p.style), rng = ctx.rng;
    const hx = Math.round(p.width / VOXEL / 2), hz = Math.round(p.depth / VOXEL / 2), top = PLINTH + p.floors * FLOOR, mid = s.upper === s.wall ? top : PLINTH + Math.round(FLOOR * 0.55);
    const plan: Plan = { kind: 'square', r: hx, rz: hz }, front = spot(plan, 0);

    b.part('plinth'); fill(b, grown(plan, 3), 0, 3, s.base); fill(b, grown(plan, 2), 3, PLINTH, s.base); fill(b, grown(plan, 2), PLINTH - 1, PLINTH, s.trim);
    b.part('walls'); b.box([-hx, 0, -hz], [hx, mid, hz], s.wall, { hollow: SHELL, mode: 'fill' }); if (mid < top) b.box([-hx, mid, -hz], [hx, top, hz], s.upper, { hollow: SHELL });
    for (const z of [hz - 2, -hz]) weather(b, rng, Math.round((hx * top) / 50), [4, 2, 2], [-hx, PLINTH, z], [hx - 4, mid - 3, z], s.wall);
    for (const x of [hx - 2, -hx]) weather(b, rng, Math.round((hz * top) / 50), [2, 2, 4], [x, PLINTH, -hz], [x, mid - 3, hz - 4], s.wall);
    b.part('string-courses');
    for (let f = 1; f < p.floors; f++) fill(b, grown(plan, 1), PLINTH + f * FLOOR - 1, PLINTH + f * FLOOR, s.trim, { mode: 'fill' });
    if (mid < top) {
      fill(b, grown(plan, 1), mid, mid + 1, s.trim, { mode: 'fill' });
      for (let x = 6; x < hx - 6; x += 9) b.box([x, mid, hz], [x + 2, top, hz + 1], s.timber, { mirror: 'xz' });
      for (let z = 6; z < hz - 6; z += 9) b.box([hx, mid, z], [hx + 1, top, z + 2], s.timber, { mirror: 'xz' });
    } else {
      b.part('pilasters');
      for (const x of [9]) b.box([x, PLINTH, hz], [x + 3, top - 6, hz + 1], s.wall, { mirror: 'xz' }).box([x, top - 6, hz], [x + 3, top - 5, hz + 1], s.trim, { mirror: 'xz' });
    }

    b.part('rooms');
    const planks = scaled(flat(s.boards), 1.5);
    for (let f = 0; f < p.floors; f++) {
      const y = PLINTH + f * FLOOR, w = hx - SHELL, d = hz - SHELL;
      b.carve([-w, y, -d], [w, y + FLOOR - 1, d]).box([-w, y - 1, -d], [w, y, d], f ? planks : s.floor);
      b.box([-w - 1, y, -d - 1], [w + 1, y + FLOOR - 1, d + 1], scaled(s.wall, 2.5), { mode: 'paint', hollow: 1 }).box([-w, y - 1, -d], [w, y, d], f ? planks : s.floor);
      for (let x = -w + 8; x < w - 4; x += 12) b.box([x, y + FLOOR - 3, -d], [x + 2, y + FLOOR - 1, d], s.timber);
    }
    b.part('stairs');
    for (let f = 0; f < p.floors; f++) {
      // flights climb along the back wall, alternating sides
      if (f === p.floors - 1 && p.roof) break;
      const y = PLINTH + f * FLOOR, w = hx - SHELL, z0 = -hz + SHELL, dir = f % 2 ? -1 : 1, x0 = dir > 0 ? -w + 4 : w - 4;
      b.op({ op: 'box', mode: 'carve', from: [dir > 0 ? x0 + 8 : x0 - FLOOR, y + FLOOR - 3, z0], to: [dir > 0 ? x0 + FLOOR : x0 - 8, y + FLOOR, z0 + 6] });
      for (let i = 0; i < FLOOR; i++) { const x = dir > 0 ? x0 + i : x0 - i - 1; b.box([x, y + Math.max(0, i - 2), z0], [x + 1, y + i + 1, z0 + 6], s.boards); }
    }

    b.part('windows');
    const side = (angle: number, half: number, offsets: number[]): void => {
      for (let f = 0; f < p.floors; f++) for (const o of offsets) {
        if (Math.abs(o) > half - 9 || (f === 0 && angle === 0 && Math.abs(o) < 9)) continue;
        const y = PLINTH + f * FLOOR + 6, c = spot(plan, angle, o);
        if (f === 0) opening(b, plan, c, y, 6, 0.5, s.slit, s.trim);
        else { opening(b, plan, { ...c, offset: o - 1.5 }, y, 8, 1, s.window, s.trim); opening(b, plan, { ...c, offset: o + 1.5 }, y, 8, 1, s.window, s.trim); }
      }
    };
    side(0, hx, [-16, 0, 16]); side(180, hx, [-16, 0, 16]); side(90, hz, [-10, 10]); side(270, hz, [-10, 10]);

    b.part('entrance');
    b.box([-9, 0, hz], [9, PLINTH, hz + 8], s.base).box([-9, PLINTH - 1, hz], [9, PLINTH, hz + 8], s.floor);
    for (let i = 0; i < PLINTH; i++) b.box([-7, 0, hz + 8 + i * 2], [7, PLINTH - i, hz + 10 + i * 2], flat(s.trim));
    b.box([7, 0, hz + 4], [10, PLINTH + 5, hz + 8], s.wall, { mirror: 'x' }).box([7, PLINTH + 5, hz + 4], [10, PLINTH + 6, hz + 8], s.trim, { mirror: 'x' }).box([8, PLINTH + 6, hz + 5], [9, PLINTH + 9, hz + 7], s.decay ? 'moss' : 'fire', { mirror: 'x' });
    b.box([-7, PLINTH, hz], [7, PLINTH + 16, hz + 1], s.trim).box([-6, PLINTH + 16, hz], [6, PLINTH + 17, hz + 1], s.trim).box([-1, PLINTH + 14, hz], [1, PLINTH + 18, hz + 2], s.accent);
    doorway(b, plan, front, PLINTH, 14, 5, SHELL, s.trim);
    b.box([5, PLINTH, hz - SHELL - 5], [6, PLINTH + 12, hz - SHELL], s.boards, { mirror: 'x' });

    b.part('crown'); fill(b, plan, top - 1, top, s.floor); corbels(b, plan, top, s); battlement(b, plan, top, s);
    let peak = top + PARAPET + s.merlon.length;
    if (p.roof) {
      const w = hx - 8, d = hz - 8, rise = Math.round(Math.min(w, d) * 0.95);
      b.part('roof').box([-w, top, -d], [w, top + 7, d], s.upper).box([-w - 1, top + 6, -d - 1], [w + 1, top + 7, d + 1], s.trim);
      b.roof('hip', [-w - 2, -d - 2], [w + 2, d + 2], top + 7, rise, scaled(s.roof, 1.5));
      const flat = Math.abs(w - d) + 1; b.box(w >= d ? [-flat, top + 6 + rise, -1] : [-1, top + 6 + rise, -flat], w >= d ? [flat, top + 8 + rise, 1] : [1, top + 8 + rise, flat], s.accent);
      peak = top + 8 + rise;
      if (p.banners) flag(b.part('flag'), 0, peak, 0, 16, s);
    } else if (p.banners) flag(b.part('flag'), 0, top, 0, 24, s);
    if (p.turrets !== 'none') {
      const style = p.turrets === 'auto' ? (s.towerTop === 'battlement' && p.style === 'castle' ? 'cone' : s.towerTop) : p.turrets, t: Plan = { kind: s.towerShape === 'square' ? 'octagon' : s.towerShape, r: 8, x: hx - 2, z: hz - 2, mirror: 'xz' }, tt = top + 12;
      b.part('turrets'); fill(b, t, 0, mid, s.wall); fill(b, t, mid, tt, s.upper); fill(b, grown(t, 1), 0, 7, s.base);
      for (let f = 1; f <= p.floors; f++) fill(b, grown(t, 1), PLINTH + f * FLOOR - 1, PLINTH + f * FLOOR, s.trim);
      // the turrets stay outside the rooms
      for (let f = 0; f < p.floors; f++) b.carve([-hx + SHELL, PLINTH + f * FLOOR, -hz + SHELL], [-hx + SHELL + 3, PLINTH + f * FLOOR + FLOOR - 1, -hz + SHELL + 3]).carve([hx - SHELL - 3, PLINTH + f * FLOOR, -hz + SHELL], [hx - SHELL, PLINTH + f * FLOOR + FLOOR - 1, -hz + SHELL + 3]);
      for (const a of [45, 0, 90]) for (let f = 0; f < p.floors; f++) opening(b, t, spot(t, a), PLINTH + f * FLOOR + 7, 6, 0.5, s.slit, s.trim);
      corbels(b, t, tt, s);
      if (style === 'battlement') { fill(b, t, tt - 1, tt, s.floor); battlement(b, t, tt, s); } else roofedCrown(b, t, tt, s, style as 'cone' | 'dome');
    }
    if (p.banners) {
      const L = Math.min(22, p.floors * 7);
      hangingCloth(b.part('banners'), 11, PLINTH + FLOOR * Math.min(2, p.floors) - 3, hz + 1, 3, L, s, { mirror: 'x' });
    }
    b.part('hall').box([-3, PLINTH, -hz + SHELL + 8], [3, PLINTH + 1, hz - SHELL - 1], p.style === 'elven' || p.style === 'desert' ? 'carpet_blue' : 'carpet_red');
    if (s.decay) ruin(b, rng, s.decay, [hx, hz], top + 9, top - FLOOR + 4);
    if (s.decay) ruin(b, rng, s.decay, [hx - 6, hz - 6], top + 2, top - FLOOR + 6);
    b.anchor('door', 'door', [0, PLINTH, hz], 0).anchor('steps', 'interact', [0, 0, hz + 21], 0).anchor('throne', 'work', [0, PLINTH, -hz + SHELL + 9], 0).anchor('lookout', 'spawn', [0, top, hz - 4], 0);
    for (let f = 0; f < p.floors; f++) b.anchor(`light-${f + 1}`, 'light', [0, PLINTH + f * FLOOR + 14, 0]);
    return finish(b);
  },
});

/** Furniture for a keep with these params, in the axes of the keep: children for a group at the same place. */
export function keepRooms(p: { width: number; depth: number; floors: number; seed?: number }): SceneNode[] {
  const w = Math.round(p.width / VOXEL / 2) - SHELL, d = Math.round(p.depth / VOXEL / 2) - SHELL, STAIRS = 8, types = ['throne-room', 'great-hall', 'bedroom', 'library'], metres = (v: number): number => Math.round(v * VOXEL * 100) / 100;
  return Array.from({ length: p.floors }, (_, f): SceneNode => {
    // the flights run along the back wall; upstairs that is where people come from
    const type = types[f] ?? 'study', params: Record<string, JsonValue> = { type, width: metres(2 * w), depth: metres(2 * d - STAIRS), height: metres(FLOOR - 4), wealth: 'rich', seed: (p.seed ?? 1) * 10 + f };
    return { id: `room-${type}`, name: type, asset: 'room', params, position: [0, metres(PLINTH + f * FLOOR), metres(STAIRS / 2)], ...(f ? { rotation: 180 } : {}), tags: ['interior', type] };
  });
}
