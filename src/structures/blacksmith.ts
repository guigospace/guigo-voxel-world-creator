import { conditionParam, defineBuilding, doorParam, even, litParam, metresParam, styleParam } from './kit/define.js';
import { hangingSign } from './kit/extras.js';
import { anvil, barrel, crate } from './kit/props.js';
import { rafters, roof } from './kit/roofs.js';
import { layoutRooms } from './kit/rooms.js';
import { forgeHearth, openShed } from './kit/sheds.js';
import { dress, foundation, walls } from './kit/walls.js';
import { windowsAround } from './kit/windows.js';
import { startKit } from './shared/start.js';

export const blacksmith = defineBuilding({
  id: 'blacksmith', name: 'Blacksmith',
  description: 'Stone workshop with an open forge under a timber porch: burning hearth, big chimney, anvil, quench barrel, coal and weapon rack. Sells and repairs gear.',
  tags: ['forge', 'smith', 'weapons', 'craft', 'village', 'town', 'work'],
  params: {
    width: metresParam(12, 10, 15, 'Workshop plus forge porch, metres'), depth: metresParam(8, 7, 10, 'Wall to wall front to back, metres'),
    floors: { type: 'int', default: 1, min: 1, max: 2, description: 'Storeys of the workshop; the second one is the smith\'s home' },
    style: styleParam('stone'), condition: conditionParam, door: doorParam, lit: litParam,
  },
  presets: {
    village: { description: 'Small stone forge', params: {} },
    town: { description: 'Two-storey timber workshop', params: { style: 'timber', floors: 2 } },
    nordic: { description: 'Dark wooden viking forge', params: { style: 'nordic' } },
    abandoned: { description: 'Cold ruined forge', params: { condition: 'ruined' } },
  },
  footprint: (p) => ({ width: p.width + 1.4, depth: p.depth + 2.2, height: p.floors * 2.8 + 6.5 }),
  build(p, ctx) {
    const k = startKit('Blacksmith', ctx, p, { chimney: 'dark_stone_bricks', floor: 'floor_slabs', cloth: 'cloth_black', ...(p.style === 'stone' ? { roof: 'slate_roof' } : {}) }), W = even(p.width), d = even(p.depth), w = Math.round(W * 0.29) * 2, x0 = -W / 2, z0 = -d / 2 - 4;
    const m = k.mass({ rect: { x0, x1: x0 + w, z0, z1: z0 + d }, floors: p.floors }), forge = k.mass({ id: 'forge', y: 1, storey: 27, rect: { x0: x0 + w, x1: W / 2, z0: z0 + 6, z1: z0 + d - 2 } }), g = forge.rect;
    foundation(k, m); walls(k, m); openShed(k, forge, { skip: ['left'] });
    layoutRooms(k, m, { types: [['workshop'], ['bedroom']], split: false, mainOn: 'left', door: { open: p.door === 'open' } });
    const info = roof(k, m, { ridge: 'z', finials: k.style.id === 'nordic' });
    const shed = roof(k, forge, { kind: k.style.roofKind === 'flat' ? 'flat' : 'gable', ridge: 'x', overhang: 5, ends: { left: 0 }, pitch: Math.min(k.style.pitch, 0.7), swept: false, gable: 'dark_oak_boards', gableWindow: false });
    if (p.condition !== 'ruined') forgeHearth(k, g.x1 - 14, g.z0 + 9, 1, shed.top + 14); else forgeHearth(k, g.x1 - 14, g.z0 + 9, 1, shed.top - 2);
    anvil(k, g.x1 - 16, 1, g.z0 + 34);
    barrel(k, g.x1 - 30, 1, g.z0 + 10, 9, 'water');
    // coal heap, weapon rack against the workshop wall and iron bars
    const b = k.b.part('details');
    b.ellipsoid([g.x0 + 10, 1, g.z0 + 9], [7, 5, 6], 'coal_ore', { noise: 0.5 }).ellipsoid([g.x0 + 10, 1, g.z0 + 9], [6, 5.4, 5], '#24262B', { noise: 0.7, noiseSeed: 4 });
    b.box([g.x0, 16, g.z0 + 24], [g.x0 + 2, 17, g.z0 + 46], 'oak_beam').box([g.x0, 8, g.z0 + 24], [g.x0 + 2, 9, g.z0 + 46], 'oak_beam');
    b.box([g.x0 + 1, 7, g.z0 + 26], [g.x0 + 2, 22, g.z0 + 27], 'iron', { repeat: { count: 4, step: [0, 0, 5] } }).box([g.x0 + 1, 10, g.z0 + 25], [g.x0 + 2, 11, g.z0 + 28], 'bronze', { repeat: { count: 4, step: [0, 0, 5] } });
    crate(k, x0 + w - 8, 0, m.rect.z1 + 5, 8); barrel(k, x0 + 7, 0, m.rect.z1 + 5);
    hangingSign(k, m, 'front', w - 6, m.y + 15, 'anvil');
    rafters(k, m, info); dress(k, m); windowsAround(k, m);
    return k;
  },
});
