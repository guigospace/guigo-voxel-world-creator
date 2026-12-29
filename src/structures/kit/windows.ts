import type { TextureRef } from '../../core/types.js';
import { SIDES, type Facade, type Side } from './facade.js';
import { bays } from './walls.js';
import type { BuildingKit, Mass } from './building.js';

export const WINDOW_STYLES = ['cross', 'lattice', 'sash', 'arched', 'tall', 'slit', 'stained', 'shopfront'] as const;
/** cross: 2x2 panes; lattice: small panes; sash: brick town house; arched: round top; tall: elegant with pediment; slit: barns and towers; stained: churches; shopfront: wide display. */
export type WindowStyle = (typeof WINDOW_STYLES)[number];

export interface WindowOptions {
  style?: WindowStyle; width?: number; height?: number;
  /** Lit pane; default random with the chance `kit.lit`. */
  lit?: boolean;
  shutters?: TextureRef | null; box?: boolean; trim?: TextureRef;
  /** Crown over `tall` windows, default true. */
  pediment?: boolean;
  /** Wall thickness to pierce, default 2. */
  wall?: number;
}
const LIT = 'window_glass_lit', PANE = 'window_glass', LEAF: TextureRef = 'hedge';

/** One window centred on `u`, sill at `y`. */
export function windowAt(k: BuildingKit, f: Facade, u: number, y: number, o: WindowOptions = {}): void {
  const s = k.style, style = o.style ?? s.window, w = o.width ?? s.windowWidth, h = o.height ?? s.windowHeight, wall = o.wall ?? 2, trim = o.trim ?? s.trim;
  const rng = k.rng.fork(`window/${f.side}/${f.rect.x0}/${f.rect.z0}/${Math.round(u)}/${y}`), broken = k.condition === 'ruined' || (k.condition === 'worn' && rng.chance(0.3));
  const u0 = Math.round(u - w / 2), u1 = u0 + w, y1 = y + h, mid = u0 + Math.floor(w / 2), lit = !broken && (o.lit ?? rng.chance(k.lit));
  const arched = style === 'arched' || style === 'stained', shutters = o.shutters === undefined ? s.shutter : o.shutters;
  k.openings.push({ side: f.side, area: f.area(u0, u1, -wall, 0), y0: y, y1 });
  k.b.part('windows');
  // surround and opening
  f.box(u0 - 1, y - 1, 0, u1 + 1, y1 + 1, 1, trim);
  if (arched) f.box(u0, y1 + 1, 0, u1, y1 + 2, 1, trim);
  if (style === 'tall' && o.pediment === false) f.box(u0 - 2, y1 + 1, 0, u1 + 2, y1 + 2, 2, trim);
  else if (style === 'tall') f.poly([[u0 - 3, y1 + 1], [u0 - 3, y1 + 2], [mid + 0.5, y1 + 5], [u1 + 3, y1 + 2], [u1 + 3, y1 + 1]], 0, 2, trim);
  if (style === 'sash') f.box(u0 - 2, y1 + 1, 0, u1 + 2, y1 + 3, 1, trim).box(mid, y1 + 1, 0, mid + 1, y1 + 3, 2, trim);
  f.carve(u0, y, -wall, u1, y1, 1);
  if (style !== 'slit') f.box(u0 - 2, y - 2, 0, u1 + 2, y - 1, 2, trim);
  // panes
  if (!broken || rng.chance(0.4)) {
    if (style === 'stained') f.box(u0, y, -wall, u1, y1, 1 - wall, 'stained_glass', lit ? { glow: true } : {});
    else {
      f.box(u0, y, -wall, u1, y1, 1 - wall, lit ? LIT : PANE);
    }
  }
  const bar = (a: number, b: number, c: number, d: number): void => { f.box(a, b, -wall, c, d, 1 - wall, trim); };
  if (style === 'cross' || style === 'arched' || style === 'sash') { bar(mid, y, mid + 1, y1); bar(u0, y + Math.round(h * (style === 'sash' ? 0.5 : 0.6)), u1, y + Math.round(h * (style === 'sash' ? 0.5 : 0.6)) + 1); }
  if (style === 'tall') { bar(mid, y, mid + 1, y1); for (const t of [0.3, 0.7]) bar(u0, y + Math.round(h * t), u1, y + Math.round(h * t) + 1); }
  if (style === 'stained') bar(mid, y, mid + 1, y1);
  if (style === 'lattice') { for (let c = u0 + 2; c < u1 - 1; c += 3) bar(c, y, c + 1, y1); for (let r = y + 3; r < y1 - 1; r += 4) bar(u0, r, u1, r + 1); }
  if (style === 'shopfront') { for (let c = u0 + 5; c < u1 - 3; c += 6) bar(c, y, c + 1, y1); bar(u0, y1 - 4, u1, y1 - 3); }
  if (arched) { // rounded corners
    f.box(u0, y1 - 2, -wall, u0 + 1, y1, 1, trim).box(u0 + 1, y1 - 1, -wall, u0 + 2, y1, 1, trim).box(u1 - 1, y1 - 2, -wall, u1, y1, 1, trim).box(u1 - 2, y1 - 1, -wall, u1 - 1, y1, 1, trim);
  }
  if (shutters && style !== 'shopfront' && style !== 'slit' && style !== 'stained') {
    const sw = Math.max(3, Math.floor(w / 2)), slat: TextureRef = typeof shutters === 'string' ? { id: shutters, shade: 0.78 } : shutters;
    for (const [a, b] of [[u0 - 1 - sw, u0 - 1], [u1 + 1, u1 + 1 + sw]] as const) {
      if (k.condition !== 'new' && rng.chance(k.condition === 'ruined' ? 0.6 : 0.25)) continue;
      f.box(a, y - 1, 0, b, y1 + 1, 1, shutters);
      if (sw > 3) f.box(a + 1, y + 1, 0, b - 1, y + Math.floor(h / 2) - 1, 1, slat).box(a + 1, y + Math.floor(h / 2) + 1, 0, b - 1, y1 - 1, 1, slat);
    }
  }
  if ((o.box ?? rng.chance(s.flowerBoxes)) && k.condition === 'new' && style !== 'slit' && style !== 'stained') {
    f.box(u0 - 1, y - 4, 1, u1 + 1, y - 2, 3, 'oak_boards').box(u0 - 1, y - 2, 1, u1 + 1, y - 1, 3, LEAF);
    const colour = rng.pick(['#E2574C', '#F2C14E', '#F4F1E8', '#D472B0', '#8E6FD0']);
    f.box(u0, y - 1, 1, u0 + 1, y, 3, colour, { repeat: { count: Math.floor((w + 1) / 2), step: f.step(2) } });
  }
}

export interface WindowRowOptions extends WindowOptions {
  floors?: readonly number[];
  /** Sill height above the floor, default 9 (0.9 m). */
  sill?: number;
  /** Bays without window, by index. */
  skipBays?: readonly number[];
  /** Chance of a window in each bay, default 1. */
  chance?: number;
  /** Bay width used to spread the windows. */
  bay?: number;
}
/** Windows in the free bays of a side: skips doors, signs and areas covered by other masses. */
export function windowRow(k: BuildingKit, m: Mass, side: Side, o: WindowRowOptions = {}): void {
  const f = k.facade(m, side), list = bays(f.length, o.bay), w = o.width ?? k.style.windowWidth, h = o.height ?? k.style.windowHeight, rng = k.rng.fork(`row/${m.id}/${side}`);
  const floors = o.floors ?? Array.from({ length: m.floors }, (_, i) => i), sill = o.sill ?? Math.max(4, Math.min(9, m.storey - 5 - h));
  for (const floor of floors) list.forEach((bay, i) => {
    const y = m.y + floor * m.storey + sill, half = w / 2 + 1;
    if (o.skipBays?.includes(i) || !rng.chance(o.chance ?? 1) || bay.center - half < 3 || bay.center + half > f.length - 3) return;
    if (!k.isFree(m, side, { u0: bay.center - half, u1: bay.center + half, y0: y - 2, y1: y + h + 2 })) return;
    // shutters need half a window on each side, inside the bay
    const reach = half + Math.max(3, Math.floor(w / 2)), room = reach <= (bay.u1 - bay.u0) / 2 + 1 && bay.center - reach >= 1 && bay.center + reach <= f.length - 1;
    windowAt(k, f, bay.center, y, { pediment: y + h + 8 < m.top, ...o, wall: o.wall ?? m.wall, ...(room ? {} : { shutters: null }) });
  });
}
/** Window rows on several sides. */
export function windowsAround(k: BuildingKit, m: Mass, sides: readonly Side[] = SIDES, o: WindowRowOptions = {}): void { for (const side of sides) windowRow(k, m, side, o); }
