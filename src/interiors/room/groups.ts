import type { Part } from './geometry.js';
import type { RoomLayout } from './layout.js';
import type { Theme } from './theme.js';

/** Reusable arrangements. "Wall" groups have the wall at z = 0 and +Z into the room; "open" groups are centred. */
export const TABLE_TOP = 0.75;

/** A piece with its back on the wall of the local frame. */
export function against(L: RoomLayout, asset: string, params: Part['params'] = {}, front = 0.5, extra: Partial<Part> = {}): Part {
  const d = L.footprint({ asset, params })?.depth ?? 0.5;
  return { asset, params, ...(front ? { front } : {}), ...extra, z: d / 2 + (extra.z ?? 0) };
}
/** A light, plant or trinket to stand on furniture. */
export const onTop = (asset: string, params: Part['params'], x: number, y: number, z: number): Part => ({ asset, params, x, y, z, optional: true });

export interface DiningOptions { width: number; depth?: number; round?: boolean; seats?: 'chair' | 'stool' | 'bench'; setting?: string | null; heads?: boolean; style?: string }
/** Open: table with seats around it and something on top. */
export function dining(t: Theme, o: DiningOptions): Part[] {
  const depth = o.round ? o.width : o.depth ?? 0.8, seat = o.seats ?? 'chair', parts: Part[] = [];
  const style = o.style ?? (t.rich ? 'noble' : t.poor ? 'rustic' : 'simple'), runner = t.rich && !o.round;
  parts.push({ asset: 'table', params: { width: o.width, depth, shape: o.round ? 'round' : 'rect', style, wood: t.wood, ...(runner ? { cloth: true, clothTexture: t.cloth } : {}) } });
  const off = (seat === 'chair' ? 0.25 : seat === 'bench' ? 0.2 : 0.225) + 0.03;
  const make = (x: number, z: number, rot: number): Part => seat === 'chair'
    ? { asset: 'chair', params: { style: t.seat, wood: t.wood, ...(t.seat === 'noble' ? { cloth: t.cloth } : {}) }, x, z, rot, optional: true }
    : { asset: 'stool', params: { wood: t.wood }, x, z, rot, optional: true };
  if (o.round) for (const [x, z, rot] of [[0, -1, 0], [0, 1, 180], [-1, 0, 90], [1, 0, 270]] as const) parts.push(make(x * (o.width / 2 + off), z * (o.width / 2 + off), rot));
  else if (seat === 'bench') for (const s of [-1, 1]) parts.push({ asset: 'bench-seat', params: { width: Math.max(0.8, Math.min(4, o.width - 0.2)), wood: t.wood }, z: s * (depth / 2 + off), rot: s < 0 ? 0 : 180, optional: true });
  else {
    const n = Math.max(1, Math.floor(o.width / 0.62));
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) parts.push(make(((i + 0.5) / n - 0.5) * o.width, s * (depth / 2 + off), s < 0 ? 0 : 180));
    if (o.heads) parts.push(make(-o.width / 2 - off, 0, 90), make(o.width / 2 + off, 0, 270));
  }
  if (o.setting !== null) parts.push(onTop('table-setting', { style: o.setting ?? (t.rich ? 'feast' : 'home'), width: o.round ? o.width * 0.6 : o.width - 0.2, depth: Math.min(o.round ? o.width * 0.6 : depth - 0.1, 2) }, 0, TABLE_TOP, 0));
  return parts;
}

/** Wall: bed with its head on the wall, nightstands and a trunk at its foot. */
export function bedside(L: RoomLayout, t: Theme, params: Part['params'], stands: boolean, trunk: boolean): Part[] {
  const bed = { quilt: t.quilt, wood: t.wood, ...params }, f = L.footprint({ asset: 'bed', params: bed });
  if (!f) return [];
  const parts: Part[] = [{ asset: 'bed', params: bed, z: f.depth / 2 }];
  if (stands) for (const s of [-1, 1]) {
    const x = s * (f.width / 2 + 0.28);
    parts.push({ asset: 'dresser', label: 'nightstand', params: { width: 0.45, height: 0.55, wood: t.wood }, x, z: 0.25, optional: true });
    if (s < 0) parts.push(onTop('candle', { style: 'candlestick' }, x, 0.55, 0.25));
  }
  if (trunk) parts.push({ asset: 'chest', params: { wood: t.wood, metal: t.metal }, z: f.depth + 0.35, optional: true });
  return parts;
}
/** Wall: bed lying along the wall, for narrow rooms. */
export function sideBed(L: RoomLayout, t: Theme, params: Part['params']): Part[] {
  const bed = { quilt: t.quilt, wood: t.wood, ...params }, f = L.footprint({ asset: 'bed', params: bed });
  return f ? [{ asset: 'bed', params: bed, z: f.width / 2, rot: 90 }] : [];
}

/** Wall: writing desk with its chair and sometimes a shelf above. */
export function writing(L: RoomLayout, t: Theme, width: number, shelf = true): Part[] {
  const parts: Part[] = [{ asset: 'desk', params: { width, wood: t.wood }, z: 0.35 }, { asset: 'chair', params: { style: t.seat, wood: t.wood, cloth: t.cloth }, x: -width * 0.22, z: 1.0, rot: 180 }];
  if (shelf && L.o.height >= 2.2) parts.push({ asset: 'wall-shelf', params: { width: Math.min(1, width - 0.2), content: 'books', wood: t.wood }, y: 1.4, z: 0.125, optional: true });
  return parts;
}

/** Wall: fireplace with armchairs, coffee table, rug and, when `sofa`, a sofa facing the fire. */
export function hearth(L: RoomLayout, t: Theme, o: { width: number; sofa: boolean; chairs: boolean }): Part[] {
  const h = L.o.height, sofaZ = 3.15, parts: Part[] = [{ asset: 'fireplace', params: { width: o.width, height: h, stone: t.stone, wood: t.wood }, z: 0.4, front: 0.5 }];
  if (o.sofa) {
    parts.push({ asset: 'table', label: 'coffee-table', params: { width: 1, depth: 0.55, height: 0.45, wood: t.wood }, z: 2.05 }, onTop('table-setting', { style: 'tea', width: 0.7, depth: 0.4 }, 0, 0.45, 2.05));
    parts.push({ asset: 'sofa', params: { width: 1.9, cloth: t.cloth, pillow: t.accent, wood: t.wood }, z: sofaZ, rot: 180 });
  }
  if (o.chairs) for (const s of [-1, 1]) parts.push({ asset: 'armchair', params: { cloth: t.cloth, wood: t.wood }, x: s * (o.sofa ? 1.5 : 1.0), z: 2.1, rot: s < 0 ? 90 : 270, optional: true });
  parts.push({ asset: 'rug', params: { ...t.rug, width: 2.4, depth: 1.6 }, z: 2.1, flat: true, optional: true });
  return parts;
}

/** Wall: shelves on the wall, room for the seller and a counter in front. `stools` for a bar. */
export function sales(L: RoomLayout, t: Theme, width: number, o: { goods: 'shop' | 'bar'; back: Part['asset']; backParams: Part['params']; stools: boolean }): Part[] {
  const shelf = L.footprint({ asset: o.back, params: o.backParams })!, parts: Part[] = [], n = Math.max(1, Math.floor((width + 0.05) / shelf.width)), z = shelf.depth + 0.75 + 0.35;
  for (let i = 0; i < n; i++) parts.push({ asset: o.back, params: o.backParams, x: (i - (n - 1) / 2) * shelf.width, z: shelf.depth / 2, ...(i ? { optional: true } : {}) });
  parts.push({ asset: 'counter', params: { width, goods: o.goods, style: t.rich ? 'noble' : 'wood', wood: t.wood }, z });
  if (o.stools) for (let i = 0, k = Math.floor(width / 0.75); i < k; i++) parts.push({ asset: 'stool', label: 'bar-stool', params: { height: 0.7, wood: t.wood }, x: ((i + 0.5) / k - 0.5) * width, z: z + 0.62, rot: 180, optional: true });
  return parts;
}
