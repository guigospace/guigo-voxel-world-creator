import { BlueprintBuilder } from '../core/builder.js';
import { defineModel } from '../core/registry.js';
import type { TextureRef } from '../core/types.js';
import { archOutline } from './gatehouse.js';
import { finish, flag, hangingCloth } from './parts.js';
import { flat, fortressStyle, scaled, styleParam, type FortressStyle } from './styles.js';

/** Wall between the timbers of the service buildings of each style. */
const infill = (id: string, s: FortressStyle): TextureRef => (id === 'castle' ? 'plaster_cream' : id === 'ruined' ? 'old_planks' : id === 'elven' ? 'plaster_white' : s.upper);

export const barracks = defineModel({
  id: 'barracks', name: 'Barracks', category: 'fortress',
  description: 'Long soldiers\' house with stone foot, timber frame and gable roof. Inside: two rows of bunk beds with chests, a table and weapon racks. Door on the front.',
  tags: ['soldiers', 'military', 'building', 'sleep', 'castle', 'guard'],
  params: {
    width: { type: 'number', default: 13, min: 8, max: 22, description: 'Width in metres (longer = more bunks)' },
    depth: { type: 'number', default: 7, min: 6, max: 10, description: 'Depth in metres' },
    style: styleParam(),
    furnished: { type: 'boolean', default: true, description: 'Bunks, chests, table and racks inside' },
  },
  presets: {
    castle: { description: 'Timber-framed barracks', params: {} },
    nordic: { description: 'Log house for warriors', params: { style: 'nordic', width: 15 } },
    dark: { description: 'Dark garrison', params: { style: 'dark' } },
    small: { description: 'Guard house', params: { width: 8, depth: 6 } },
  },
  footprint: (p) => ({ width: p.width + 1.2, depth: p.depth + 2, height: 3.2 + p.depth * 0.55 + 1 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Barracks'), s = fortressStyle(p.style), hx = Math.round(p.width * 5), hz = Math.round(p.depth * 5), H = 31, rise = Math.round(hz * 1.05), wall = infill(p.style, s);
    b.part('walls').box([-hx, 0, -hz], [hx, H, hz], wall, { hollow: 3 }).box([-hx - 1, 0, -hz - 1], [hx + 1, 11, hz + 1], s.base, { hollow: 3 }).box([-hx - 1, 11, -hz - 1], [hx + 1, 12, hz + 1], s.trim);
    b.part('frame');
    const bays = Math.max(2, Math.round((2 * hx) / 26)), bay = (2 * hx) / bays;
    for (let i = 0; i <= bays; i++) { const x = Math.min(hx - 2, Math.max(-hx - 1, Math.round(-hx + i * bay) - 1)); b.box([x, 12, hz], [x + 3, H, hz + 1], s.timber, { mirror: 'z' }); }
    b.box([-hx - 1, H - 3, -hz - 1], [hx + 1, H, hz + 1], s.timber).box([hx, 12, hz - 2], [hx + 1, H, hz + 1], s.timber, { mirror: 'xz' }).box([hx, 12, -1], [hx + 1, H, 2], s.timber, { mirror: 'x' });
    b.part('interior').carve([-hx + 3, 2, -hz + 3], [hx - 3, H + 2, hz - 3]).box([-hx + 3, 1, -hz + 3], [hx - 3, 2, hz - 3], flat(s.boards));
    b.box([-hx + 2, 1, -hz + 2], [hx - 2, H + 1, hz - 2], scaled(wall, 3), { mode: 'paint', hollow: 1 }).box([-hx + 3, 1, -hz + 3], [hx - 3, 2, hz - 3], flat(s.boards));
    b.part('roof').roof('gable', [-hx - 4, -hz - 6], [hx + 4, hz + 6], H - 3, rise + 5, scaled(s.roof, 1.5), { ridge: 'x', thickness: 4 }).roof('gable', [-hx - 4, -hz - 6], [hx + 4, hz + 6], H - 6, rise + 5, '#4A3423', { ridge: 'x', thickness: 1, mode: 'paint' });
    b.roof('gable', [-hx, -hz], [hx, hz], H, rise, wall, { ridge: 'x', thickness: 1, gableTex: wall, mode: 'fill' });
    b.box([-hx - 5, H + rise + 1, -2], [hx + 5, H + rise + 4, 2], s.timber);
    b.part('chimney').box([hx - 18, H, -hz + 6], [hx - 10, H + rise + 10, -hz + 14], s.wall).box([hx - 19, H + rise + 10, -hz + 5], [hx - 9, H + rise + 12, -hz + 15], s.trim).carve([hx - 16, H + rise + 6, -hz + 8], [hx - 12, H + rise + 12, -hz + 12]);
    b.part('door').box([-8, 0, hz - 3], [8, 25, hz + 2], s.timber).carve([-6, 2, hz - 4], [6, 23, hz + 2]).box([-8, 0, hz + 1], [8, 2, hz + 7], s.trim).box([-6, 2, hz - 13], [-5, 23, hz - 3], s.boards).box([-6, 6, hz - 13], [-5, 8, hz - 3], s.metal).box([-6, 18, hz - 13], [-5, 20, hz - 3], s.metal);
    b.part('porch').box([-13, 26, hz + 1], [13, 28, hz + 9], s.roof).box([-12, 28, hz + 1], [12, 30, hz + 5], s.roof).box([10, 0, hz + 6], [12, 26, hz + 8], s.timber, { mirror: 'x' });
    b.part('windows');
    for (let i = 0; i < bays; i++) {
      const x = Math.round(-hx + (i + 0.5) * bay);
      if (Math.abs(x) >= 14) b.box([x - 5, 14, hz], [x + 5, 25, hz + 1], s.timber).box([x - 4, 15, hz - 3], [x + 4, 24, hz + 1], s.window).box([x - 1, 15, hz], [x, 24, hz + 1], s.timber).box([x - 4, 19, hz], [x + 4, 20, hz + 1], s.timber);
      b.box([x - 4, 15, -hz - 1], [x + 4, 24, -hz], s.timber).box([x - 3, 16, -hz - 1], [x + 3, 23, -hz + 3], s.window);
    }
    b.part('weapon-rack');
    const rx = hx - 14; b.box([rx - 8, 8, hz + 1], [rx + 8, 9, hz + 3], s.timber).box([rx - 8, 2, hz + 1], [rx + 8, 3, hz + 3], s.timber);
    for (let i = -7; i < 8; i += 4) b.box([rx + i, 1, hz + 3], [rx + i + 1, 13, hz + 4], 'oak_beam').box([rx + i, 13, hz + 3], [rx + i + 1, 16, hz + 4], 'iron');
    hangingCloth(b.part('banner'), 0, 45, hz + 6, 3, 10, s);
    if (p.furnished) {
      b.part('bunks');
      let n = 0;
      for (let x = -hx + 5; x + 21 <= hx - 4; x += 24) for (const [z, back] of [[-hz + 4, true], [hz - 13, false]] as const) {
        if (!back && x < 16 && x + 21 > -16) continue;
        for (const y of [2, 14]) b.box([x, y + 2, z], [x + 20, y + 4, z + 9], s.boards).box([x + 1, y + 4, z + 1], [x + 19, y + 5, z + 8], 'cloth_white').box([x + 6, y + 5, z + 1], [x + 19, y + 6, z + 8], s.cloth).box([x + 1, y + 5, z + 2], [x + 5, y + 6, z + 7], 'canvas');
        for (const [dx, dz] of [[0, 0], [19, 0], [0, 8], [19, 8]] as const) b.box([x + dx, 2, z + dz], [x + dx + 1, 20, z + dz + 1], s.timber);
        b.anchor(`bed-${++n}`, 'bed', [x + 10, 7, z + 4], back ? 0 : 180);
      }
      b.part('table').box([-16, 8, -4], [16, 9, 4], s.boards).box([12, 2, -3], [14, 8, 3], s.timber, { mirror: 'x' }).box([-15, 5, 6], [15, 6, 9], s.boards, { mirror: 'z' }).box([12, 2, 7], [13, 5, 8], s.timber, { mirror: 'xz' }).box([-1, 9, -1], [1, 11, 1], 'lamp_light');
    }
    b.anchor('door', 'door', [0, 0, hz + 7], 0).anchor('light', 'light', [0, 12, 0]);
    return finish(b);
  },
});

export const prison = defineModel({
  id: 'prison', name: 'Prison', category: 'fortress',
  description: 'Low stone jail with barred windows and a row of iron cells along the back; the guard\'s room is in front. Flat battlement roof.',
  tags: ['jail', 'dungeon', 'cell', 'building', 'castle'],
  params: {
    cells: { type: 'int', default: 3, min: 2, max: 6, description: 'Number of cells (each 2.4 m wide)' },
    style: styleParam(),
  },
  presets: { castle: { description: 'Three cells', params: {} }, dark: { description: 'Dungeon of a dark lord', params: { style: 'dark', cells: 5 } } },
  footprint: (p) => ({ width: p.cells * 2.4 + 1.8, depth: 8, height: 4.6 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Prison'), s = fortressStyle(p.style), hx = p.cells * 12 + 4, hz = 34, H = 32;
    b.part('walls').box([-hx, 0, -hz], [hx, H, hz], s.wall, { hollow: 4 }).box([-hx - 2, 0, -hz - 2], [hx + 2, 5, hz + 2], s.base).box([-hx - 1, 5, -hz - 1], [hx + 1, 9, hz + 1], s.base);
    b.part('rooms').carve([-hx + 4, 2, -hz + 4], [hx - 4, H - 3, hz - 4]).box([-hx + 4, 1, -hz + 4], [hx - 4, 2, hz - 4], s.floor);
    b.part('parapet').box([-hx - 1, H - 1, -hz - 1], [hx + 1, H + 1, hz + 1], s.trim).box([-hx, H + 1, -hz], [hx, H + 6, hz], s.wall).carve([-hx + 3, H + 1, -hz + 3], [hx - 3, H + 6, hz - 3]).box([-hx + 3, H, -hz + 3], [hx - 3, H + 1, hz - 3], s.floor);
    for (let x = -hx + 6; x < hx - 6; x += 10) b.box([x - 4, H + 6, hz - 3], [x + 2, H + 10, hz], s.wall, { mirror: 'z' });
    b.part('cells');
    for (let i = 0; i < p.cells; i++) {
      const x = -p.cells * 12 + i * 24;
      if (i) b.box([x - 1, 2, -hz + 4], [x + 1, H - 3, -4], s.wall);
      b.box([x + 1, 2, -5], [x + 2, H - 3, -4], s.metal, { repeat: { count: 8, step: [3, 0, 0] } }).box([x, 12, -5], [x + 24, 13, -4], s.metal).box([x, 24, -5], [x + 24, 25, -4], s.metal);
      b.box([x + 13, 2, -4], [x + 22, 24, -3], s.metal).carve([x + 14, 3, -4], [x + 21, 23, -3]).box([x + 13, 12, -4], [x + 16, 15, -2], 'gold');
      b.box([x + 3, 2, -hz + 4], [x + 21, 4, -hz + 11], 'hay');
      b.box([x + 8, 18, -hz - 1], [x + 16, 27, -hz], s.trim).carve([x + 9, 19, -hz - 1], [x + 15, 26, -hz + 4]).box([x + 10, 19, -hz + 1], [x + 11, 26, -hz + 2], s.metal, { repeat: { count: 3, step: [2, 0, 0] } });
      b.anchor(`cell-${i + 1}`, 'spawn', [x + 12, 2, -18], 0);
    }
    b.part('door').box([-8, 0, hz - 4], [8, 25, hz + 1], s.trim).carve([-6, 2, hz - 5], [6, 23, hz + 1]).box([-6, 2, hz - 15], [-5, 23, hz - 4], s.boards).box([-8, 0, hz], [8, 1, hz + 6], s.trim);
    b.part('windows').box([16, 14, hz], [26, 24, hz + 1], s.trim, { mirror: 'x' }).carve([17, 15, hz - 4], [25, 23, hz + 1], { mirror: 'x' });
    for (const x of [18, 21, 23]) b.box([x, 15, hz - 2], [x + 1, 23, hz - 1], s.metal, { mirror: 'x' });
    b.part('guard-desk').box([hx - 24, 8, 8], [hx - 8, 9, 18], s.boards).box([hx - 23, 2, 9], [hx - 9, 8, 17], s.timber).box([hx - 18, 9, 12], [hx - 16, 12, 14], 'lamp_light');
    b.anchor('door', 'door', [0, 0, hz + 6], 0).anchor('guard', 'work', [hx - 16, 2, 5], 0);
    return finish(b);
  },
});

export const throneHall = defineModel({
  id: 'throne-hall', name: 'Throne hall', category: 'fortress',
  description: 'Great hall of a citadel: long nave with columns, tall coloured windows, steep roof, corner pinnacles, carpet and a raised throne at the back. Entrance on the front (+Z).',
  tags: ['castle', 'palace', 'king', 'hall', 'great-hall', 'building'],
  params: {
    width: { type: 'number', default: 13, min: 10, max: 20, description: 'Width in metres' },
    depth: { type: 'number', default: 22, min: 14, max: 36, description: 'Length in metres' },
    height: { type: 'number', default: 8, min: 6, max: 12, description: 'Wall height in metres' },
    style: styleParam(),
  },
  presets: {
    castle: { description: 'Royal hall', params: {} },
    dark: { description: 'Hall of a dark lord', params: { style: 'dark', height: 10 } },
    elven: { description: 'White hall', params: { style: 'elven', height: 10 } },
    mead: { description: 'Nordic mead hall', params: { style: 'nordic', height: 6, depth: 24 } },
  },
  footprint: (p) => ({ width: p.width + 3, depth: p.depth + 5, height: p.height + p.width * 0.8 + 3 }),
  build(p) {
    const b = new BlueprintBuilder(0.2, 'Throne hall'), s = fortressStyle(p.style), hx = b.v(p.width / 2), hz = b.v(p.depth / 2), H = b.v(p.height) + 4, rise = Math.round(hx * 1.5), T = 4;
    const glass: TextureRef = p.style === 'dark' ? 'ember' : p.style === 'ruined' ? s.slit : p.style === 'nordic' ? 'window_lit' : 'stained_glass';
    b.part('walls').box([-hx - 2, 0, -hz - 2], [hx + 2, 4, hz + 2], s.base).box([-hx, 4, -hz], [hx, H, hz], s.wall, { hollow: T }).box([-hx, 4, -hz], [hx, 8, hz], s.wall, { hollow: T }).box([-hx - 1, H - 1, -hz - 1], [hx + 1, H, hz + 1], s.trim);
    b.carve([-hx + T, 4, -hz + T], [hx - T, H, hz - T]).box([-hx + T, 3, -hz + T], [hx - T, 4, hz - T], s.floor);
    b.part('roof').roof('gable', [-hx - 3, -hz + 1], [hx + 3, hz - 1], H - 1, rise + 3, s.roof, { ridge: 'z', thickness: 4 }).roof('gable', [-hx - 3, -hz + 1], [hx + 3, hz - 1], H - 4, rise + 3, '#4A3423', { ridge: 'z', thickness: 1, mode: 'paint' });
    b.part('gables');
    for (const z of [-hz, hz - 3]) for (let y = 0; y < rise + 5; y += 2) { const w = Math.round((hx + 2) * (1 - y / (rise + 5))); if (w > 0) b.box([-w, H + y, z], [w, H + y + 2, z + 3], s.wall).box([w, H + y, z], [w + 1, H + y + 2, z + 3], s.trim, { mirror: 'x' }); }
    b.box([-1, H + rise + 3, hz - 3], [1, H + rise + 10, hz - 1], s.accent, { mirror: 'z' }).box([-1, H + rise + 2, -hz + 3], [1, H + rise + 3, hz - 3], s.accent);

    const bays = Math.max(2, Math.round((2 * hz) / 20)), bay = (2 * hz) / bays;
    b.part('buttresses');
    for (let i = 0; i <= bays; i++) {
      const z = Math.min(hz - 4, Math.max(-hz, Math.round(-hz + i * bay) - 2));
      b.box([hx, 0, z], [hx + 5, Math.round(H * 0.45), z + 4], s.wall, { mirror: 'x' }).box([hx, Math.round(H * 0.45), z], [hx + 5, Math.round(H * 0.45) + 1, z + 4], s.trim, { mirror: 'x' }).box([hx, 0, z], [hx + 3, H - 5, z + 4], s.wall, { mirror: 'x' }).box([hx, H - 5, z], [hx + 3, H - 4, z + 4], s.trim, { mirror: 'x' });
    }
    b.part('windows');
    for (let i = 0; i < bays; i++) {
      const z = Math.round(-hz + (i + 0.5) * bay), y0 = 12, y1 = H - 6;
      const shape = (r: number, d: number): [number, number][] => [[z - r, y0 - d], [z + r, y0 - d], [z + r, y1 - 4], [z, y1 + d], [z - r, y1 - 4]];
      for (const x of [hx, -hx - 1]) b.extrude('x', shape(4, 1), x, x + 1, s.trim);
      for (const x of [hx - T, -hx - 1]) b.extrude('x', shape(3, 0), x, x + T + 1, glass);
    }
    b.part('pinnacles');
    for (const z of [hz - 3, -hz + 3]) b.cylinder([hx - 0.5, 0, z], H + 8, 5, s.wall, { mirror: 'x' }).cylinder([hx - 0.5, H + 7, z], 2, 6, s.trim, { mirror: 'x' }).cylinder([hx - 0.5, H + 9, z], 15, 6.5, s.roof, { radiusTop: 0.6, mirror: 'x' }).box([hx - 1, H + 23, z], [hx, H + 27, z + 1], s.accent, { mirror: 'x' });
    b.carve([-hx + T, 4, -hz + T], [hx - T, H - 1, hz - T]);
    b.box([-hx + T - 1, 4, -hz + T - 1], [-hx + T, H, hz - T + 1], scaled(s.wall, 2.5), { mode: 'paint', mirror: 'x' }).box([-hx + T, 4, hz - T], [hx - T, H, hz - T + 1], scaled(s.wall, 2.5), { mode: 'paint', mirror: 'z' });
    b.part('windows'); for (let i = 0; i < bays; i++) { const z = Math.round(-hz + (i + 0.5) * bay); for (const x of [hx - T, -hx + T - 1]) b.extrude('x', [[z - 3, 12], [z + 3, 12], [z + 3, H - 10], [z, H - 6], [z - 3, H - 10]], x, x + 1, glass); }
    b.part('front');
    b.extrude('z', archOutline(9, 16, 25), hz, hz + 2, s.trim).op({ op: 'extrude', axis: 'z', points: archOutline(6, 14, 21), start: hz - T - 1, end: hz + 3, mode: 'carve' });
    b.box([-10, 0, hz], [10, 4, hz + 5], s.base).box([-10, 3, hz - T], [10, 4, hz + 5], s.floor);
    for (let i = 0; i < 4; i++) b.box([-9, 0, hz + 5 + i * 2], [9, 4 - i, hz + 7 + i * 2], flat(s.trim));
    b.box([6, 4, hz - T - 6], [7, 18, hz - T], s.boards, { mirror: 'x' });
    const roseY = H + 1; b.cylinder([-0.5, roseY, hz], 1, 7, s.trim, { axis: 'z' }).cylinder([-0.5, roseY, hz - 3], 4, 5.5, glass, { axis: 'z' }).box([-1, roseY - 5, hz], [0, roseY + 6, hz + 1], s.trim).box([-6, roseY, hz], [5, roseY + 1, hz + 1], s.trim);
    hangingCloth(b.part('banners'), 14, H - 4, hz, 2, Math.round(H * 0.4), s, { mirror: 'x' });
    flag(b, 0, H + rise + 4, 0, 14, s);

    b.part('columns');
    const cx = Math.round(hx * 0.52);
    for (let i = 1; i < bays; i++) { const z = Math.round(-hz + i * bay); b.cylinder([cx, 4, z], H - 5, 2, s.trim, { mirror: 'x' }).cylinder([cx, 4, z], 2, 3, s.base, { mirror: 'x' }).cylinder([cx, H - 4, z], 3, 3.2, s.base, { mirror: 'x' }); }
    b.part('dais').box([-14, 4, -hz + T], [14, 5, -hz + T + 14], flat(s.trim)).box([-11, 5, -hz + T], [11, 6, -hz + T + 11], flat(s.trim)).box([-8, 6, -hz + T], [8, 7, -hz + T + 8], flat(s.trim));
    b.part('throne').box([-3, 7, -hz + T + 1], [3, 10, -hz + T + 6], s.accent).box([-3, 10, -hz + T + 1], [3, 19, -hz + T + 2], s.accent).box([-2, 10, -hz + T + 2], [2, 17, -hz + T + 3], s.cloth).box([-2, 10, -hz + T + 3], [2, 11, -hz + T + 6], s.cloth).box([3, 7, -hz + T + 1], [4, 13, -hz + T + 6], s.accent, { mirror: 'x' });
    b.part('carpet').box([-3, 4, -hz + T + 14], [3, 5, hz - T], p.style === 'elven' ? 'cloth_green' : 'carpet_red');
    b.anchor('door', 'door', [0, 4, hz], 0).anchor('throne', 'seat', [0, 11, -hz + T + 5], 0).anchor('light', 'light', [0, H - 6, 0]);
    return finish(b);
  },
});
