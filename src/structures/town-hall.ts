import { conditionParam, defineBuilding, doorParam, even, floorsParam, litParam, metresParam, styleParam } from './kit/define.js';
import { door } from './kit/doors.js';
import { balcony, banner, roofChimney } from './kit/extras.js';
import { floors, passage, stairs } from './kit/floors.js';
import { dormers, rafters, roof } from './kit/roofs.js';
import { addRoom } from './kit/rooms.js';
import { belfry, clock } from './kit/towers.js';
import { band, cornerPosts, dress, foundation, quoins, walls } from './kit/walls.js';
import { windowAt, windowsAround } from './kit/windows.js';
import type { BuildingKit, Mass } from './kit/building.js';
import { startKit } from './shared/start.js';

/** Stone arches in front of the ground floor, carrying a narrow terrace. */
function arcade(k: BuildingKit, m: Mass, u0: number, u1: number, D: number, H: number): void {
  const f = k.facade(m, 'front', 'porch'), n = Math.max(1, Math.round((u1 - u0) / 24)), w = (u1 - u0) / n, t = k.style.trim;
  f.box(u0, 0, 0, u1, m.y, D, 'floor_slabs').box(u0, H - 3, 0, u1, H, D + 1, t);
  for (let i = 0; i < n; i++) {
    const a = Math.round(u0 + i * w), b = Math.round(u0 + (i + 1) * w);
    f.box(a, m.y, D - 4, a + 3, H - 3, D, t).box(b - 3, m.y, D - 4, b, H - 3, D, t).box(a, H - 9, D - 4, b, H - 3, D, t);
    f.box(a + 3, H - 12, D - 4, a + 5, H - 9, D, t).box(b - 5, H - 12, D - 4, b - 3, H - 9, D, t).box(a + 5, H - 10, D - 4, a + 7, H - 9, D, t).box(b - 7, H - 10, D - 4, b - 5, H - 9, D, t);
  }
  f.box(u0, H + 7, D - 1, u1, H + 8, D, t).box(u0, H, D - 1, u0 + 1, H + 7, D, t, { repeat: { count: Math.floor((u1 - u0 - 1) / 3) + 1, step: f.step(3) } });
}

export const townHall = defineBuilding({
  id: 'town-hall', name: 'Town hall',
  description: 'Civic palace with a central clock tower, arcades, balcony over the entrance and long banners. Great hall below, council rooms above. Put one facing the main square of a town or city.',
  tags: ['civic', 'government', 'mayor', 'landmark', 'town', 'city', 'clock', 'quest'],
  params: {
    width: metresParam(17, 14, 24, 'Wall to wall along the front, metres'), depth: metresParam(11, 9, 14, 'Main body front to back, metres'), floors: { ...floorsParam(2, 3), min: 2 },
    towerHeight: metresParam(17, 13, 26, 'Height of the clock tower walls, metres'), style: styleParam('elegant'), condition: conditionParam, door: doorParam, lit: litParam,
  },
  presets: {
    town: { description: 'White town hall with blue roof', params: {} },
    guild: { description: 'Brick town hall with tall tower', params: { style: 'brick', floors: 3, towerHeight: 21 } },
    village: { description: 'Modest half-timbered hall', params: { style: 'timber', width: 14, depth: 9, towerHeight: 14 } },
    desert: { description: 'Adobe governor palace', params: { style: 'adobe', towerHeight: 14 } },
  },
  footprint: (p) => ({ width: p.width + 1.4, depth: p.depth + 4.6, height: p.towerHeight * 1.35 + 1.5 }),
  build(p, ctx) {
    const k = startKit('Town hall', ctx, p, { cloth: ctx.rng.fork('flag').pick(['cloth_blue', 'cloth_red', 'cloth_green', 'cloth_purple']) }), s = k.style, w = even(p.width), d = even(p.depth), T = 42, D = 16, flat = s.roofKind === 'flat';
    const m = k.mass({ width: w, depth: d, z: -12, floors: p.floors }), z1 = m.rect.z1, th = Math.max(m.top + 44, k.v(p.towerHeight)), t = k.mass({ id: 'tower', rect: { x0: -T / 2, x1: T / 2, z0: z1 - 10, z1: z1 + D + 2 }, storey: 28, floors: p.floors });
    // the tower crosses the roof: its upper part is a square block set back over the entrance
    const up = k.mass({ id: 'belfry', rect: { x0: -T / 2 + 4, x1: T / 2 - 4, z0: z1 - 24, z1: z1 + 10 }, y: t.top, storey: th - t.top, wall: 2 }), c = w / 2;
    foundation(k, m, 6); foundation(k, t, 6); walls(k, m); walls(k, t, { skip: ['back'] }); walls(k, up, { ground: s.wall });
    floors(k, m); floors(k, t);
    stairs(k, m, { side: 'left', reverse: true, width: 12 });
    door(k, t, 'front', { open: p.door === 'open', width: 20, height: 23, double: true, arched: true, lantern: true });
    for (let i = 0; i < p.floors; i++) passage(k, m, 'front', c, i, 20, 23);
    if (p.floors > 1) { door(k, t, 'front', { floor: 1, width: 14, open: false, double: true, anchor: null, step: false, arched: true }); balcony(k, t, 'front', T / 2, 1, { width: 38, depth: 9 }); }
    arcade(k, m, 2, c - T / 2 - 1, D, 28); arcade(k, m, c + T / 2 + 1, w - 2, D, 28);
    // roofs
    const info = roof(k, m, { ridge: 'x', kind: s.roofKind === 'gable' ? 'gable' : s.roofKind });
    if (!flat) for (const u of [0.16, 0.84]) { roofChimney(k, m, u, 0.3, { width: 9 }); }
    if (!flat && s.pitch > 0.75) dormers(k, m, info, 'back', 4);
    rafters(k, m, info);
    const bell = 24; belfry(k, up, th - bell, bell - 2);
    roof(k, up, { kind: 'pyramid', pitch: flat ? 0.7 : 1.7, overhang: 4, ...(flat ? { tex: 'orange_roof_tiles' } : {}) });
    const cz = (up.rect.z0 + up.rect.z1) / 2; k.b.part('roof-trim').box([0, up.roofTop - 2, cz], [1, up.roofTop + 16, cz + 1], 'gold').box([1, up.roofTop + 8, cz], [11, up.roofTop + 15, cz + 1], s.cloth);
    for (const side of ['front', 'left', 'right', 'back'] as const) clock(k, up, side, (T - 8) / 2, th - bell - 11, 9);
    // terrace in front of the tower block
    const tr = t.rect; k.b.part('roof').box([tr.x0, t.top - 1, tr.z0], [tr.x1, t.top + 1, tr.z1], 'floor_slabs'); band(k, t, t.top, 2, 2);
    const rail = k.facade(t, 'front', 'trim'); rail.box(0, t.top + 9, -2, T, t.top + 10, 0, s.trim).box(0, t.top + 2, -2, 1, t.top + 9, -1, s.trim, { repeat: { count: Math.floor(T / 3) + 1 > 14 ? 14 : 10, step: rail.step(3) } });
    if (s.framing === 'timber' || s.framing === 'none') { band(k, up, th - bell - 2, 2, 1); band(k, up, th - 2, 2, 1); } if (s.framing === 'timber' || s.framing === 'boards') cornerPosts(k, up, up.y, th - 2); else quoins(k, up, up.y, th - 2);
    dress(k, m); dress(k, t, { sides: ['front', 'left', 'right'] });
    if (p.condition !== 'ruined') for (const side of [c - T / 2 - 8, c + T / 2 + 8]) banner(k, m, 'front', side, m.top - 4, { width: 8, length: 24 });
    for (const u of [8, T - 8]) for (let i = 1; i < p.floors; i++) if (k.isFree(t, 'front', { u0: u - 5, u1: u + 5, y0: t.y + i * 28 + 6, y1: t.y + i * 28 + 22 })) windowAt(k, k.facade(t, 'front'), u, t.y + i * 28 + 7, { width: 7, height: 14, style: s.window === 'tall' ? 'cross' : s.window, shutters: null, box: false });
    windowsAround(k, m);
    const all = m.inner, ways = { x0: -12, x1: 12, z0: all.z1 - 12, z1: all.z1 };
    for (let i = 0; i < p.floors; i++) addRoom(k, m, { name: i ? `floor-${i + 1}` : 'great-hall', type: i ? (i === 1 ? 'dining-room' : 'study') : 'great-hall', area: all, floor: i, door: 'front', blocked: i ? [ways] : [] });
    return k;
  },
});
