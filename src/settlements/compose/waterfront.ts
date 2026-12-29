import type { Rng } from '../../core/rng.js';
import type { TerrainEdit, Vec2 } from '../../core/types.js';
import { round, type LotAllocator, type Obb, type Street, type StreetNetwork } from '../layout/index.js';
import { pieceOf } from './accept.js';
import type { Groups } from './groups.js';
import type { ComposeContext, SettlementSpec, WaterSide } from './spec.js';

export const QUAY_WIDTH = 5;
/** Water strip along one side. `heading` points to the water; `shore` is the distance from the origin to its edge. */
export interface Waterfront { heading: number; shore: number; strip: number; length: number; natural: boolean }
const HEADING: Record<Exclude<WaterSide, 'none'>, number> = { back: 180, right: 90, left: 270 };
const axes = (heading: number): { u: Vec2; t: Vec2 } => { const a = (heading * Math.PI) / 180, s = Math.round(Math.sin(a)), c = Math.round(Math.cos(a)); return { u: [s, c], t: [c, -s] }; };
const at = (w: Waterfront, out: number, along: number): Vec2 => { const { u, t } = axes(w.heading); return [u[0] * out + t[0] * along, u[1] * out + t[1] * along]; };

/** Reserves the strip. When the map already has water there, nothing is dug. */
export function planWaterfront(spec: SettlementSpec, ctx: ComposeContext): Waterfront | null {
  if (spec.waterside === 'none') return null;
  const heading = HEADING[spec.waterside], deep = heading === 180, across = deep ? spec.depth : spec.width, length = deep ? spec.width : spec.depth;
  const strip = spec.waterStrip ?? round(Math.min(26, Math.max(15, across * 0.17)), 0.5), w: Waterfront = { heading, shore: across / 2 - strip, strip, length, natural: false };
  if (ctx.ground) {
    let wet = 0, n = 0;
    for (let o = w.shore + 4; o < across / 2; o += 3) for (let s = -length / 2 + 2; s < length / 2; s += 4) { n++; if (ctx.ground.isWater(...at(w, o, s))) wet++; }
    w.natural = wet > n * 0.4;
  }
  return w;
}
/** Street along the water; block polygons are clipped by the caller through the boundary. */
export function addQuay(net: StreetNetwork, w: Waterfront, reach: number): StreetNetwork {
  const out = w.shore - QUAY_WIDTH / 2, quay: Street = { id: 'quay', kind: 'street', width: QUAY_WIDTH, points: [at(w, out, -reach), at(w, out, reach)] }, streets = [...net.streets, quay];
  // winding villages may not reach the water by themselves
  if (net.layout === 'organic' && w.heading !== 180) {
    const main = net.streets.find((s) => s.kind === 'main'), { u } = axes(w.heading), from = main?.points[Math.floor(main.points.length * 0.3)];
    if (from) streets.push({ id: 'quay-street', kind: 'street', width: 3.5, points: [from, [u[0] * out + (u[0] ? 0 : from[0]), u[1] * out + (u[1] ? 0 : from[1])]] });
  }
  return { ...net, streets };
}
export const quayRoad = (w: Waterfront): Vec2[] => [at(w, w.shore - QUAY_WIDTH / 2, 3 - w.length / 2), at(w, w.shore - QUAY_WIDTH / 2, w.length / 2 - 3)];
/** The whole strip, so nothing is planted in it. */
export function waterBox(w: Waterfront): Obb { const c = at(w, w.shore + w.strip / 2 + 0.2, 0); return { x: c[0], z: c[1], width: w.length, depth: w.strip, rotation: w.heading }; }
export function waterEdits(w: Waterfront): TerrainEdit[] {
  if (w.natural) return [];
  const width = w.strip - 1.5, mid = w.shore + 0.5 + width / 2, half = w.length / 2 - 0.5;
  return [{ type: 'river', points: [at(w, mid, -half), at(w, mid, 0), at(w, mid, half)], width, depth: 3 }];
}
/** Docks, boats and cargo. */
export function furnishWaterfront(spec: SettlementSpec, w: Waterfront, land: LotAllocator, groups: Groups, ctx: ComposeContext, rng: Rng): void {
  const id = 'waterfront', { u } = axes(w.heading), half = w.length / 2 - 4;
  groups.open(id, 'Waterfront', at(w, w.shore, 0), ['district:docks', 'role:harbor']);
  const ground = ctx.ground, shoreLevel = ground ? ground.height(...at(w, w.shore - 2, 0)) : 0, level = shoreLevel - 0.5;
  const dockLength = Math.min(12, w.strip * 0.6), dock = pieceOf(ctx, 'dock', { length: round(dockLength, 0.5), width: 2.4 }, 1), boats = [{ style: 'rowboat' }, { style: 'fishing', length: 5 }, { style: 'sail', length: 6 }].map((o, i) => pieceOf(ctx, 'boat', o, i + 1));
  const count = Math.max(1, Math.floor((half * 2) / 17)), wet = (p: Vec2): boolean => !w.natural || !ground || ground.isWater(p[0], p[1]);
  for (let i = 0; i < count; i++) {
    const along = (i - (count - 1) / 2) * ((half * 2) / count) + rng.range(-1.5, 1.5);
    let edge = w.shore;
    if (w.natural) while (edge < w.shore + w.strip && !wet(at(w, edge, along))) edge += 0.5;
    if (!dock || edge >= w.shore + w.strip - 4) continue;
    const reach = dock.size.depth, wide = dock.size.width;
    const p = at(w, edge - 0.6 + reach / 2, along);
    if (Math.abs(p[0]) + Math.abs(u[0]) * reach / 2 > spec.width / 2 || Math.abs(p[1]) + Math.abs(u[1]) * reach / 2 > spec.depth / 2) continue;
    groups.place(id, groups.nextId('dock'), dock, p[0], p[1], { rotation: w.heading, snap: false, y: level, tags: ['dock'] });
    for (const side of [-1, 1]) {
      const boat = rng.pick(boats);
      if (!boat || !rng.chance(0.65)) continue;
      const bl = Math.max(boat.size.depth, boat.size.width), bw = Math.min(boat.size.depth, boat.size.width), q = at(w, edge + 1 + bl / 2 + rng.range(0, 1.2), along + side * (wide / 2 + bw / 2 + 0.3));
      if (!wet(q) || Math.abs(q[0]) + bl / 2 > spec.width / 2 || Math.abs(q[1]) + bl / 2 > spec.depth / 2) continue;
      groups.place(id, groups.nextId('boat'), boat, q[0], q[1], { rotation: (w.heading + (boat.size.depth >= boat.size.width ? 0 : 90) + (rng.chance(0.5) ? 180 : 0)) % 360, snap: false, y: level - 0.2, tags: ['boat'] });
    }
  }
  // cargo and lamps on the water edge of the quay
  const cargo = ['crate', 'barrel', 'sack', 'crate'].map((a, i) => pieceOf(ctx, a, {}, 1 + (i % 2))), lamp = pieceOf(ctx, 'lamp-post');
  for (let s = -half + 2; s < half; s += rng.range(2.6, 5)) {
    const piece = rng.pick(cargo);
    if (!piece) continue;
    const n = rng.int(1, 3);
    for (let k = 0; k < n; k++) {
      const q = at(w, w.shore - piece.size.depth / 2 - 0.3 - (k === 2 ? piece.size.depth + 0.05 : 0), s + (k === 1 ? piece.size.width + 0.1 : 0)), box: Obb = { x: q[0], z: q[1], width: piece.size.width, depth: piece.size.depth, rotation: w.heading };
      if (!land.occupancy.free(box, 0.03, (t) => t === 'street') || (ground && ground.isWater(q[0], q[1]))) continue;
      land.occupancy.add(box, 'prop'); groups.place(id, groups.nextId(piece.asset), piece, q[0], q[1], { rotation: w.heading });
    }
  }
  if (lamp) for (let s = -half; s <= half; s += 14) {
    const q = at(w, w.shore - 0.6, s), box: Obb = { x: q[0], z: q[1], width: lamp.size.width, depth: lamp.size.depth, rotation: w.heading };
    if (!ground?.isWater(q[0], q[1]) && land.occupancy.free(box, 0.05, (t) => t === 'street')) { land.occupancy.add(box, 'prop'); groups.place(id, groups.nextId('lamp'), lamp, q[0], q[1], { rotation: (w.heading + 180) % 360 }); }
  }
}
