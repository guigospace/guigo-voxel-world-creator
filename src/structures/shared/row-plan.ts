import type { Rng } from '../../core/rng.js';
import { BuildingKit, type Condition } from '../kit/building.js';
import { door } from '../kit/doors.js';
import { awning, chimneyStack, hangingSign, jettyBrackets, SIGN_ICONS } from '../kit/extras.js';
import { floors, stairs } from '../kit/floors.js';
import { dormers, roof, steppedGable } from '../kit/roofs.js';
import { addRoom } from '../kit/rooms.js';
import { makeStyle, type Style, type StyleId } from '../kit/style.js';
import { bays, timberFrame, walls } from '../kit/walls.js';
import { windowAt, windowRow } from '../kit/windows.js';

export interface RowHouseOptions {
  name: string; rng: Rng; style: StyleId; overrides?: Partial<Style>; width: number; depth: number; floors: number;
  front: 'auto' | 'gable' | 'eaves' | 'stepped'; ground: 'auto' | 'home' | 'shop'; condition: Condition; open: boolean; lit: number;
}
/** Row house: nothing crosses the side planes, so neighbours can touch. */
export function buildTownhouse(o: RowHouseOptions): BuildingKit {
  const rng = o.rng, style = makeStyle(o.style, rng, o.overrides), k = new BuildingKit({ name: o.name, rng, style, condition: o.condition, lit: o.lit }), plan = rng.fork('plan');
  const flat = style.roofKind === 'flat', front = o.front !== 'auto' ? o.front : style.id === 'brick' ? plan.pick(['stepped', 'stepped', 'eaves'] as const) : style.id === 'elegant' || style.id === 'plaster' ? 'eaves' : plan.pick(['gable', 'gable', 'eaves'] as const);
  const jetty = o.floors > 1 && (style.framing === 'timber' || style.framing === 'boards') ? 4 : 0, levels = jetty && o.floors > 2 && plan.chance(0.5) ? 2 : jetty ? 1 : 0;
  const x0 = -o.width / 2, x1 = o.width / 2, z0 = -o.depth / 2, z1 = o.depth / 2, zg = z1 - jetty * levels, shop = o.ground === 'shop' || (o.ground === 'auto' && plan.chance(0.35));
  const g = k.mass({ id: 'ground', rect: { x0, x1, z0, z1: zg }, floors: levels ? 1 : o.floors }), stack = [g];
  for (let i = 0; i < levels; i++) {
    const below = stack[i]!, last = i === levels - 1;
    stack.push(k.mass({ id: `upper-${i + 1}`, rect: { x0, x1, z0, z1: below.rect.z1 + jetty }, y: below.top, floors: last ? o.floors - 1 - i : 1 }));
  }
  const topMass = stack[stack.length - 1]!, list = bays(o.width), fg = k.facade(g, 'front');
  k.facade(g, 'front', 'foundation').box(0, 0, 0, fg.length, 4, 1, style.foundation); k.facade(g, 'back', 'foundation').box(0, 0, 0, fg.length, 4, 1, style.foundation);
  stack.forEach((m, i) => { walls(k, m, i ? { ground: style.wall } : {}); floors(k, m, { ceiling: m === topMass }); });
  if (o.floors > 1) stairs(k, g, { side: 'left', reverse: true, to: o.floors - 1 });
  door(k, g, 'front', { open: o.open, arched: style.window === 'arched', hood: !shop && !jetty && !flat, lantern: !shop });

  const info = flat ? roof(k, topMass, { kind: 'flat' })
    : front === 'eaves' ? roof(k, topMass, { kind: 'gable', ridge: 'x', flush: ['left', 'right'], overhang: 5, pitch: Math.min(style.pitch, 0.95) })
      : roof(k, topMass, { kind: 'gable', ridge: 'z', flush: front === 'stepped' ? ['left', 'right', 'front', 'back'] : ['left', 'right'], pitch: style.pitch * 1.05, finials: style.id === 'nordic' });
  if (front === 'stepped' && !flat) for (const side of ['front', 'back'] as const) steppedGable(k, topMass, info, side);
  if (front === 'eaves' && !flat) dormers(k, topMass, info, 'front', o.width >= 72 ? 2 : 1);
  chimneyStack(k, x1 - 7, z0 + o.depth * 0.3, topMass.top, info.top + (flat ? 8 : 5), { width: 8, depth: 10 });

  if (shop) {
    const y = g.y + 6;
    for (const bay of [list[0]!, list[list.length - 1]!]) { windowAt(k, fg, bay.center, y, { style: 'shopfront', width: Math.min(15, bay.u1 - bay.u0 - 5), height: 15, lit: k.lit > 0 }); k.reserve(g, 'front', { u0: bay.u0, u1: bay.u1, y0: y - 2, y1: y + 18 }); }
    awning(k, g, 'front', o.width / 2, g.y + 25, o.width - 4, { depth: 12 });
    hangingSign(k, topMass === g ? g : stack[1]!, 'front', o.width - 8, g.top + 8, plan.pick(SIGN_ICONS));
  }
  for (const m of stack) {
    if (m !== g && jetty) jettyBrackets(k, stack[stack.indexOf(m) - 1]!, 'front', jetty, [1, ...list.slice(1).map((b) => b.u0), o.width - 1]);
    frontDress(k, m); windowRow(k, m, 'front'); windowRow(k, m, 'back');
  }
  const names = [shop ? 'shop' : 'living-room', 'bedroom', o.floors > 3 ? 'bedroom' : 'study', 'storage'];
  for (let i = 0; i < o.floors; i++) {
    const host = i === 0 || !levels ? g : stack[Math.min(i, levels)]!, floor = (g.y + i * g.storey - host.y) / host.storey;
    addRoom(k, host, { name: i ? `floor-${i + 1}` : 'ground', type: names[i]!, area: host.inner, floor, door: i ? 'back' : 'front', ...(i ? { doorAt: g.inner.x0 + 17 } : {}), blocked: i ? [] : [{ x0: -8, x1: -6, z0: g.inner.z1 - 12, z1: g.inner.z1 }] });
  }
  return k;
}
/** Frame on the street and yard sides only. */
function frontDress(k: BuildingKit, m: ReturnType<BuildingKit['mass']>): void {
  const s = k.style, L = m.rect.x1 - m.rect.x0;
  if (s.framing === 'timber') { dressTimber(k, m); return; }
  for (const side of ['front', 'back'] as const) {
    const f = k.facade(m, side, 'frame');
    if (s.framing === 'quoins') for (const [dy, w] of [[0, 6], [4, 3]] as const) for (const u of [0, L - w]) f.box(u, m.y + 3 + dy, 0, u + w, m.y + 6 + dy, 1, s.trim, { repeat: { count: Math.floor((m.top - m.y - 5) / 8), step: [0, 8, 0] } });
    else if (s.framing === 'boards' || s.framing === 'logs') for (const u of [0, L - 3]) f.box(u, m.y + 2, 0, u + 3, m.top, 1, s.frame);
    if (s.framing !== 'none') for (let i = 1; i <= m.floors; i++) f.box(0, m.y + i * m.storey - 2, 0, L, m.y + i * m.storey, 1, s.framing === 'quoins' ? s.trim : s.frame);
  }
}
function dressTimber(k: BuildingKit, m: ReturnType<BuildingKit['mass']>): void {
  const s = k.style, plain = JSON.stringify(s.ground) === JSON.stringify(s.wall) || m.id !== 'ground', L = m.rect.x1 - m.rect.x0;
  for (const side of ['front', 'back'] as const) {
    if (!plain) { k.facade(m, side, 'frame').box(0, m.top - 3, 0, L, m.top, 1, s.frame); if (m.floors === 1) continue; }
    timberFrame(k, m, side, Array.from({ length: m.floors }, (_, i) => i).slice(plain ? 0 : 1));
    for (const u of [0, L - 3]) k.facade(m, side, 'frame').box(u, m.y + (plain ? 0 : m.storey), 0, u + 3, m.top, 1, s.frame);
  }
}
