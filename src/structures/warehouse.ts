import { conditionParam, defineBuilding, doorParam, even, litParam, metresParam } from './kit/define.js';
import { door } from './kit/doors.js';
import { hangingSign } from './kit/extras.js';
import { SIDES } from './kit/facade.js';
import { barrel, crate, sack } from './kit/props.js';
import { rafters, roof, steppedGable } from './kit/roofs.js';
import { layoutRooms } from './kit/rooms.js';
import { bays, dress, foundation, walls } from './kit/walls.js';
import { windowRow } from './kit/windows.js';
import { startKit } from './shared/start.js';

export const warehouse = defineBuilding({
  id: 'warehouse', name: 'Warehouse',
  description: 'Deep storage building with its gable to the street, wide double doors, loading doors on every storey and a hoist beam with rope and crate. For harbours, markets and trading posts.',
  tags: ['storage', 'harbor', 'dock', 'trade', 'cargo', 'industrial'],
  params: {
    width: metresParam(10, 7, 13, 'Wall to wall along the front, metres'), depth: metresParam(13, 8, 16, 'Wall to wall front to back, metres'),
    floors: { type: 'int', default: 2, min: 1, max: 4, description: 'Storeys, each with a loading door under the hoist' },
    style: { type: 'enum', default: 'brick', options: ['brick', 'stone', 'timber', 'nordic', 'adobe'], description: 'brick (canal warehouse), stone (granary), timber (half-timbered), nordic (wooden boathouse), adobe (desert depot)' },
    condition: conditionParam, door: doorParam, lit: { ...litParam, default: 0.15 },
  },
  presets: {
    canal: { description: 'Tall brick canal warehouse with stepped gable', params: { width: 8, floors: 3 } },
    granary: { description: 'Wide stone granary', params: { style: 'stone', width: 12 } },
    boathouse: { description: 'Low wooden warehouse for a dock', params: { style: 'nordic', floors: 1 } },
    derelict: { description: 'Abandoned depot, good for thieves', params: { condition: 'ruined', style: 'timber' } },
  },
  footprint: (p) => ({ width: p.width + 1.4, depth: p.depth + 3, height: p.floors * 2.8 + 1.5 + p.width * 0.65 }),
  build(p, ctx) {
    const k = startKit('Warehouse', ctx, p, { shutter: null, flowerBoxes: 0, window: 'cross', windowWidth: 7, windowHeight: 8, floor: 'floorboards_dark', swept: false }), w = even(p.width), d = even(p.depth), flat = k.style.roofKind === 'flat';
    const m = k.mass({ width: w, depth: d, z: -8, floors: p.floors }), stepped = p.style === 'brick';
    foundation(k, m, 6); walls(k, m);
    layoutRooms(k, m, { types: [['storage'], ['storage']], split: false, ground: 'floor_slabs', door: { open: p.door === 'open', width: 22, height: 23, double: true, cross: k.style.trim } });
    for (let i = 1; i < p.floors; i++) door(k, m, 'front', { floor: i, width: 16, height: 19, double: true, open: false, anchor: null, step: false, cross: k.style.trim });
    const info = roof(k, m, { kind: flat ? 'flat' : 'gable', ridge: 'z', pitch: Math.min(k.style.pitch, 1), gableWindow: false, ...(stepped ? { flush: ['front', 'back'] as const } : {}) });
    if (stepped) for (const s of ['front', 'back'] as const) steppedGable(k, m, info, s, { window: s === 'back' });
    // hoist
    const f = k.facade(m, 'front', 'details'), c = Math.floor(w / 2), y = flat ? m.top + 4 : Math.round(m.top + (info.top - m.top) * 0.62), low = Math.max(m.y + 25, y - 34);
    if (!flat) { f.box(c - 6, m.top + 2, 0, c + 6, y - 3, 1, 'dark_oak_boards').box(c - 7, m.top + 1, 0, c + 7, m.top + 2, 1, k.style.trim); }
    f.box(c - 1, y, -2, c + 1, y + 3, 14, 'dark_oak_beam').profile([[0, y - 7], [0, y - 5], [6, y + 1], [8, y + 1]], c - 1, c + 1, 'dark_oak_beam');
    f.box(c - 1, y - 2, 11, c + 1, y, 13, 'dark_iron').box(c, low + 9, 11, c + 1, y - 2, 12, 'hay').box(c - 1, low + 8, 11, c + 2, low + 9, 12, 'dark_iron');
    f.box(c - 4, low, 8, c + 5, low + 8, 16, 'oak_boards').box(c - 4, low + 3, 7, c + 5, low + 4, 17, 'oak_beam');
    // brick piers between the bays
    if (k.style.framing === 'quoins') for (const s of SIDES) { const g = k.facade(m, s, 'frame'), list = bays(g.length); if (s === 'left' || s === 'right') for (const b of list.slice(1)) g.box(b.u0 - 2, 0, 0, b.u0 + 2, m.top - 2, 1, k.style.ground); }
    const X = m.rect, z = X.z1 + 7;
    crate(k, X.x0 + 8, 0, z, 10); crate(k, X.x0 + 17, 0, z - 1, 8); crate(k, X.x0 + 10, 10, z, 7, 'pine_planks'); barrel(k, X.x1 - 8, 0, z); barrel(k, X.x1 - 16, 0, z - 1); sack(k, X.x1 - 11, 0, z + 5);
    hangingSign(k, m, 'front', 5, m.y + 22, 'coin');
    rafters(k, m, info); dress(k, m); for (const s of SIDES) windowRow(k, m, s, { sill: 13 });
    return k;
  },
});
