import type { TextureRef } from '../core/types.js';
import { conditionParam, defineBuilding, doorParam, even, floorsParam, litParam, metresParam, styleParam } from './kit/define.js';
import { awning, hangingSign, roofChimney } from './kit/extras.js';
import { goods, barrel, crate } from './kit/props.js';
import { dormers, rafters, roof } from './kit/roofs.js';
import { layoutRooms } from './kit/rooms.js';
import { bays, dress, foundation, walls } from './kit/walls.js';
import { windowAt, windowsAround } from './kit/windows.js';
import { startKit } from './shared/start.js';

export const TRADES = ['general', 'weapons', 'potions', 'clothes', 'jewels', 'books', 'fish', 'greengrocer', 'cobbler', 'herbs'] as const;
type Trade = (typeof TRADES)[number];
interface Look { icon: string; cloth: TextureRef; goods: readonly TextureRef[] }
const LOOKS: Record<Trade, Look> = {
  general: { icon: 'coin', cloth: 'cloth_green', goods: ['#C9A25A', '#8C5A32', '#B7453C', '#D9CDB0'] },
  weapons: { icon: 'sword', cloth: 'cloth_red', goods: ['iron', 'dark_iron', 'iron', 'bronze'] },
  potions: { icon: 'potion', cloth: 'cloth_purple', goods: ['#7ED1C2', '#C05FD0', '#E0635A', '#6FA8E8'] },
  clothes: { icon: 'cloth', cloth: 'cloth_blue', goods: ['cloth_red', 'cloth_yellow', 'cloth_blue', 'cloth_white'] },
  jewels: { icon: 'gem', cloth: 'cloth_black', goods: ['gold', '#E0486B', 'gold', '#58B8E8'] },
  books: { icon: 'book', cloth: 'cloth_blue', goods: ['#8A2E2E', '#2E4F7E', '#3B6B3F', '#8A6A2A'] },
  fish: { icon: 'fish', cloth: 'cloth_blue', goods: ['#A9BECB', '#C7D4DB', '#8FA9BA', '#D8A48C'] },
  greengrocer: { icon: 'leaf', cloth: 'cloth_green', goods: ['#D9483B', '#E8892E', '#7DB544', '#E8CC4A'] },
  cobbler: { icon: 'boot', cloth: 'cloth_yellow', goods: ['leather', '#4A3020', 'leather', '#A56B3B'] },
  herbs: { icon: 'leaf', cloth: 'cloth_purple', goods: ['#6FA046', '#A6C66B', '#8E6FD0', '#D8C46A'] },
};

export const shop = defineBuilding({
  id: 'shop', name: 'Shop',
  description: 'Free-standing store with display windows, striped awning, hanging sign and goods outside that show the trade; home upstairs. Use for merchants, armourers, alchemists and other vendors.',
  tags: ['store', 'merchant', 'vendor', 'town', 'market', 'trade'],
  params: {
    trade: { type: 'enum', default: 'general', options: TRADES, description: 'What it sells: changes sign, awning colour and goods' },
    width: metresParam(7.6, 6, 11, 'Wall to wall along the front, metres'), depth: metresParam(7, 6, 10, 'Wall to wall front to back, metres'),
    floors: floorsParam(2, 3), style: styleParam('timber'), condition: conditionParam, door: doorParam, lit: litParam,
  },
  presets: {
    armourer: { description: 'Stone weapon shop', params: { trade: 'weapons', style: 'stone' } },
    alchemist: { description: 'Tall potion shop', params: { trade: 'potions', style: 'timber', width: 6.4, floors: 3 } },
    jeweller: { description: 'Elegant jeweller', params: { trade: 'jewels', style: 'elegant', width: 9 } },
    bazaar: { description: 'Desert general store', params: { trade: 'greengrocer', style: 'adobe' } },
    bookshop: { description: 'Brick bookshop', params: { trade: 'books', style: 'brick' } },
  },
  footprint: (p) => ({ width: p.width + 1.4, depth: p.depth + 3.2, height: p.floors * 2.8 + 1 + p.width * 0.65 }),
  build(p, ctx) {
    const look = LOOKS[p.trade], k = startKit('Shop', ctx, p, { cloth: look.cloth }), w = even(p.width), d = even(p.depth), plan = ctx.rng.fork('shop'), flat = k.style.roofKind === 'flat';
    const m = k.mass({ width: w, depth: d, z: -8, floors: p.floors });
    foundation(k, m); walls(k, m);
    const { doorU, split } = layoutRooms(k, m, { types: [['shop', p.trade === 'potions' ? 'alchemy-lab' : 'storage', 'storage'], ['living-room', 'bedroom', 'kitchen'], ['bedroom', 'storage', 'study']], door: { open: p.door === 'open' } });
    // display windows on both sides of the door
    const f = k.facade(m, 'front'), y = m.y + 6, list = bays(w), i = list.findIndex((b) => Math.abs(b.center - doorU) < 1);
    for (const b of [list[i - 1], list[i + 1]]) if (b) {
      windowAt(k, f, b.center, y, { style: 'shopfront', width: Math.min(17, b.u1 - b.u0 - 4), height: 15, lit: p.lit > 0 });
      k.reserve(m, 'front', { u0: b.u0, u1: b.u1, y0: y - 2, y1: y + 19 });
    }
    const span = Math.min(w - 4, split === null ? w - 6 : 3 * (list[0]!.u1 - list[0]!.u0) - 2), center = Math.max(span / 2 + 1, Math.min(w - span / 2 - 1, doorU));
    awning(k, m, 'front', center, m.y + 26, span, { depth: 13 });
    if (p.floors > 1) hangingSign(k, m, 'front', center + (doorU < w / 2 ? 1 : -1) * (span / 2 - 2), m.y + 30, look.icon);
    else hangingSign(k, m, 'front', doorU < w / 2 ? w - 4 : 3, m.y + 14, look.icon);
    const front = m.rect.z1, x = (u: number): number => Math.round(m.rect.x0 + u);
    if (p.condition !== 'ruined') { goods(k, x(doorU - 15), 0, front + 6, look.goods); goods(k, x(doorU + 15), 0, front + 6, [...look.goods].reverse()); }
    if (split !== null) { const u = doorU < w / 2 ? w - 9 : 9; barrel(k, x(u), 0, front + 5); crate(k, x(u + (doorU < w / 2 ? -9 : 9)), 0, front + 5); }
    // roof
    const info = roof(k, m, { ridge: w <= d + 12 && k.style.roofKind === 'gable' && plan.chance(0.6) ? 'z' : 'x', finials: k.style.id === 'nordic' });
    if (info.ridge === 'x' && !flat && k.style.pitch > 0.75) dormers(k, m, info, 'front', plan.int(1, 2));
    if (!flat) { roofChimney(k, m, doorU < w / 2 ? 0.8 : 0.22, 0.32); rafters(k, m, info); }
    dress(k, m); windowsAround(k, m);
    return k;
  },
});
