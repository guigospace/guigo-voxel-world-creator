import type { TextureRef } from '../core/types.js';
import { conditionParam, defineBuilding, doorParam, litParam } from './kit/define.js';
import { door } from './kit/doors.js';
import { layoutRooms, addRoom } from './kit/rooms.js';
import { roofChimney } from './kit/extras.js';
import { roof } from './kit/roofs.js';
import { coneRoof, roundFloor, roundTower, spiralStairs } from './kit/round.js';
import { dress, foundation, walls } from './kit/walls.js';
import { windowAt, windowsAround } from './kit/windows.js';
import { startKit } from './shared/start.js';

const STRIPES: Record<string, TextureRef> = { red: '#B8382F', blue: '#2F5B8C', black: '#2E3136', green: '#3C7A5A' };

export const lighthouse = defineBuilding({
  id: 'lighthouse', name: 'Lighthouse',
  description: 'Tall striped round tower with spiral stairs, iron gallery and a glowing glass lantern room, plus an optional keeper\'s cottage. Landmark for coasts, harbours and islands.',
  tags: ['coast', 'harbor', 'landmark', 'tower', 'light', 'sea', 'island'],
  params: {
    height: { type: 'number', default: 15, min: 9, max: 24, description: 'Height of the gallery above the ground, metres (rounded to storeys of 2.8 m)' },
    stripes: { type: 'enum', default: 'red', options: ['red', 'blue', 'black', 'green', 'none'], description: 'Colour of the painted bands; none = bare stone' },
    cottage: { type: 'boolean', default: true, description: 'Keeper\'s house attached on the left' },
    lamp: { type: 'boolean', default: true, description: 'Lamp burning' },
    condition: conditionParam, door: doorParam, lit: litParam,
  },
  presets: {
    classic: { description: 'White with red bands', params: {} },
    tall: { description: 'Tall blue tower alone on a rock', params: { height: 22, stripes: 'blue', cottage: false } },
    ancient: { description: 'Bare stone tower', params: { stripes: 'none', height: 12 } },
    abandoned: { description: 'Dark and broken', params: { condition: 'ruined', lamp: false } },
  },
  footprint: (p) => ({ width: p.cottage ? 15.4 : 7.4, depth: 9.2, height: Math.round((p.height * 10 - 2) / 28) * 2.8 + 6.5 }),
  build(p, ctx) {
    const bare = p.stripes === 'none', k = startKit('Lighthouse', ctx, { ...p, style: bare ? 'stone' : 'plaster' }, { wall: bare ? 'stone_bricks' : 'plaster_white', ground: bare ? 'stone_bricks' : 'plaster_white', trim: 'limestone', foundation: 'cobblestone', shutter: null, window: 'arched', windowWidth: 7, windowHeight: 11, roofKind: 'gable', pitch: 0.9, floor: 'floorboards_oak', flowerBoxes: 0.4, ...(bare ? {} : { roof: { id: 'slate_roof' } }) });
    const levels = Math.max(3, Math.round((p.height * 10 - 2) / 28)), H = 2 + levels * 28, s = k.style, b = k.b, x = p.cottage ? 40 : 0, z = -6, r0 = 32, r1 = 23;
    const t = roundTower(k, { x, z, y1: H, r0, r1, wall: 3 }), slabs = Array.from({ length: levels + 1 }, (_, i) => 2 + i * 28);
    if (!bare) for (let i = 1; i < levels; i += 2) { const y = 2 + i * 28; b.part('walls').cylinder([x, y, z], 28, t.radiusAt(y), STRIPES[p.stripes]!, { radiusTop: t.radiusAt(y + 27), hollow: 1.6 }); }
    b.part('foundation').cylinder([x, 0, z], 8, r0 + 2, s.foundation, { radiusTop: r0 + 1, hollow: 4 });
    for (const y of slabs) roundFloor(k, t, y, y === H ? 'floor_slabs' : undefined);
    let a = 60;
    for (let i = 0; i < levels; i++) a = spiralStairs(k, t, { y0: slabs[i]!, y1: slabs[i + 1]!, angle: a, slabs: [slabs[i + 1]!], width: 8 });
    door(k, t.mass, 'front', { open: p.door === 'open', arched: true, ...(bare ? {} : { tex: STRIPES[p.stripes]! }) });
    for (let i = 1; i < levels; i++) { const side = (['front', 'right', 'back', 'left'] as const)[i % 4]!, y = slabs[i]! + 9; windowAt(k, k.facade(t.mass, side).offset(Math.ceil(t.radiusAt(y + 5)) - r0), r0 + 0.5, y, { wall: 5, box: false }); }
    // gallery on corbels
    const R = r1 + 9, g = b.part('balcony');
    for (let i = 0; i < 4; i++) g.cylinder([x, H - 6 + i, z], 1, r1 + 1 + i * 2, s.trim, { hollow: 3 + i * 2 });
    g.cylinder([x, H - 2, z], 2, R, s.trim, { hollow: R - r1 + 4 }).cylinder([x, H + 9, z], 1, R - 0.5, 'dark_iron', { hollow: 1.3 }).cylinder([x, H + 4, z], 1, R - 0.5, 'dark_iron', { hollow: 1.3 });
    for (let i = 0; i < 24; i++) { const q = (i * Math.PI) / 12; g.box([Math.round(x + (R - 1) * Math.sin(q)), H, Math.round(z + (R - 1) * Math.cos(q))], [Math.round(x + (R - 1) * Math.sin(q)) + 1, H + 9, Math.round(z + (R - 1) * Math.cos(q)) + 1], 'dark_iron'); }
    // lantern room: low wall, glass, ribs, lamp
    const L = 20, on = p.lamp && p.condition !== 'ruined', c = b.part('lantern');
    c.cylinder([x, H, z], 6, L, s.wall, { hollow: 2 }).cylinder([x, H + 6, z], 17, L - 0.5, on ? '#FFE3A0' : '#8FB4C4', { hollow: 1.2, glow: on });
    for (let i = 0; i < 12; i++) { const q = ((i + 0.5) * Math.PI) / 6, px = Math.round(x + (L - 0.4) * Math.sin(q)), pz = Math.round(z + (L - 0.4) * Math.cos(q)); c.box([px, H + 6, pz], [px + 1, H + 23, pz + 1], 'dark_iron'); }
    c.cylinder([x, H + 14, z], 1, L, 'dark_iron', { hollow: 1.4 });
    c.carve([x - 5, H, z - L - 2], [x + 6, H + 21, z - L + 4]).box([x - 6, H, z - L], [x - 5, H + 21, z - L + 2], 'dark_iron').box([x + 6, H, z - L], [x + 7, H + 21, z - L + 2], 'dark_iron').box([x - 6, H + 21, z - L], [x + 7, H + 23, z - L + 2], 'dark_iron');
    c.cylinder([x, H, z], 6, 3, 'bronze').cylinder([x, H + 6, z], 9, 4.5, on ? 'lamp_light' : 'glass', on ? { glow: true } : {}).cylinder([x, H + 15, z], 2, 4, 'bronze');
    coneRoof(k, x, z, H + 23, L + 3, 16, bare ? 'copper' : STRIPES[p.stripes]!, 'gold');
    k.b.anchor('lamp', 'light', [x, H + 10, z]); k.b.anchor('gallery', 'spawn', [x, H, z - L - 5], 180);
    // largest square inside the ring of the stairs; upper floors are too narrow for furniture
    const fit = (y: number): number => Math.floor((t.radiusAt(y + 26) - 11) / 1.42);
    for (let i = 0; i < levels; i++) if (fit(slabs[i]!) >= 10) addRoom(k, { ...t.mass, y: slabs[i]! }, { name: `tower-${i + 1}`, type: 'storage', area: { x0: x - fit(slabs[i]!), x1: x + fit(slabs[i]!) + 1, z0: z - fit(slabs[i]!), z1: z + fit(slabs[i]!) + 1 }, door: 'front', height: 24 });
    if (p.cottage) {
      const m = k.mass({ id: 'cottage', rect: { x0: -70, x1: x - 26, z0: -30, z1: 28 } });
      foundation(k, m); walls(k, m); layoutRooms(k, m, { types: [['living-room']], split: false, door: { open: p.door === 'open', u: 30, hood: true, anchor: 'cottage-door' } });
      roof(k, m, { ridge: 'x', ends: { right: 0 } });
      roofChimney(k, m, 0.2, 0.35); dress(k, m); windowsAround(k, m, ['front', 'back', 'left']);
    }
    return k;
  },
});
