import { conditionParam, defineBuilding, doorParam, even, metresParam, optionalTexture } from './kit/define.js';
import { crossBoards } from './kit/doors.js';
import { floors } from './kit/floors.js';
import { door } from './kit/doors.js';
import { hayBale } from './kit/props.js';
import { roof } from './kit/roofs.js';
import { coneRoof } from './kit/round.js';
import { addRoom } from './kit/rooms.js';
import { cornerPosts, foundation, walls, band } from './kit/walls.js';
import { windowAt, windowRow } from './kit/windows.js';
import type { Style } from './kit/style.js';
import { startKit } from './shared/start.js';

const LOOKS: Record<string, Partial<Style>> = {
  red: { ground: { id: 'oak_boards', tint: '#D65A4E' }, frame: '#EDE6D6', trim: '#EDE6D6', roof: 'slate_roof', door: { id: 'oak_boards', tint: '#C24A40' } },
  weathered: { ground: 'old_planks', frame: 'dead_wood', trim: 'dead_wood', roof: 'wood_shingles', door: 'old_planks' },
  green: { ground: { id: 'oak_boards', tint: '#7FA68C' }, frame: '#EDE6D6', trim: '#EDE6D6', roof: 'wood_shingles', door: { id: 'oak_boards', tint: '#6E967C' } },
  timber: { ground: 'plaster_cream', frame: 'dark_oak_beam', trim: 'dark_oak_beam', roof: 'thatch', door: 'dark_oak_boards' },
};

export const barn = defineBuilding({
  id: 'barn', name: 'Barn',
  description: 'Farm barn with a double-pitched gambrel roof, huge crossed doors, hay loft with opening and hoist, cupola and optional silo. One tall space inside with a loft at the back.',
  tags: ['farm', 'hay', 'animals', 'rural', 'storage'],
  params: {
    width: metresParam(9, 7, 12, 'Wall to wall along the front, metres'), depth: metresParam(12, 8, 16, 'Wall to wall front to back, metres'),
    look: { type: 'enum', default: 'red', options: ['red', 'weathered', 'green', 'timber'], description: 'Colours: red with white trim, weathered grey, green, or half-timbered with thatch' },
    silo: { type: 'boolean', default: false, description: 'Round grain silo on the right side (3.6 m more footprint)' },
    condition: conditionParam, door: doorParam, roofTexture: optionalTexture('Roof texture'),
  },
  presets: {
    red: { description: 'Classic red barn', params: {} },
    ranch: { description: 'Big barn with silo', params: { width: 11, depth: 15, silo: true } },
    old: { description: 'Weathered grey barn', params: { look: 'weathered', condition: 'worn' } },
    medieval: { description: 'Thatched tithe barn', params: { look: 'timber', depth: 15 } },
  },
  footprint: (p) => ({ width: p.width + (p.silo ? 9 : 1.4), depth: p.depth + 2.4, height: 4.5 + p.width * 0.6 }),
  build(p, ctx) {
    const look = LOOKS[p.look]!, k = startKit('Barn', ctx, { ...p, style: 'log', lit: 0 }, { framing: 'none', wall: 'GROUND', inner: '#8E6A42', floor: 'floorboards_oak', overhang: 6, shutter: null, flowerBoxes: 0, window: 'cross', windowWidth: 7, windowHeight: 8, foundation: 'cobblestone', ...look });
    const w = even(p.width), d = even(p.depth), m = k.mass({ width: w, depth: d, z: -5, storey: 34 }), s = k.style, thatch = p.look === 'timber';
    foundation(k, m); walls(k, m); floors(k, m, { ground: 'dirt', ceiling: false });
    door(k, m, 'front', { width: 28, height: 27, double: true, outside: true, open: p.door === 'open', cross: s.trim });
    door(k, m, 'back', { width: 14, height: 21, double: false, open: p.door === 'open', cross: s.trim });
    const info = roof(k, m, { kind: thatch ? 'gable' : 'gambrel', ridge: 'z', pitch: thatch ? 1.05 : 1.15, gableWindow: false });
    cornerPosts(k, m, m.y + 2, m.top, 3, s.frame); band(k, m, m.top - 2, 2, 1, s.frame);
    // open loft with hay on the street side
    const f = k.facade(m, 'front', 'windows'), c = w / 2, y = m.top + 4;
    f.box(c - 9, y - 1, 0, c + 9, y + 15, 1, s.trim).carve(c - 8, y, -2, c + 8, y + 14, 1).box(c - 8, y, -8, c + 8, y + 8, -2, 'hay').box(c - 8, y, -5, c + 8, y + 5, -1, 'hay');
    for (const [a, b] of [[c - 18, c - 9], [c + 9, c + 18]] as const) { f.box(a, y, 0, b, y + 14, 1, s.door); crossBoards(f.offset(1), a, b, y, y + 14, s.trim); }
    f.box(c - 1, y + 17, -2, c + 1, y + 19, 11, s.frame).box(c, y + 6, 9, c + 1, y + 17, 10, 'hay').box(c - 1, y + 4, 8, c + 2, y + 6, 11, 'dark_iron');
    // loft over the back third with a ladder, supported by posts
    const I = m.inner, lz = Math.round(I.z0 + d * 0.32), b = k.b.part('stairs'), ly = m.y + 24;
    b.box([I.x0, ly - 2, I.z0], [I.x1, ly, lz], 'oak_planks').box([I.x0, ly - 4, lz - 2], [I.x1, ly - 2, lz], 'oak_beam');
    for (const x of [-16, 14]) b.box([x, m.y, lz - 2], [x + 2, ly - 4, lz], 'oak_beam');
    b.box([-4, m.y, lz], [-3, ly + 8, lz + 1], 'oak_beam', { repeat: { count: 2, step: [7, 0, 0] } }).box([-3, m.y + 2, lz], [3, m.y + 3, lz + 1], 'oak_beam', { repeat: { count: 8, step: [0, 3, 0] } });
    for (const [x, z] of [[I.x0 + 8, I.z0 + 6], [I.x0 + 20, I.z0 + 6], [I.x1 - 9, I.z0 + 7]] as const) hayBale(k, x, ly, z);
    k.b.anchor('loft', 'spawn', [0, ly, I.z0 + 12], 0);
    // cupola with weather vane
    const cz = Math.round((m.rect.z0 + m.rect.z1) / 2), top = info.top, r = k.b.part('roof-trim');
    r.box([-6, top - 6, cz - 6], [6, top + 8, cz + 6], s.frame).box([-5, top + 1, cz - 6], [5, top + 6, cz + 6], '#33291F').box([-6, top + 1, cz - 5], [6, top + 6, cz + 5], '#33291F');
    for (let i = 0; i < 2; i++) r.box([-5, top + 2 + i * 2, cz - 6], [5, top + 3 + i * 2, cz + 6], s.frame).box([-6, top + 2 + i * 2, cz - 5], [6, top + 3 + i * 2, cz + 5], s.frame);
    r.roof('pyramid', [-8, cz - 8], [8, cz + 8], top + 8, 8, s.roof).box([0, top + 16, cz], [1, top + 23, cz + 1], 'dark_iron').box([0, top + 20, cz - 4], [1, top + 21, cz + 5], 'dark_iron').box([0, top + 19, cz + 3], [1, top + 22, cz + 5], 'dark_iron').box([-2, top + 18, cz], [3, top + 19, cz + 1], 'dark_iron');
    for (const side of ['left', 'right'] as const) windowRow(k, m, side, { sill: 14 });
    for (const u of [9, w - 9]) windowAt(k, k.facade(m, 'back'), u, m.y + 14, {});
    if (p.silo) {
      const x = m.rect.x1 + 19, z = m.rect.z0 + 26, h = m.top + 26, q = k.b.part('details');
      q.cylinder([x, 0, z], h, 17, { id: 'old_planks', mapping: 'wall' }, { hollow: 3 }); for (let i = 0; i < 5; i++) q.cylinder([x, 6 + i * Math.floor(h / 5), z], 1, 17.7, 'dark_iron', { hollow: 2 });
      coneRoof(k, x, z, h, 20, 14, s.roof, 'dark_iron'); q.box([x - 3, 2, z + 15], [x + 4, 14, z + 18], s.door);
    }
    hayBale(k, m.rect.x0 + 7, 0, m.rect.z1 + 8);
    addRoom(k, m, { name: 'barn', type: 'storage', area: { ...I, z0: lz + 4 }, door: 'front', height: 28 });
    return k;
  },
});
