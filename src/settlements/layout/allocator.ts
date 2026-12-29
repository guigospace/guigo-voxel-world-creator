import type { Vec2 } from '../../core/types.js';
import { distanceToEdges, headingOf, insidePolygon, lineLength, obbCorners, obbPoint, pointAlong, round, segmentObb } from './geometry.js';
import { Occupancy } from './occupancy.js';
import type { DistrictMap } from './districts.js';
import type { Frontage, Lot, Obb, StreetNetwork } from './types.js';

/** Land that cannot be built (water, cliffs). Local metres. */
export type Blocked = (x: number, z: number) => boolean;

export interface LotRequest {
  /** Size of the building footprint. */
  width: number; depth: number;
  /** Wanted free land behind the building; reduced when there is no room. */
  yard?: number;
  /** Distance between the carriageway and the building. */
  setback?: number;
  /** Free land kept on each side of the building. */
  side?: number;
}
/** Both sides of every street plus the open edges of the squares, most important first. */
export function listFrontages(net: StreetNetwork): Frontage[] {
  const rank = { square: 0, main: 1, street: 2, lane: 3 }, out: Frontage[] = [];
  for (const s of net.streets) for (const side of [1, -1] as const)
    out.push({ id: `${s.id}-${side > 0 ? 'a' : 'b'}`, street: s.id, kind: s.kind, points: s.points, length: lineLength(s.points), side, offset: s.width / 2 });
  for (const q of net.squares) if (!q.ringed) {
    // a round square is one closed line; a square one has four edges
    const p = q.polygon, turn = p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]!; return s + a[0] * b[1] - b[0] * a[1]; }, 0) > 0 ? 1 : -1;
    if (q.shape === 'round') { const pts = [...p, p[0]!]; out.push({ id: `${q.id}-edge`, street: q.id, kind: 'square', points: pts, length: lineLength(pts), side: turn, offset: 0 }); }
    else p.forEach((a, i) => { const pts = [a, p[(i + 1) % p.length]!]; out.push({ id: `${q.id}-edge-${i + 1}`, street: q.id, kind: 'square', points: pts, length: lineLength(pts), side: turn, offset: 0 }); });
  }
  return out.sort((a, b) => rank[a.kind] - rank[b.kind]);
}

/** Hands out lots along the frontages and remembers everything that is occupied. */
export class LotAllocator {
  readonly occupancy = new Occupancy();
  readonly frontages: Frontage[];
  readonly lots: Lot[] = [];
  constructor(readonly net: StreetNetwork, readonly districts: DistrictMap, private readonly blocked: Blocked | null = null) {
    this.frontages = listFrontages(net);
    for (const s of net.streets) for (let i = 1; i < s.points.length; i++) this.occupancy.add(segmentObb(s.points[i - 1]!, s.points[i]!, s.width, i > 1 || i < s.points.length - 1 ? s.width * 0.2 : 0), 'street');
    // squares as strips, exact enough for any convex shape
    for (const q of net.squares) for (const box of stripes(q.polygon)) this.occupancy.add(box, 'square');
  }

  /** Lot whose left end is `along` metres into the frontage, or null when it does not fit. Does not reserve it. */
  fit(f: Frontage, along: number, r: LotRequest): Lot | null {
    const side = r.side ?? 0, width = r.width + side * 2, setback = r.setback ?? 1;
    if (along < 0 || along + width > f.length + 0.01) return null;
    const a = pointAlong(f.points, along).point, b = pointAlong(f.points, along + width).point, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < width * 0.8) return null;
    const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len, n: Vec2 = [dz * f.side, -dx * f.side], mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    // a street that bulges towards the lot pushes it back
    let bulge = 0;
    for (let s = along + 1; s < along + width; s += 1.5) { const p = pointAlong(f.points, s).point; bulge = Math.max(bulge, (p[0] - mid[0]) * n[0] + (p[1] - mid[1]) * n[1]); }
    const front = f.offset + bulge + setback, rotation = round(headingOf(-n[0], -n[1])), at = (d: number): Vec2 => [mid[0] + n[0] * d, mid[1] + n[1] * d];
    const wanted = r.yard ?? 0;
    for (const yard of wanted > 2 ? [wanted, wanted * 0.6, wanted * 0.3, 0] : [wanted, 0]) {
      const depth = r.depth + yard, c = at(front + depth / 2), box: Obb = { x: c[0], z: c[1], width, depth, rotation };
      if (!this.buildable(box)) continue;
      const k = at(front + r.depth / 2), building: Obb = { x: round(k[0]), z: round(k[1]), width: r.width, depth: r.depth, rotation };
      return {
        ...box, id: '', street: f.street, frontage: f.id, kind: f.kind, along, building, district: this.districts.at(k[0], k[1]), block: this.blockAt(k),
        door: at(front), access: at(Math.max(0, f.offset + bulge - 0.5)), yard, area: width * depth,
      };
    }
    return null;
  }
  /** Inside the border, on dry land and not overlapping anything. */
  buildable(box: Obb, gap = 0): boolean {
    const corners = obbCorners(box);
    if (!corners.every((p) => insidePolygon(this.net.boundary, p) || distanceToEdges(this.net.boundary, p) < 0.05)) return false;
    if (!this.occupancy.free(box, gap)) return false;
    return !this.blocked || !samplePoints(box).some((p) => this.blocked!(p[0], p[1]));
  }
  reserve(lot: Lot): Lot {
    const done = { ...lot, id: `lot-${this.lots.length + 1}` };
    this.occupancy.add(done, 'lot'); this.lots.push(done);
    return done;
  }
  blockAt(p: Vec2): string | null { return this.net.blocks.find((b) => insidePolygon(b.polygon, p))?.id ?? null; }

  /**
   * Fills a frontage from end to end. `choose` returns the wanted buildings for a position, best first;
   * the first that fits is reserved and `placed` is called with its index. `gap` is the space to the next lot.
   */
  walk<T extends LotRequest>(f: Frontage, choose: (at: Vec2, along: number) => readonly T[], placed: (lot: Lot, request: T) => number, step = 1.5): void {
    for (let s = 0; s < f.length;) {
      const at = pointAlong(f.points, s).point; let next = s + step;
      for (const r of choose(at, s)) {
        const lot = this.fit(f, s, r);
        if (!lot) continue;
        next = s + lot.width + placed(this.reserve(lot), r);
        break;
      }
      s = next;
    }
  }
}
/** Corners, edges and inside of a rectangle, at most 4 m apart. */
export function samplePoints(o: Obb, step = 4): Vec2[] {
  const nx = Math.max(1, Math.ceil(o.width / step)), nz = Math.max(1, Math.ceil(o.depth / step)), out: Vec2[] = [];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) out.push(obbPoint(o, (i / nx - 0.5) * o.width, (j / nz - 0.5) * o.depth));
  return out;
}
/** Covers a convex polygon with rectangles along Z, one metre wide at most. */
function stripes(poly: readonly Vec2[]): Obb[] {
  const xs = poly.map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), n = Math.max(1, Math.ceil(x1 - x0)), w = (x1 - x0) / n, out: Obb[] = [];
  for (let i = 0; i < n; i++) {
    const zs: number[] = [];
    for (const x of [x0 + i * w + 1e-4, x0 + (i + 1) * w - 1e-4]) for (let k = 0; k < poly.length; k++) {
      const a = poly[k]!, b = poly[(k + 1) % poly.length]!;
      if (a[0] > x !== b[0] > x) zs.push(a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]));
    }
    for (const p of poly) if (p[0] > x0 + i * w && p[0] < x0 + (i + 1) * w) zs.push(p[1]);
    if (zs.length > 1) { const z0 = Math.min(...zs), z1 = Math.max(...zs); out.push({ x: x0 + (i + 0.5) * w, z: (z0 + z1) / 2, width: w, depth: z1 - z0, rotation: 0 }); }
  }
  return out;
}
