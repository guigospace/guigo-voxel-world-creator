import { conditionParam, defineBuilding, doorParam, even, floorsParam, litParam, metresParam, styleParam } from './kit/define.js';
import type { Rect } from './kit/facade.js';
import { lantern } from './kit/doors.js';
import { awning, hangingSign, wallChimney, wallSign } from './kit/extras.js';
import { barrel, terraceTable } from './kit/props.js';
import { dormers, rafters, roof } from './kit/roofs.js';
import { layoutRooms, splitPlan } from './kit/rooms.js';
import { dress, foundation, walls } from './kit/walls.js';
import { windowRow, windowsAround } from './kit/windows.js';
import { startKit } from './shared/start.js';

export const tavern = defineBuilding({
  id: 'tavern', name: 'Tavern',
  description: 'Large inn with a gabled front wing, big chimney, mug sign, lanterns and an outdoor terrace with tables and barrels. Tap room and kitchen below, guest rooms above. Social hub of a village or road stop.',
  tags: ['inn', 'bar', 'pub', 'food', 'sleep', 'village', 'town', 'quest'],
  params: {
    width: metresParam(13, 10, 16, 'Wall to wall along the front, metres'), depth: metresParam(11, 9, 13, 'Wall to wall including the front wing, metres'),
    floors: floorsParam(2, 3), style: styleParam('timber'), terrace: { type: 'boolean', default: true, description: 'Tables, barrels and awning beside the wing' },
    condition: conditionParam, door: doorParam, lit: { ...litParam, default: 0.7 },
  },
  presets: {
    village: { description: 'Half-timbered inn', params: {} },
    roadhouse: { description: 'Log road inn', params: { style: 'log', width: 12 } },
    harbor: { description: 'Brick harbour tavern with three storeys', params: { style: 'brick', floors: 3, width: 11 } },
    mead: { description: 'Nordic mead hall', params: { style: 'nordic', floors: 1, width: 15 } },
    haunted: { description: 'Abandoned inn', params: { condition: 'ruined', style: 'stone' } },
  },
  footprint: (p) => ({ width: p.width + 1.8, depth: p.depth + 3.4, height: p.floors * 2.8 + 7 }),
  build(p, ctx) {
    const s0 = p.style === 'adobe' ? {} : { roofKind: 'gable' as const }, k = startKit('Tavern', ctx, p, s0), w = even(p.width), d = even(p.depth), plan = ctx.rng.fork('tavern'), flat = k.style.roofKind === 'flat';
    const mainOn = plan.pick(['left', 'right'] as const), front = d / 2 - 7, project = 28, rect: Rect = { x0: -w / 2, x1: w / 2, z0: front - d, z1: front - project };
    const m = k.mass({ rect, floors: p.floors }), at = splitPlan(m, mainOn).at!, left = mainOn === 'left';
    const wing = k.mass({ id: 'wing', floors: p.floors, rect: { x0: left ? rect.x0 : at, x1: left ? at + 2 : rect.x1, z0: rect.z1 - 2, z1: front } });
    foundation(k, m); foundation(k, wing); walls(k, m); walls(k, wing, { skip: ['back'] });
    const upper = ['bedroom', 'bedroom', 'bedroom'];
    layoutRooms(k, m, { types: [['tavern-hall', 'kitchen', 'storage'], upper], mainOn, wing, door: { open: p.door === 'open', width: 16, double: true, arched: true, lantern: true } });
    const W = wing.rect.x1 - wing.rect.x0, D = rect.z1 - rect.z0, far = left ? 'right' : 'left';
    lantern(k, wing, 'front', W / 2 - 12, wing.y + 17);
    if (p.floors > 1) wallSign(k, wing, 'front', W / 2, wing.y + 25, 'mug', { width: 30 });
    hangingSign(k, wing, 'front', left ? W - 5 : 4, wing.y + (p.floors > 1 ? 32 : 13), 'mug');
    // roofs: the wing repeats the gable towards the street
    const info = roof(k, m, { ridge: 'x', finials: k.style.id === 'nordic' });
    if (!flat) roof(k, wing, { kind: 'gable', ridge: 'z', ends: { back: Math.floor(D / 2) }, pitch: Math.min(k.style.pitch, (k.style.pitch * D) / (W + 2)), finials: k.style.id === 'nordic' }); else roof(k, wing);
    wallChimney(k, m, far, D * 0.5, { width: 18, out: 6 }); if (!flat) wallChimney(k, m, mainOn, left ? D * 0.25 : D * 0.75, { width: 13 });
    if (!flat && k.style.pitch > 0.75) dormers(k, m, info, 'back', 3);
    rafters(k, m, info);
    dress(k, m); dress(k, wing, { sides: ['front', 'left', 'right'] });
    windowsAround(k, m); for (const s of ['front', 'left', 'right'] as const) windowRow(k, wing, s);
    if (p.terrace) {
      const x0 = left ? wing.rect.x1 : rect.x0, x1 = left ? rect.x1 : wing.rect.x0, cx = Math.round((x0 + x1) / 2), z = rect.z1 + 27, b = k.b.part('porch');
      b.box([x0 + 1, 0, rect.z1 + 1], [x1 - 1, 1, front + 12], 'floor_slabs');
      const u = cx - rect.x0;
      if (p.condition !== 'ruined') awning(k, m, 'front', u, m.y + 26, Math.min(44, x1 - x0 - 8), { depth: 16, posts: true });
      for (const dx of x1 - x0 > 58 ? [-14, 14] : [0]) terraceTable(k, cx + dx, 1, z, 18);
      const bx = left ? wing.rect.x1 + 6 : wing.rect.x0 - 6; barrel(k, bx, 1, rect.z1 + 8, 10); barrel(k, bx, 1, rect.z1 + 16, 10); barrel(k, bx, 11, rect.z1 + 12, 10);
    }
    return k;
  },
});
