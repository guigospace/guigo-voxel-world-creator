import { conditionParam, defineBuilding, doorParam, even, metresParam, styleParam } from './kit/define.js';
import { crossBoards, door, lantern } from './kit/doors.js';
import { floors, partition } from './kit/floors.js';
import { hangingSign } from './kit/extras.js';
import { barrel, hayBale } from './kit/props.js';
import { rafters, roof } from './kit/roofs.js';
import { addRoom } from './kit/rooms.js';
import { dress, foundation, walls } from './kit/walls.js';
import { windowRow } from './kit/windows.js';
import { startKit } from './shared/start.js';

export const stable = defineBuilding({
  id: 'stable', name: 'Stable',
  description: 'Long low building with a row of horse stalls behind half doors, a covered walk with posts in front, hay, troughs and a tack room at one end.',
  tags: ['horse', 'animals', 'farm', 'travel', 'mount', 'inn'],
  params: {
    stalls: { type: 'int', default: 4, min: 2, max: 7, description: 'Horse boxes of 2.6 m; the building is 2.6 m per stall plus a 3.4 m tack room' },
    depth: metresParam(6, 5, 8, 'Wall to wall front to back, metres (the covered walk adds 2 m)'),
    style: styleParam('timber'), condition: conditionParam, door: doorParam,
  },
  presets: {
    inn: { description: 'Small stable for a roadside inn', params: { stalls: 3 } },
    royal: { description: 'Long brick stable of a manor', params: { stalls: 7, style: 'brick', depth: 7 } },
    ranch: { description: 'Log stable', params: { style: 'log', stalls: 5 } },
  },
  footprint: (p) => ({ width: p.stalls * 2.6 + 3.4 + 1.4, depth: p.depth + 4.2, height: 3 + (p.depth + 3) * 0.45 }),
  build(p, ctx) {
    const k = startKit('Stable', ctx, { ...p, lit: 0.2 }, { flowerBoxes: 0, shutter: null, windowWidth: 7, windowHeight: 7, floor: 'floorboards_oak' }), S = 26, tack = 34, w = p.stalls * S + tack, d = even(p.depth), s = k.style;
    const m = k.mass({ width: w, depth: d, z: -11 }), I = m.inner, r = m.rect, f = k.facade(m, 'front', 'doors'), hinge = ctx.rng.fork('stable');
    foundation(k, m); walls(k, m); floors(k, m, { ground: 'floorboards_oak' });
    k.b.part('floors').box([I.x0, m.y - 1, I.z0], [r.x0 + p.stalls * S - 1, m.y, I.z1], 'dirt_path');
    for (let i = 0; i < p.stalls; i++) {
      const u = i * S + S / 2, y = m.y, x = r.x0 + i * S, open = hinge.chance(0.25), b = k.b;
      k.reserve(m, 'front', { u0: u - 11, u1: u + 11, y0: 0, y1: y + 26 });
      b.part('doors'); f.box(u - 9, y, 0, u + 9, y + 23, 1, s.trim).carve(u - 7, y, -2, u + 7, y + 21, 2);
      if (open) { f.box(u - 8, y, -9, u - 7, y + 11, -2, s.door); } else { f.box(u - 7, y, -2, u + 7, y + 11, -1, s.door); crossBoards(f.offset(-1), u - 7, u + 7, y, y + 11, s.trim); }
      f.box(u + 9, y + 11, 0, u + 16, y + 21, 1, s.door); crossBoards(f.offset(1), u + 9, u + 16, y + 11, y + 21, s.trim);
      if (i) partition(k, I, 'z', x - 1, y, 15, null, 'oak_planks');
      // manger, straw and water
      b.part('details').box([x + 4, y + 5, I.z0], [x + 18, y + 9, I.z0 + 5], 'oak_boards').box([x + 5, y + 8, I.z0 + 1], [x + 17, y + 10, I.z0 + 4], 'hay').ellipsoid([x + 13, y, I.z0 + 16], [9, 1.4, 8], 'hay', { mode: 'fill', noise: 0.6, noiseSeed: i + 1 });
      b.anchor(`stall-${i + 1}`, 'spawn', [x + S / 2, y, Math.round((I.z0 + I.z1) / 2)], 0);
    }
    const edge = r.x0 + p.stalls * S;
    partition(k, I, 'z', edge - 1, m.y, 26, Math.round(I.z0 + 14));
    door(k, m, 'front', { u: w - tack / 2, open: p.door === 'open', anchor: 'door' });
    // covered walk
    const front = r.z1, D = 20, flat = s.roofKind === 'flat', fr = k.facade(m, 'front', 'porch'), n = p.stalls + 1, step = Math.floor((w - 3) / n);
    fr.box(0, 0, 1, w, 1, D, 'floor_slabs');
    fr.box(0, 1, D - 4, 3, 22, D - 1, s.frame, { repeat: { count: n + 1, step: fr.step(step) } }).box(0, 20, D - 4, w, 23, D - 1, s.frame);
    const slope = flat ? 0 : 8;
    fr.profile([[-1, 23 + slope], [-1, 26 + slope], [D + 3, 24], [D + 3, 21]], -4, w + 4, flat ? 'oak_planks' : s.roof);
    const info = roof(k, m, { kind: flat ? 'flat' : 'gable', ridge: 'x', pitch: Math.min(s.pitch, 0.85), overhang: 4 });
    // yard details
    hayBale(k, r.x0 + 12, 1, front + 8); if (p.stalls > 2) hayBale(k, r.x0 + 12, 7, front + 8);
    k.b.part('details').box([edge - 24, 1, front + 11], [edge - 4, 7, front + 18], 'cobblestone').box([edge - 22, 5, front + 13], [edge - 6, 7, front + 16], 'water');
    barrel(k, r.x1 - 5, 1, front + 6);
    lantern(k, m, 'front', w - tack + 5, m.y + 17); hangingSign(k, m, 'front', w - 4, m.y + 10, 'boot');
    if (!flat) rafters(k, m, info);
    dress(k, m, { sides: ['back', 'left', 'right'] }); for (const side of ['back', 'left', 'right'] as const) windowRow(k, m, side, { sill: 13, bay: 26 });
    addRoom(k, m, { name: 'tack-room', type: 'storage', area: { ...I, x0: edge + 1 }, door: 'front', blocked: [{ x0: edge, x1: edge + 10, z0: I.z0 + 8, z1: I.z0 + 20 }] });
    return k;
  },
});
