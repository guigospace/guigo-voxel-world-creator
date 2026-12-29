import type { TextureRef } from '../../core/types.js';
import { SIDE_ROTATION, type Facade, type Side } from './facade.js';
import { brace } from './walls.js';
import type { BuildingKit, Mass } from './building.js';

/** Clear opening of a normal door: 1.2 x 2.1 m. */
export const DOOR_WIDTH = 12, DOOR_HEIGHT = 21;
export interface DoorOptions {
  /** Centre along the facade; default the middle. */
  u?: number;
  floor?: number; width?: number; height?: number;
  /** Open leaves are folded inside, against the opening. */
  open?: boolean;
  /** Two leaves. */
  double?: boolean;
  /** Open leaves folded outside, flat against the wall (barns). */
  outside?: boolean;
  /** Border and diagonal boards on the leaves (barns, stables). */
  cross?: TextureRef;
  arched?: boolean;
  tex?: TextureRef; trim?: TextureRef;
  /** Anchor name; `null` for none. Default `door`, then `door-2`... */
  anchor?: string | null;
  /** Stone steps down to the terrain (ground floor only). */
  step?: boolean;
  /** Little roof: call `awning`/`porch` for bigger ones. */
  hood?: boolean;
  lantern?: boolean;
}

/** Door with surround, leaf, step, lantern and anchor. Reserves its wall area: call it before frames and windows. */
export function door(k: BuildingKit, m: Mass, side: Side, o: DoorOptions = {}): { u: number; y: number } {
  const f = k.facade(m, side, 'doors'), s = k.style, w = o.width ?? DOOR_WIDTH, h = o.height ?? DOOR_HEIGHT + (o.arched ? 1 : 0), u = o.u ?? f.length / 2, u0 = Math.round(u - w / 2), u1 = u0 + w;
  const y = m.y + (o.floor ?? 0) * m.storey, y1 = y + h, trim = o.trim ?? s.trim, tex = o.tex ?? s.door, open = o.open ?? true, W = m.wall, double = o.double ?? w > 14;
  k.reserve(m, side, { u0: u0 - 3, u1: u1 + 3, y0: y - 2, y1: y1 + 4 });
  if (o.floor) k.openings.push({ side, area: f.area(u0, u1, -W, 0), y0: y, y1 });
  // surround
  f.box(u0 - 2, y, 0, u1 + 2, y1 + 2, 1, trim);
  if (o.arched) f.box(u0, y1 + 2, 0, u1, y1 + 3, 1, trim).box(Math.floor(u) - 1, y1 + 1, 0, Math.floor(u) + 1, y1 + 4, 2, trim);
  f.carve(u0, y, -W, u1, y1, 2);
  f.box(u0, y - 1, -W, u1, y, 1, m.y === y ? s.foundation : s.floor);
  // leaves
  const leaf = double ? Math.floor(w / 2) : w, iron = 'dark_iron';
  const plank = (a: number, d0: number, b: number, d1: number, knob?: [number, number]): void => {
    f.box(a, y, d0, b, y1, d1, tex);
    for (const yy of [y + 4, y1 - 5]) f.box(a, yy, d0, b, yy + 1, d1, iron);
    if (knob) f.box(knob[0], y + 10, knob[1], knob[0] + 1, y + 11, knob[1] + 1, 'gold');
  };
  if (k.condition === 'ruined') { if (k.rng.fork('leaf').chance(0.5)) f.box(u0 - 1, y, -W - leaf, u0, y1 - 6, -W, tex); }
  else if (!open) { plank(u0, -W, u1, 1 - W, [double ? u0 + leaf - 2 : u1 - 2, 1 - W]); if (double) f.box(u0 + leaf - 1, y, -W, u0 + leaf + 1, y1, 2 - W, trim); if (o.cross) for (let i = 0; i < (double ? 2 : 1); i++) crossBoards(f.offset(1 - W), u0 + i * leaf, u0 + (i + 1) * leaf, y, y1, o.cross); }
  else if (o.outside) { for (const [a, b] of [[u0 - 2 - leaf, u0 - 2], [u1 + 2, u1 + 2 + leaf]] as const) { plank(a, 0, b, 1); if (o.cross) crossBoards(f.offset(1), a, b, y, y1, o.cross); f.box(a, y1 + 1, 0, b, y1 + 2, 2, iron); k.reserve(m, side, { u0: a, u1: b, y0: y, y1: y1 + 2 }); } }
  else { plank(u0 - 1, -W - leaf, u0, -W); if (double) plank(u1, -W - leaf, u1 + 1, -W); }
  if (o.arched) f.box(u0, y1 - 1, 1 - W, u0 + 2, y1, 1, trim).box(u1 - 2, y1 - 1, 1 - W, u1, y1, 1, trim);
  if (y === m.y && (o.step ?? true)) {
    k.b.part('foundation');
    f.box(u0 - 2, 0, 0, u1 + 2, y, 3, s.foundation);
    if (y > 1) f.box(u0 - 3, 0, 3, u1 + 3, y - 1, 6, s.foundation);
  }
  if (o.hood) {
    k.b.part('porch');
    f.profile([[0, y1 + 7], [0, y1 + 9], [8, y1 + 4], [8, y1 + 3]], u0 - 4, u1 + 4, s.roof);
    for (const a of [u0 - 3, u1 + 1]) f.profile([[0, y1 - 4], [0, y1 - 1], [5, y1 + 4], [7, y1 + 4]], a, a + 2, s.frame);
  }
  if (o.lantern) lantern(k, m, side, u1 + 4, y + 17);
  if (o.anchor !== null) {
    const taken = (k.b.done().anchors ?? []).filter((a) => a.kind === 'door').length, p = f.point(Math.floor(u), y, 4);
    k.b.anchor(o.anchor ?? (taken ? `door-${taken + 1}` : 'door'), 'door', p, SIDE_ROTATION[side]);
  }
  return { u, y };
}

/** Border, middle rail and diagonals over a rectangle of the facade. */
export function crossBoards(f: Facade, u0: number, u1: number, y0: number, y1: number, tex: TextureRef): void {
  const mid = Math.round((y0 + y1) / 2);
  f.box(u0, y0, 0, u0 + 1, y1, 1, tex).box(u1 - 1, y0, 0, u1, y1, 1, tex);
  for (const y of [y0, mid, y1 - 1]) f.box(u0, y, 0, u1, y + 1, 1, tex);
  brace(f, [u0, y0], [u1, mid], tex, 1.5); brace(f, [u1, mid], [u0, y1], tex, 1.5);
}
/** Wall lantern on an iron bracket. */
export function lantern(k: BuildingKit, m: Mass, side: Side, u: number, y: number): void {
  const f = k.facade(m, side, 'lights'), a = Math.round(u);
  f.box(a, y + 4, 0, a + 1, y + 5, 3, 'dark_iron').box(a - 1, y, 1, a + 2, y + 1, 4, 'dark_iron').box(a - 1, y + 3, 1, a + 2, y + 4, 4, 'dark_iron').box(a, y + 1, 2, a + 1, y + 3, 3, 'lamp_light');
  f.box(a - 1, y + 1, 1, a + 2, y + 3, 4, 'lamp_light', { mode: 'fill' });
  k.b.anchor(`light-${(k.b.done().anchors ?? []).filter((x) => x.kind === 'light').length + 1}`, 'light', f.point(a, y + 2, 4), SIDE_ROTATION[side]);
}
