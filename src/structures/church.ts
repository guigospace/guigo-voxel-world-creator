import { conditionParam, defineBuilding, doorParam, even, litParam, metresParam } from './kit/define.js';
import { door } from './kit/doors.js';
import type { Rect } from './kit/facade.js';
import { floors, passage } from './kit/floors.js';
import { roof } from './kit/roofs.js';
import { coneRoof } from './kit/round.js';
import { addRoom } from './kit/rooms.js';
import type { Style } from './kit/style.js';
import { belfry, buttresses, clock, roseWindow } from './kit/towers.js';
import { band, foundation, quoins, walls } from './kit/walls.js';
import { windowAt, windowRow } from './kit/windows.js';
import { startKit } from './shared/start.js';

const LOOKS: Record<string, Partial<Style>> = {
  stone: { wall: 'castle_stone', trim: 'limestone', roof: 'slate_roof', foundation: 'stone_bricks' },
  white: { wall: 'plaster_white', trim: 'sandstone', roof: 'orange_roof_tiles', foundation: 'limestone' },
  brick: { wall: 'red_brick', trim: 'limestone', roof: 'green_roof_tiles', foundation: 'stone_bricks' },
  wood: { wall: { id: 'oak_boards', tint: '#C9A98F' }, trim: 'pine_planks', roof: 'wood_shingles', foundation: 'cobblestone' },
  dark: { wall: 'dark_stone_bricks', trim: 'stone_bricks', roof: 'slate_roof', foundation: 'dark_stone' },
};

export const church = defineBuilding({
  id: 'church', name: 'Church',
  description: 'Tall nave with stained glass, buttresses and round apse, and a bell tower with spire and real bell. Enter through the tower or the front portal. Landmark of villages and town squares.',
  tags: ['chapel', 'temple', 'religion', 'bell', 'landmark', 'village', 'town'],
  params: {
    width: metresParam(9, 7, 13, 'Nave width, metres'), length: metresParam(15, 10, 22, 'Nave length without tower and apse, metres'),
    tower: { type: 'enum', default: 'front', options: ['front', 'side', 'none'], description: 'Bell tower over the entrance, on the front left corner, or only a bell gable' },
    towerHeight: metresParam(14, 11, 22, 'Height of the tower walls, metres; the spire adds about half'),
    look: { type: 'enum', default: 'stone', options: ['stone', 'white', 'brick', 'wood', 'dark'], description: 'Materials' },
    clock: { type: 'boolean', default: false, description: 'Clock on the tower' }, condition: conditionParam, door: doorParam, lit: { ...litParam, default: 0.6 },
  },
  presets: {
    village: { description: 'Small stone village church', params: { width: 8, length: 12, towerHeight: 12 } },
    town: { description: 'Large brick church with clock and side tower', params: { look: 'brick', tower: 'side', width: 11, length: 19, towerHeight: 18, clock: true } },
    mission: { description: 'White desert or coastal mission without tower', params: { look: 'white', tower: 'none', length: 12 } },
    stave: { description: 'Wooden northern church', params: { look: 'wood', width: 8, length: 11 } },
    ruined: { description: 'Abandoned gothic church', params: { look: 'dark', condition: 'ruined' } },
  },
  footprint: (p) => { const apse = p.width * 0.36; return { width: p.width + 2 + (p.tower === 'side' ? 5.6 : 0), depth: p.length + apse + (p.tower === 'front' ? 3.6 : 0) + 2.4, height: p.tower === 'none' ? 7 + p.width * 0.7 : p.towerHeight * 1.55 + 1 }; },
  build(p, ctx) {
    const k = startKit('Church', ctx, { ...p, style: 'stone' }, { inner: '#D8D0BE', floor: 'floor_slabs', frame: 'dark_oak_beam', framing: 'quoins', roofKind: 'gable', pitch: 1.2, swept: false, overhang: 4, shutter: null, flowerBoxes: 0, window: 'stained', door: 'dark_oak_boards', ...LOOKS[p.look] });
    k.style.ground = k.style.wall;
    const s = k.style, w = even(p.width), len = even(p.length), ar = Math.round(w * 0.32), front = p.tower === 'front', T = 38, H = 60;
    const total = len + ar + 4 + (front ? T - 3 : 0), z0 = Math.round(-total / 2) + ar + 4 - 5, x = p.tower === 'side' ? 26 : 0;
    const m = k.mass({ id: 'nave', rect: { x0: x - w / 2, x1: x + w / 2, z0, z1: z0 + len }, storey: H, wall: 3 }), I = m.inner, b = k.b;
    foundation(k, m, 6); walls(k, m); floors(k, m, { ceiling: false });
    // apse: round choir behind the altar, opened to the nave
    const ah = 44, az = m.rect.z0;
    b.part('foundation').cylinder([x, 0, az], 6, ar + 1, s.foundation, { hollow: 3 });
    b.part('walls').cylinder([x, 0, az], ah, ar, s.wall, { hollow: 2 }); coneRoof(k, x, az, ah - 1, ar + 4, Math.round(ar * 0.95), s.roof, null);
    b.part('hollow').carve([I.x0, m.y, I.z0], [I.x1, m.top, Math.min(I.z1, az + ar + 8)]).carve([x - ar + 5, m.y, az - 1], [x + ar - 4, m.y + 34, I.z0]).carve([x - ar + 9, m.y + 34, az - 1], [x + ar - 8, m.y + 38, I.z0]);
    b.part('floors').cylinder([x, m.y - 2, az], 2, ar - 1.5, s.floor);
    const choir = k.mass({ id: 'apse', virtual: true, rect: { x0: x - ar, x1: x + ar + 1, z0: az - ar, z1: az }, wall: 3 });
    windowAt(k, k.facade(choir, 'back'), ar + 0.5, 16, { width: 9, height: 20, wall: 3 });
    // roof and side walls
    const info = roof(k, m, { ridge: 'z', gableWindow: false }), high = 28, bay = 26;
    for (const side of ['left', 'right'] as const) { buttresses(k, m, side, 48, bay, { tex: s.wall }); windowRow(k, m, side, { style: 'stained', width: 9, height: high, sill: 16, bay }); }
    quoins(k, m, m.y + 4, m.top - 3); band(k, m, m.top - 3, 2, 1);
    b.part('roof-trim').box([x, info.top, m.rect.z0 - 2], [x + 1, info.top + 10, m.rect.z0 - 1], 'gold').box([x - 3, info.top + 6, m.rect.z0 - 2], [x + 4, info.top + 7, m.rect.z0 - 1], 'gold');
    const portal = { open: p.door === 'open', width: 18, height: 26, double: true, arched: true, lantern: true };
    let entry = { m, u: w / 2 };
    if (p.tower !== 'none') {
      const th = k.v(p.towerHeight), tx = front ? x : m.rect.x0 - T / 2 + 5, tz1 = front ? m.rect.z1 + T - 3 : m.rect.z1 + 4, rect: Rect = { x0: tx - T / 2, x1: tx + T / 2, z0: tz1 - T, z1: tz1 };
      const t = k.mass({ id: 'tower', rect, storey: th - 2, wall: 3 }), bell = 30;
      foundation(k, t, 7); walls(k, t); floors(k, t, { ceiling: false });
      quoins(k, t, 6, th - 2); for (const y of [36, th - bell - 4, th - 2]) band(k, t, y, 2, 1);
      b.part('floors').box([t.inner.x0, 40, t.inner.z0], [t.inner.x1, 42, t.inner.z1], '#7A5836');
      belfry(k, t, th - bell, bell - 2);
      roof(k, t, { kind: 'pyramid', pitch: 2.6, overhang: 3 });
      const top = t.roofTop; b.part('roof-trim').box([tx, top - 2, tz1 - T / 2], [tx + 1, top + 12, tz1 - T / 2 + 1], 'gold').box([tx - 3, top + 7, tz1 - T / 2], [tx + 4, top + 8, tz1 - T / 2 + 1], 'gold');
      if (front) { entry = { m: t, u: T / 2 }; passage(k, m, 'front', w / 2, 0, 18, 28); } else roseWindow(k, m, 'front', w / 2, m.top + 2, 11);
      if (p.clock) for (const side of ['front', 'left', 'right'] as const) clock(k, t, side, T / 2, th - bell - 14, 9);
      door(k, entry.m, 'front', { ...portal, u: entry.u });
      const slit = { style: 'stained' as const, width: 7, height: 16 };
      for (const side of ['front', 'left', 'right', 'back'] as const) for (let y = 46; y + 24 < th - bell - (p.clock ? 26 : 4); y += 30) if (k.isFree(t, side, { u0: 12, u1: 26, y0: y, y1: y + 18 })) windowAt(k, k.facade(t, side), T / 2, y, { ...slit, wall: 3 });
    } else {
      door(k, m, 'front', portal); roseWindow(k, m, 'front', w / 2, m.y + 46, 9);
      // bell gable over the ridge
      const g = k.facade(m, 'front', 'gables'), c = w / 2, y = info.top - 6;
      g.box(c - 13, y - 16, -6, c + 13, y + 16, 1, s.wall).poly([[c - 15, y + 16], [c, y + 27], [c + 15, y + 16]], -6, 2, s.trim).box(c - 14, y + 14, -7, c + 14, y + 16, 2, s.trim);
      const o = k.facade(m, 'front', 'bell'); o.carve(c - 6, y, -7, c + 6, y + 11, 3).box(c - 2, y + 3, -4, c + 3, y + 8, 0, 'bronze').box(c - 3, y + 2, -5, c + 4, y + 3, 1, 'bronze').box(c, y + 8, -3, c + 1, y + 11, -1, 'dark_iron');
    }
    for (const u of [Math.round(w * 0.17), Math.round(w * 0.83)]) if (k.isFree(m, 'front', { u0: u - 6, u1: u + 6, y0: 16, y1: 46 })) windowAt(k, k.facade(m, 'front'), u, 16, { style: 'stained', width: 7, height: 22, wall: 3 });
    // tie beams over the nave and the altar step
    for (const c of [0.25, 0.5, 0.75]) { const z = Math.round(I.z0 + (I.z1 - I.z0) * c); b.part('floors').box([I.x0, m.top - 6, z - 1], [I.x1, m.top - 3, z + 2], 'dark_oak_beam'); }
    k.b.anchor('altar', 'interact', [x, m.y, az + 4], 0);
    addRoom(k, m, { name: 'nave', type: 'chapel', area: I, door: 'front', height: 54 });
    return k;
  },
});
