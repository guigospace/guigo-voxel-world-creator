import { conditionParam, defineBuilding, doorParam, even, litParam, metresParam, styleParam } from './kit/define.js';
import { awning, chimneyStack, hangingSign, wallSign } from './kit/extras.js';
import { goods, sack } from './kit/props.js';
import { dormers, rafters, roof } from './kit/roofs.js';
import { layoutRooms } from './kit/rooms.js';
import { dress, foundation, walls } from './kit/walls.js';
import { windowAt, windowsAround } from './kit/windows.js';
import { startKit } from './shared/start.js';

export const bakery = defineBuilding({
  id: 'bakery', name: 'Bakery',
  description: 'Shop with a big domed brick oven on its side, tall smoking chimney, bread sign and loaves on display. Home upstairs.',
  tags: ['food', 'bread', 'shop', 'oven', 'village', 'town'],
  params: {
    width: metresParam(8, 7, 10, 'Shop width without the oven, metres'), depth: metresParam(7.6, 7, 10, 'Wall to wall front to back, metres'),
    floors: { type: 'int', default: 2, min: 1, max: 3, description: 'Storeys of 2.8 m' }, style: styleParam('plaster'), condition: conditionParam, door: doorParam, lit: litParam,
  },
  presets: {
    town: { description: 'Plaster town bakery', params: {} },
    village: { description: 'One-storey stone bakery', params: { style: 'stone', floors: 1 } },
    timber: { description: 'Half-timbered bakery', params: { style: 'timber' } },
  },
  footprint: (p) => ({ width: p.width + 5, depth: p.depth + 3, height: p.floors * 2.8 + 5.5 }),
  build(p, ctx) {
    const k = startKit('Bakery', ctx, p, { cloth: 'cloth_yellow', chimney: 'red_brick' }), w = even(p.width), d = even(p.depth);
    const m = k.mass({ width: w, depth: d, x: -14, z: -7, floors: p.floors }), r = m.rect;
    foundation(k, m); walls(k, m);
    const { doorU } = layoutRooms(k, m, { types: [['shop', 'kitchen', 'storage'], ['living-room', 'bedroom', 'bedroom'], ['bedroom', 'storage', 'storage']], mainOn: 'left', door: { open: p.door === 'open', arched: true } });
    // oven: brick base, dome, mouth towards the street
    const ox = r.x1 + 15, oz = Math.round(r.z0 + d * 0.42), b = k.b.part('details'), y = 9;
    b.box([r.x1, 0, oz - 15], [r.x1 + 31, y, oz + 15], 'cobblestone').box([r.x1, y - 1, oz - 16], [r.x1 + 32, y, oz + 16], 'red_brick');
    b.ellipsoid([ox, y, oz], [14, 14, 13], 'red_brick').box([r.x1, 0, oz - 15], [r.x1 + 1, y, oz + 15], 'cobblestone');
    b.box([ox - 7, y, oz + 9], [ox + 8, y + 11, oz + 15], 'red_brick').box([ox - 5, y, oz + 8], [ox + 6, y + 8, oz + 15], '#2A1D18').box([ox - 5, y, oz + 7], [ox + 6, y + 1, oz + 12], 'ember').box([ox - 3, y + 1, oz + 8], [ox + 4, y + 4, oz + 10], 'fire').box([ox - 8, y + 11, oz + 9], [ox + 9, y + 12, oz + 16], k.style.trim);
    k.b.anchor('oven', 'work', [ox, 0, oz + 20], 180);
    k.reserve(m, 'right', { u0: 0, u1: d, y0: 0, y1: m.y + 26 });
    // lean-to over the oven mouth
    const f = k.facade(m, 'right', 'porch'), c = r.z1 - oz, y1 = m.y + 26;
    f.profile([[0, y1 + 5], [0, y1 + 8], [36, y1 - 3], [36, y1 - 6]], c - 24, c + 19, k.style.roofKind === 'flat' ? 'oak_planks' : k.style.roof);
    for (const u of [c - 23, c + 15]) f.box(u, 0, 32, u + 3, y1 - 5, 35, k.style.frame);
    f.box(c - 24, y1 - 8, 32, c + 19, y1 - 5, 35, k.style.frame);
    // shop front
    const ff = k.facade(m, 'front'), wu = Math.min(w - 13, doorU + 20);
    for (const u of [doorU - 17, wu]) { windowAt(k, ff, u, m.y + 6, { style: 'shopfront', width: 13, height: 15, lit: p.lit > 0 }); k.reserve(m, 'front', { u0: u - 9, u1: u + 9, y0: m.y + 3, y1: m.y + 24 }); }
    awning(k, m, 'front', doorU, m.y + 26, Math.min(52, doorU * 2 - 4), { depth: 13 });
    if (p.floors > 1) hangingSign(k, m, 'front', w - 6, m.y + 27, 'bread'); else wallSign(k, m, 'front', w - 14, m.y + 14, 'bread', { width: 16 });
    const loaves = ['#C98A3E', '#B5712C', '#D9A55A', '#A8662A'], X = (u: number): number => Math.round(r.x0 + u);
    if (p.condition !== 'ruined') { goods(k, X(doorU - 15), 0, r.z1 + 6, loaves); goods(k, X(doorU + 15), 0, r.z1 + 6, loaves); }
    for (const dx of [0, 7]) sack(k, r.x1 + 5 + dx, 0, r.z1 - 6 - dx);
    const info = roof(k, m, { finials: k.style.id === 'nordic' });
    chimneyStack(k, r.x1 + 5, oz - 9, y - 1, info.top + 10, { width: 11, depth: 11 });
    if (info.ridge === 'x' && k.style.pitch > 0.75) dormers(k, m, info, 'front', 1);
    rafters(k, m, info); dress(k, m); windowsAround(k, m);
    return k;
  },
});
