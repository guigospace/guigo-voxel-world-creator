import { conditionParam, defineBuilding, doorParam, even, litParam, metresParam, styleParam } from './kit/define.js';
import { door } from './kit/doors.js';
import type { Side } from './kit/facade.js';
import { balcony, ivy, roofChimney, wallChimney } from './kit/extras.js';
import { floors, passage, stairs } from './kit/floors.js';
import { dormers, rafters, roof } from './kit/roofs.js';
import { addRoom } from './kit/rooms.js';
import { dress, foundation, walls } from './kit/walls.js';
import { windowRow, windowsAround } from './kit/windows.js';
import { startKit } from './shared/start.js';

export const manor = defineBuilding({
  id: 'manor', name: 'Manor',
  description: 'U-shaped residence of a noble or rich merchant: central body with columned portico and balcony, two projecting wings, dormers and many chimneys. 9 rooms or more; good for quests and estates.',
  tags: ['mansion', 'noble', 'rich', 'estate', 'villa', 'residential', 'landmark'],
  params: {
    width: metresParam(22, 18, 28, 'Wall to wall including the wings, metres'), depth: metresParam(13, 11, 16, 'Wings front to back, metres; the central body is 3.4 m shorter'), floors: { type: 'int', default: 2, min: 1, max: 3, description: 'Storeys of 2.8 m' },
    style: styleParam('elegant'), condition: conditionParam, door: doorParam, lit: litParam,
  },
  presets: {
    palace: { description: 'White manor with slate roofs', params: {} },
    tudor: { description: 'Timber-framed country manor', params: { style: 'timber' } },
    brick: { description: 'Brick estate house with three storeys', params: { style: 'brick', floors: 3, width: 20 } },
    hacienda: { description: 'Mediterranean estate', params: { style: 'plaster', floors: 1, width: 24 } },
    haunted: { description: 'Abandoned mansion', params: { style: 'stone', condition: 'ruined' } },
  },
  footprint: (p) => ({ width: p.width + 1.8, depth: p.depth + 2.2, height: p.floors * 2.8 + 7.5 }),
  build(p, ctx) {
    const k = startKit('Manor', ctx, p), s = k.style, W = even(p.width), D = even(p.depth), wing = Math.round(W * 0.14) * 2, z0 = -D / 2, set = 34, flat = s.roofKind === 'flat', plan = ctx.rng.fork('manor');
    const c = k.mass({ id: 'main', floors: p.floors, rect: { x0: -W / 2 + wing - 2, x1: W / 2 - wing + 2, z0: z0 + 6, z1: z0 + D - set } });
    const l = k.mass({ id: 'left', floors: p.floors, rect: { x0: -W / 2, x1: -W / 2 + wing, z0, z1: z0 + D } }), r = k.mass({ id: 'right', floors: p.floors, rect: { x0: W / 2 - wing, x1: W / 2, z0, z1: z0 + D } });
    const w = c.rect.x1 - c.rect.x0, all = [c, l, r];
    for (const m of all) { foundation(k, m, 6); walls(k, m); floors(k, m); }
    stairs(k, c, { side: 'back', u: Math.round(w * 0.24), width: 13, run: 3 });
    door(k, c, 'front', { open: p.door === 'open', width: 18, height: 23, double: true, arched: true });
    for (let i = 0; i < p.floors; i++) { passage(k, l, 'right', D - (c.rect.z1 - z0) + 22, i, 12); passage(k, r, 'left', c.rect.z1 - z0 - 22, i, 12); }
    // portico with columns, balcony on top
    const f = k.facade(c, 'front', 'porch'), u = w / 2, P = 20, h = c.y + 26, tr = s.framing === 'timber' || s.framing === 'logs' ? s.frame : s.trim;
    f.box(u - 26, 0, 0, u + 26, c.y, P, 'floor_slabs').box(u - 14, 0, P, u + 14, 1, P + 4, 'floor_slabs').box(u - 27, h - 3, 0, u + 27, h, P + 1, tr);
    for (const q of [u - 24, u - 12, u + 9, u + 21]) f.box(q, c.y, P - 4, q + 3, h - 3, P - 1, tr).box(q - 1, c.y, P - 5, q + 4, c.y + 2, P, tr).box(q - 1, h - 5, P - 5, q + 4, h - 3, P, tr);
    if (p.floors > 1) {
      f.box(u - 27, h, 0, u + 27, h + 1, P + 1, 'floor_slabs').box(u - 26, h + 9, P - 1, u + 26, h + 10, P, tr).box(u - 26, h + 1, P - 1, u - 25, h + 9, P, tr, { repeat: { count: 18, step: f.step(3) } });
      for (const q of [u - 27, u + 25]) f.box(q, h + 1, P - 2, q + 2, h + 12, P + 1, tr).box(q, h + 9, 0, q + 1, h + 10, P, tr);
      door(k, c, 'front', { floor: 1, width: 14, double: true, open: false, anchor: null, step: false, arched: true });
    } else if (!flat) f.poly([[u - 28, h], [u, h + 14], [u + 28, h]], 0, P + 2, s.roof).poly([[u - 24, h], [u, h + 12], [u + 24, h]], P + 1, P + 2, s.wall);
    // roofs: long ridge in the centre, crossing ridges on the wings
    const ci = roof(k, c, { kind: flat ? 'flat' : 'hip', ridge: 'x', ends: { left: wing >> 1, right: wing >> 1 } });
    for (const m of [l, r]) { const info = roof(k, m, { kind: s.roofKind, ridge: 'z' }); rafters(k, m, info); if (s.pitch > 0.75) { dormers(k, m, info, m === l ? 'left' : 'right', 2); } }
    if (!flat) { if (s.pitch > 0.75) dormers(k, c, ci, 'front', w > 90 ? 4 : 3); for (const a of [0.24, 0.76]) roofChimney(k, c, a, 0.34, { width: 10 }); }
    wallChimney(k, l, 'left', D * 0.5); wallChimney(k, r, 'right', D * 0.5); rafters(k, c, ci);
    if (p.floors > 1 && s.id !== 'timber') for (const m of [l, r]) { door(k, m, 'front', { floor: 1, width: 12, open: false, anchor: null, step: false, arched: true }); balcony(k, m, 'front', wing / 2, 1, { width: 28, depth: 8 }); }
    dress(k, c, { sides: ['front', 'back'] }); dress(k, l); dress(k, r);
    windowRow(k, c, 'front'); windowRow(k, c, 'back'); windowsAround(k, l); windowsAround(k, r);
    if (plan.chance(0.7)) ivy(k, k.facade(l, 'front'), 6, l.top - 10, 24); if (plan.chance(0.4)) ivy(k, k.facade(r, 'right'), 10, r.top - 10, 26);
    // rooms: hall in the middle, two per wing
    const L = c.inner, types = [['great-hall', 'dining-room', 'kitchen', 'library', 'study'], ['study', 'bedroom', 'bathroom', 'bedroom', 'children-room'], ['library', 'bedroom', 'storage', 'bedroom', 'storage']];
    for (let i = 0; i < p.floors; i++) {
      const t = types[Math.min(i, 2)]!, n = i ? `floor-${i + 1}` : 'ground', y = c.y + i * 28, zp = c.rect.z1 - 22;
      addRoom(k, c, { name: `${n}-hall`, type: t[0]!, area: L, floor: i, door: 'front', blocked: [{ x0: L.x0, x1: L.x0 + 9, z0: zp - 6, z1: zp + 6 }, { x0: L.x1 - 9, x1: L.x1, z0: zp - 6, z1: zp + 6 }, ...(i ? [] : [{ x0: -11, x1: 11, z0: L.z1 - 11, z1: L.z1 }])] });
      for (const [m, side, a] of [[l, 'right', 1], [r, 'left', 3]] as const) {
        const I = m.inner, cut = c.rect.z1 - 38; wall(k, I.x0, I.x1, cut, y);
        addRoom(k, m, { name: `${n}-${m.id}-front`, type: t[a]!, area: { ...I, z0: cut + 2 }, floor: i, door: side as Side, doorAt: zp, blocked: [{ x0: (I.x0 + I.x1) / 2 - 6, x1: (I.x0 + I.x1) / 2 + 6, z0: cut + 2, z1: cut + 11 }] });
        addRoom(k, m, { name: `${n}-${m.id}-back`, type: t[a + 1]!, area: { ...I, z1: cut }, floor: i, door: 'front' });
      }
    }
    return k;
  },
});
/** Partition along x with a doorway in the middle. */
function wall(k: import('./kit/building.js').BuildingKit, x0: number, x1: number, z: number, y: number): void {
  const m = (x0 + x1) / 2, a = Math.round(m) - 6;
  k.b.part('partitions').box([x0, y, z], [x1, y + 26, z + 2], k.style.inner).box([a - 2, y, z], [a + 14, y + 23, z + 2], k.style.frame).carve([a, y, z - 1], [a + 12, y + 21, z + 3]);
}
