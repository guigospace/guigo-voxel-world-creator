import type { TextureRef } from '../core/types.js';
import { conditionParam, defineBuilding, doorParam, even, litParam, metresParam, styleParam } from './kit/define.js';
import { door } from './kit/doors.js';
import { banner, hangingSign, roofChimney, SIGN_ICONS, wallSign } from './kit/extras.js';
import { floors, stairs } from './kit/floors.js';
import { rafters, roof } from './kit/roofs.js';
import { coneRoof, roundFloor, roundTower } from './kit/round.js';
import { addRoom } from './kit/rooms.js';
import { bays, dress, foundation, walls } from './kit/walls.js';
import { windowAt, windowsAround } from './kit/windows.js';
import { startKit } from './shared/start.js';

export const guildHall = defineBuilding({
  id: 'guild-hall', name: 'Guild hall',
  description: 'Imposing hall with its great gable between two round corner turrets, tall windows, banners and the guild emblem over double doors. Quest hub for adventurers, merchants, mages or craftsmen.',
  tags: ['guild', 'quest', 'adventurer', 'hall', 'town', 'city', 'landmark'],
  params: {
    width: metresParam(12, 10, 15, 'Wall to wall along the front without turrets, metres'), depth: metresParam(15, 11, 19, 'Wall to wall front to back, metres'), floors: { type: 'int', default: 2, min: 1, max: 3, description: 'Storeys; the ground one is a 3.4 m high hall' },
    emblem: { type: 'enum', default: 'shield', options: SIGN_ICONS, description: 'Picture on sign: shield (adventurers), sword (fighters), book (mages), coin (merchants), anvil (smiths)...' },
    banners: { type: 'texture', default: '', description: 'Cloth of the banners; empty = chosen by seed' }, style: styleParam('stone'), condition: conditionParam, door: doorParam, lit: { ...litParam, default: 0.6 },
  },
  presets: {
    adventurers: { description: 'Stone hall with shield', params: {} },
    mages: { description: 'Elegant academy with purple banners', params: { style: 'elegant', emblem: 'book', banners: 'cloth_purple', floors: 3 } },
    merchants: { description: 'Brick merchant guild', params: { style: 'brick', emblem: 'coin', banners: 'cloth_yellow' } },
    hunters: { description: 'Timber hunters lodge', params: { style: 'timber', emblem: 'leaf', banners: 'cloth_green' } },
  },
  footprint: (p) => ({ width: p.width + 3.6, depth: p.depth + 3.6, height: p.floors * 3.4 + 2 + p.width * 0.75 }),
  build(p, ctx) {
    const cloth: TextureRef | undefined = p.banners || undefined, k = startKit('Guild hall', ctx, p, { roofKind: p.style === 'adobe' ? 'flat' : 'gable', pitch: 1.15, ...(p.style === 'timber' ? { ground: 'stone_bricks' } : {}), ...(cloth ? { cloth } : {}) }), s = k.style, w = even(p.width), d = even(p.depth), S = 34, flat = s.roofKind === 'flat';
    const m = k.mass({ width: w, depth: d, z: -7, floors: p.floors, storey: S }), c = w / 2;
    foundation(k, m, 7); walls(k, m); floors(k, m, { ground: 'floor_slabs' });
    if (p.floors > 1) stairs(k, m, { side: 'left', reverse: true, width: 12 });
    door(k, m, 'front', { open: p.door === 'open', width: 22, height: 25, double: true, arched: true, lantern: true });
    // turrets hugging the front corners
    const R = 13, top = m.top + 12;
    for (const [i, x] of [m.rect.x0, m.rect.x1 - 1].entries()) {
      const z = m.rect.z1 - 2, t = roundTower(k, { x, z, y1: top, r0: R, r1: R, wall: 2, tex: s.framing === 'timber' ? s.ground : s.wall });
      k.b.part('foundation').cylinder([x, 0, z], 7, R + 1, s.foundation, { hollow: 3 });
      for (const y of [m.y + S - 2, m.top - 2, top - 2]) if (y < top) k.b.part('frame').cylinder([x, y, z], 2, R + 1, s.trim, { hollow: 2 });
      roundFloor(k, t, top - 2);
      coneRoof(k, x, z, top - 1, R + 4, 30, flat ? 'orange_roof_tiles' : s.roof);
      for (let y = 18; y + 18 < top; y += S) windowAt(k, k.facade(t.mass, 'front'), R + 0.5, y, { width: 5, height: 14, style: 'cross', shutters: null, box: false, wall: 3 });
      k.reserve(m, 'front', i ? { u0: w - R - 3, u1: w, y0: 0, y1: top } : { u0: 0, u1: R + 3, y0: 0, y1: top }); k.reserve(m, i ? 'right' : 'left', i ? { u0: 0, u1: R + 3, y0: 0, y1: top } : { u0: d - R - 3, u1: d, y0: 0, y1: top });
    }
    // keep the main room free from the turret walls
    k.b.part('hollow').carve([m.inner.x0, m.y, m.inner.z1 - R - 2], [m.inner.x1, m.top - 1, m.inner.z1]);
    if (p.floors > 1) wallSign(k, m, 'front', c, m.y + S - 5, p.emblem, { width: 34 });
    const info = roof(k, m, { ridge: 'z', finials: s.id === 'nordic' });
    if (!flat && info.top - m.top > 30) { const g = k.facade(m, 'front', 'trim'); g.disc(Math.floor(c), m.top + 26, 6, 0, 1, s.trim).disc(Math.floor(c), m.top + 26, 5, 0, 2, s.cloth).disc(Math.floor(c), m.top + 26, 2, 1, 3, 'gold'); }
    if (!flat) { roofChimney(k, m, 0.25, 0.25, { width: 11 }); roofChimney(k, m, 0.25, 0.75, { width: 11 }); }
    rafters(k, m, info);
    const list = bays(w), hb = (list[1]!.center + list[2]!.center) / 2;
    if (p.condition !== 'ruined') for (const u of list.length >= 5 ? [hb, w - hb] : [c - 24, c + 24]) banner(k, m, 'front', u, m.y + S * Math.min(2, p.floors) - 6, { width: 8, length: 34 });
    hangingSign(k, m, 'front', c + 20, m.y + 22, p.emblem);
    dress(k, m); windowsAround(k, m, ['front', 'back', 'left', 'right'], { height: Math.max(s.windowHeight, 17), sill: 9, shutters: null });
    for (let i = 0; i < p.floors; i++) addRoom(k, m, { name: i ? `floor-${i + 1}` : 'hall', type: i ? (i === 1 ? 'dining-room' : 'bedroom') : 'great-hall', area: m.inner, floor: i, door: i ? 'back' : 'front', ...(i ? { doorAt: m.inner.x0 + 20 } : {}), blocked: i ? [] : [{ x0: -13, x1: 13, z0: m.inner.z1 - 13, z1: m.inner.z1 }] });
    return k;
  },
});
