import { against } from './groups.js';
import type { Part, Side } from './geometry.js';
import type { RoomLayout } from './layout.js';
import type { Theme } from './theme.js';

/** Finishing touches shared by the recipes. They never fail: what does not fit is skipped. */
const WALLS: Side[] = ['back', 'left', 'right'];

export function wallLights(L: RoomLayout, t: Theme, style: 'torch' | 'sconce', every = 3): void {
  if (L.o.height < 2.2) return;
  for (const side of WALLS) {
    const n = Math.max(1, Math.floor(L.wallLength(side) / every));
    for (let i = 0; i < n; i++) L.wall({ asset: 'wall-torch', params: { style }, y: 1.45, z: 0.2 }, { side, at: ((i + 0.5) / n - 0.5) * L.wallLength(side), within: 0.7 });
  }
  void t;
}
/** Pictures on free walls. */
export function pictures(L: RoomLayout, t: Theme, max: number): void {
  const scenes = L.rng.shuffle(['landscape', 'portrait', 'sea', 'castle', 'still-life'] as const);
  for (let i = 0; i < max; i++) {
    if (!L.rng.chance(t.clutter)) continue;
    const tall = scenes[i % 5] === 'portrait';
    L.wall({ asset: 'painting', params: { scene: scenes[i % 5]!, width: tall ? 0.6 : 0.9, height: tall ? 0.8 : 0.65, frame: t.rich ? 'gold' : t.wood }, y: 1.35, z: 0.05 }, { side: L.rng.shuffle(WALLS) });
  }
}
export function tapestries(L: RoomLayout, t: Theme, emblem: string, every = 3): void {
  const h = Math.min(2.4, L.o.height - 1.3);
  if (h < 0.8) return;
  for (const side of WALLS) {
    const n = Math.max(1, Math.floor(L.wallLength(side) / every));
    for (let i = 0; i < n; i++) L.wall({ asset: 'tapestry', params: { height: h, width: 0.9, cloth: t.cloth, emblem }, y: L.o.height - h - 0.15, z: 0.05 }, { side, at: ((i + 0.5) / n - 0.5) * L.wallLength(side) + (side === 'back' ? 0 : 0.01), within: 0.7 });
  }
}
/** Evenly spaced ceiling lights for rooms at least 2.3 m high. */
export function ceilingLights(L: RoomLayout, t: Theme, style = t.rich ? 'crystal' : 'wheel', every = 4.5): void {
  const room = L.o.height - 2, radius = L.area > 40 ? 0.75 : 0.45, chain = Math.min(2.5, Math.max(0, room - 0.65));
  if (L.o.height < 2.65) return;
  const nx = Math.max(1, Math.round(L.o.width / every)), nz = Math.max(1, Math.round(L.o.depth / every));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++)
    L.tryAt([{ asset: 'chandelier', params: { style, radius, chain }, y: L.o.height - 0.6 - chain }], ((i + 0.5) / nx - 0.5) * L.o.width, ((j + 0.5) / nz - 0.5) * L.o.depth);
}
export function plants(L: RoomLayout, t: Theme, max: number): void {
  for (let i = 0; i < max; i++) if (L.rng.chance(t.clutter)) L.wall({ asset: 'plant-pot', params: { plant: L.rng.pick(['bush', 'flowers', ...(L.o.height > 2.2 ? ['palm'] : [])]), height: L.rng.pick([0.7, 0.9]) }, z: 0.28 }, { at: 'corner' });
}
/** Tiny rooms: small pieces so that even a closet looks used. */
export function fillers(L: RoomLayout, t: Theme, wanted: number): void {
  const small: Part[] = [
    { asset: 'dresser', label: 'nightstand', params: { width: 0.45, height: 0.55, wood: t.wood }, z: 0.25 },
    { asset: 'stool', params: { wood: t.wood }, z: 0.225 }, { asset: 'book-stack', params: { height: 0.3 }, z: 0.2 }, { asset: 'stool', params: { height: 0.35, wood: t.wood }, z: 0.225 },
  ];
  for (const part of small) if (L.floorPieces() < wanted) L.wall(part, { side: ['left', 'right', 'back', 'front'], at: 'corner' });
}
/** Barrels, crates and sacks. Uses the props module when it is loaded. */
export function supplies(L: RoomLayout, t: Theme, max: number, kinds: string[] = ['barrel', 'crate', 'sack']): number {
  const known = kinds.filter((k) => L.has(k));
  let placed = 0;
  for (let i = 0; i < max; i++) {
    const asset = known.length ? L.rng.pick(known) : 'chest';
    const part: Part = against(L, asset, asset === 'chest' ? { wood: t.wood } : {}, asset === 'chest' ? 0.5 : 0);
    if (L.wall(part, { at: 'corner' })) placed++;
  }
  return placed;
}
export function floorCandles(L: RoomLayout, t: Theme, points: [number, number][]): void {
  if (L.o.height >= 1.9) for (const [x, z] of points) L.tryAt([{ asset: 'candle', label: 'candelabrum', params: { style: 'floor-stand', metal: t.metal } }], x, z);
}
