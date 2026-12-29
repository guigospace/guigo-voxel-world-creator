import { rotate2 } from '../../core/math.js';
import type { Rng } from '../../core/rng.js';
import type { ComposeContext, Footprint, JsonValue, SceneNode } from '../../core/types.js';
import { intersects, mod360, SIDE_ROTATION, tidy, type Box, type Part, type Rect, type Side, type WindowSpec } from './geometry.js';
import { WalkGrid } from './walkable.js';

export interface LayoutOptions {
  width: number; depth: number; height: number; doorX: number; blocked: Rect[]; windows: WindowSpec[];
  rng: Rng; footprintOf: ComposeContext['footprintOf'];
}
/** Where along a wall: a distance from its middle in metres, or a preference. */
export type Along = 'center' | 'corner' | 'any' | number;
export interface WallOptions { side?: Side | Side[]; at?: Along; /** Largest shift from a numeric `at`. */ within?: number }
export interface CenterOptions { x?: number; z?: number; /** Allowed rotations, in order of preference. */ rotations?: number[]; /** Largest distance from the target. */ within?: number }
interface Placed { part: Part; footprint: Footprint; x: number; z: number; rot: number; box: Box }
interface Target { box: Box; margin: number }

const STEP = 0.1;
/** Positions that would block the way before a group is given up; keeps large halls quick. */
const MAX_FAILURES = 80;
/** Pieces starting above this height do not disturb who walks below. */
const OVERHEAD = 1.05;

/** Rule-based placement: every group is added whole, only if it collides with nothing and everything stays reachable. */
export class RoomLayout {
  readonly rng: Rng;
  readonly hw: number;
  readonly hd: number;
  readonly area: number;
  private readonly solids: Box[] = [];
  private readonly rugs: Box[] = [];
  private readonly clear: Box[] = [];
  private readonly targets: Target[] = [];
  private readonly grid: WalkGrid;
  private readonly door: Box;
  /** Resolving params is slow and each part is tried in many positions. */
  private readonly sizes = new WeakMap<Part, Footprint | null>();
  private failures = 0;
  private readonly placed: { label: string; node: SceneNode }[] = [];

  constructor(readonly o: LayoutOptions) {
    this.rng = o.rng; this.hw = o.width / 2; this.hd = o.depth / 2; this.area = o.width * o.depth;
    this.grid = new WalkGrid(o.width, o.depth);
    // clear lane of 1 m in from the door
    const lane = Math.min(2, Math.max(1, o.depth * 0.3)), x = Math.max(-this.hw + 0.5, Math.min(this.hw - 0.5, o.doorX));
    this.door = { x0: x - 0.5, x1: x + 0.5, y0: 0, y1: 2.2, z0: this.hd - lane, z1: this.hd };
    this.clear.push(this.door);
    for (const r of o.blocked) {
      const box: Box = { x0: r.x - r.width / 2, x1: r.x + r.width / 2, y0: 0, y1: 99, z0: r.z - r.depth / 2, z1: r.z + r.depth / 2 };
      this.solids.push(box); this.rugs.push(box); this.grid.mark(box, 1);
      this.grid.flood(this.door);
      if (this.grid.reached(box, 0.45)) this.targets.push({ box, margin: 0.45 });
    }
    // openings are thin obstacles on the wall, so only low furniture fits in front of a window
    for (const w of [...o.windows, { side: 'front' as Side, at: x, width: 1, sill: 0, top: 2.2 }]) this.solids.push({ ...this.wallStrip(w.side, w.at, w.width + 0.2), y0: w.sill, y1: w.top });
  }
  private wallStrip(side: Side, at: number, width: number): Box {
    const a = at - width / 2, b = at + width / 2, t = 0.12, y = { y0: 0, y1: 0 };
    if (side === 'back') return { ...y, x0: a, x1: b, z0: -this.hd, z1: -this.hd + t };
    if (side === 'front') return { ...y, x0: a, x1: b, z0: this.hd - t, z1: this.hd };
    return side === 'left' ? { ...y, x0: -this.hw, x1: -this.hw + t, z0: a, z1: b } : { ...y, x0: this.hw - t, x1: this.hw, z0: a, z1: b };
  }
  footprint(part: Part): Footprint | null {
    let f = this.sizes.get(part);
    if (f === undefined) { f = this.o.footprintOf(part.asset, part.params as Record<string, JsonValue> | undefined); this.sizes.set(part, f); }
    return f;
  }
  has(asset: string): boolean { return this.o.footprintOf(asset) !== null; }
  /** Length of a wall. */
  wallLength(side: Side): number { return side === 'back' || side === 'front' ? this.o.width : this.o.depth; }

  private locate(part: Part, ox: number, oz: number, rotation: number): Placed | null {
    const f = this.footprint(part);
    if (!f) return null;
    const [dx, dz] = rotate2(part.x ?? 0, part.z ?? 0, rotation), rot = mod360(rotation + (part.rot ?? 0)), turned = rot % 180 !== 0;
    const x = ox + dx, z = oz + dz, w = (turned ? f.depth : f.width) / 2, d = (turned ? f.width : f.depth) / 2, y = part.y ?? 0;
    return { part, footprint: f, x, z, rot, box: { x0: x - w, x1: x + w, z0: z - d, z1: z + d, y0: y, y1: y + (f.height ?? 1) } };
  }
  /** Free space in front of a piece. */
  private frontOf(p: Placed): Box {
    const depth = p.part.front ?? 0, half = p.footprint.width / 2, near = p.footprint.depth / 2;
    const [ax, az] = rotate2(-half, near, p.rot), [bx, bz] = rotate2(half, near + depth, p.rot);
    return { x0: p.x + Math.min(ax, bx), x1: p.x + Math.max(ax, bx), z0: p.z + Math.min(az, bz), z1: p.z + Math.max(az, bz), y0: 0.06, y1: 1.9 };
  }
  private inside(b: Box): boolean {
    return b.x0 >= -this.hw - 0.002 && b.x1 <= this.hw + 0.002 && b.z0 >= -this.hd - 0.002 && b.z1 <= this.hd + 0.002 && b.y1 <= this.o.height + 0.002;
  }
  private fits(p: Placed, others: Placed[], fronts: Box[]): boolean {
    if (!this.inside(p.box)) return false;
    if (p.part.flat) return !this.rugs.some((r) => intersects(p.box, r));
    if (this.solids.some((s) => intersects(p.box, s)) || others.some((q) => !q.part.flat && intersects(p.box, q.box))) return false;
    if (p.box.y0 < OVERHEAD && ([...this.clear, ...fronts].some((c) => intersects({ ...p.box, y0: 0, y1: 1 }, { ...c, y0: 0, y1: 1 })))) return false;
    if (!p.part.front) return true;
    const front = this.frontOf(p);
    return this.inside({ ...front, y1: 1 }) && !this.solids.some((s) => s.y0 < OVERHEAD && s.y1 - s.y0 > 0.06 && intersects(front, s)) && !others.some((q) => !q.part.flat && q.box.y0 < OVERHEAD && intersects(front, q.box));
  }
  /** Boxes that stop a person: the whole piece, or both sides of its door. */
  private obstacles(p: Placed): Box[] {
    if (p.part.flat || p.box.y0 >= 1.9) return [];
    if (!p.part.gap) return p.box.y0 >= OVERHEAD ? [] : [p.box];
    const g = p.part.gap / 2, alongX = p.rot % 180 === 0;
    return alongX ? [{ ...p.box, x1: p.x - g }, { ...p.box, x0: p.x + g }] : [{ ...p.box, z1: p.z - g }, { ...p.box, z0: p.z + g }];
  }

  /** Adds a group with its origin at (x, z). Nothing is added when a required piece does not fit. */
  tryAt(parts: Part[], x: number, z: number, rotation = 0): boolean {
    const accepted: Placed[] = [], fronts: Box[] = [];
    for (const part of parts) {
      const p = this.locate(part, x, z, rotation);
      if (!p || !this.fits(p, accepted, fronts)) { if (part.optional) continue; return false; }
      accepted.push(p);
      if (part.front) fronts.push(this.frontOf(p));
    }
    if (!accepted.length) return false;
    const walls = accepted.flatMap((p) => this.obstacles(p));
    const targets = accepted.filter((p) => p.box.y0 < 0.1 && !p.part.flat && !p.part.gap).map((p): Target => (p.part.front ? { box: this.frontOf(p), margin: Math.max(0.02, 0.45 - p.part.front) } : { box: p.box, margin: 0.45 }));
    if (walls.length) {
      for (const w of walls) this.grid.mark(w, 1);
      if (!this.grid.flood(this.door) || ![...this.targets, ...targets].every((t) => this.grid.reached(t.box, t.margin))) { for (const w of walls) this.grid.mark(w, -1); this.failures++; return false; }
    }
    this.targets.push(...targets); this.clear.push(...fronts);
    for (const p of accepted) this.commit(p);
    return true;
  }
  private commit(p: Placed): void {
    (p.part.flat ? this.rugs : this.solids).push(p.box);
    const params = { ...(p.part.params as Record<string, JsonValue> | undefined), seed: this.rng.int(1, 3) };
    this.placed.push({ label: p.part.label ?? p.part.asset, node: { id: '', asset: p.part.asset, params, position: [tidy(p.x), tidy(p.part.y ?? 0), tidy(p.z)], ...(p.rot ? { rotation: p.rot } : {}) } });
  }

  /** Puts a group against a wall. Local frame: the wall is z = 0 and +Z points into the room. */
  wall(parts: Part | Part[], options: WallOptions = {}): boolean {
    const list = Array.isArray(parts) ? parts : [parts], required = list.filter((p) => !p.optional).map((p) => this.locate(p, 0, 0, 0));
    if (required.some((p) => !p)) return false;
    const lo = Math.min(...required.map((p) => p!.box.x0)), hi = Math.max(...required.map((p) => p!.box.x1)), at = options.at ?? 'any';
    const sides = options.side === undefined ? this.rng.shuffle(['back', 'left', 'right'] as const) : Array.isArray(options.side) ? options.side : [options.side];
    this.failures = 0;
    for (const side of sides) {
      const length = this.wallLength(side), span = length - (hi - lo);
      if (span < -0.002) continue;
      // `flip` keeps "along" pointing to +x / +z on every wall
      const flip = side === 'left' || side === 'front', start = -length / 2 - (flip ? -hi : lo), n = Math.ceil(Math.max(0, span) / STEP);
      const slots = Array.from({ length: n + 1 }, (_, i) => start + Math.min(Math.max(0, span), i * STEP)), mid = start + Math.max(0, span) / 2;
      if (typeof at === 'number') slots.push(at); else slots.push(mid);
      const end = start + Math.max(0, span);
      const order = at === 'any' ? this.rng.shuffle(slots)
        : at === 'corner' ? this.cornerOrder(slots, start, end)
          : slots.sort((a, b) => Math.abs(a - (at === 'center' ? 0 : at)) - Math.abs(b - (at === 'center' ? 0 : at)));
      for (const a of order) {
        if (typeof at === 'number' && Math.abs(a - at) > (options.within ?? Infinity)) break;
        const [x, z] = side === 'back' ? [a, -this.hd] : side === 'front' ? [a, this.hd] : side === 'left' ? [-this.hw, a] : [this.hw, a];
        if (this.tryAt(list, x, z, SIDE_ROTATION[side])) return true;
        if (this.failures > MAX_FAILURES) return false;
      }
    }
    return false;
  }
  private cornerOrder(slots: number[], start: number, end: number): number[] {
    const first = this.rng.chance(0.5) ? start : end, bias = (s: number): number => (Math.abs(s - first) <= Math.abs(s - (start + end - first)) ? 0 : 0.05);
    return slots.sort((a, b) => Math.min(a - start, end - a) + bias(a) - Math.min(b - start, end - b) - bias(b));
  }
  /** Repeats a wall piece until it no longer fits; returns how many were placed. */
  fillWall(make: (i: number) => Part | Part[], max: number, options: WallOptions = {}): number {
    let i = 0;
    while (i < max && this.wall(make(i), options)) i++;
    return i;
  }
  /** Puts a group in the open, as close as possible to a point (default: the middle). */
  center(parts: Part[], options: CenterOptions = {}): boolean {
    const tx = options.x ?? 0, tz = options.z ?? 0, within = options.within ?? Infinity, points: [number, number, number][] = [];
    for (let x = -this.hw + 0.2; x <= this.hw - 0.2 + 1e-6; x += 0.2) for (let z = -this.hd + 0.2; z <= this.hd - 0.2 + 1e-6; z += 0.2) points.push([x, z, Math.hypot(x - tx, z - tz)]);
    points.push([tx, tz, 0]);
    points.sort((a, b) => a[2] - b[2]);
    this.failures = 0;
    for (const rotation of options.rotations ?? [0]) for (const [x, z, d] of points) {
      if (d > within || this.failures > MAX_FAILURES) break;
      if (this.tryAt(parts, x, z, rotation)) return true;
    }
    return false;
  }
  /** Regular rows of one group inside a centred area. Returns how many were placed. */
  rows(make: (column: number, row: number) => Part[], area: Rect, cellWidth: number, cellDepth: number, rotation = 0): number {
    const nx = Math.max(1, Math.floor(area.width / cellWidth + 0.001)), nz = Math.max(1, Math.floor(area.depth / cellDepth + 0.001));
    const sx = area.width / nx, sz = area.depth / nz;
    let count = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++)
      if (this.tryAt(make(i, j), area.x + (i + 0.5) * sx - area.width / 2, area.z + (j + 0.5) * sz - area.depth / 2, rotation)) count++;
    return count;
  }
  /** First alternative that can be placed; list them from the best to the most modest. */
  first(...options: (() => boolean)[]): boolean { return options.some((o) => o()); }
  /** Rug under or between furniture, shrunk to the room. */
  rug(width: number, depth: number, params: Part['params'], x = 0, z = 0): boolean {
    for (const k of [1, 0.8, 0.6]) {
      const w = tidy(Math.min(this.o.width - 0.3, width * k)), d = tidy(Math.min(this.o.depth - 0.3, depth * k));
      if (w < 0.5 || d < 0.5) return false;
      const cx = Math.max(-this.hw + w / 2, Math.min(this.hw - w / 2, x)), cz = Math.max(-this.hd + d / 2, Math.min(this.hd - d / 2, z));
      if (this.tryAt([{ asset: 'rug', params: { ...params, width: w, depth: d }, flat: true }], cx, cz)) return true;
    }
    return false;
  }
  /** Pieces standing on the floor, rugs excluded. */
  floorPieces(): number { return this.placed.filter((p) => p.node.position[1] === 0 && p.node.asset !== 'rug').length; }
  count(asset: string): number { return this.placed.filter((p) => p.node.asset === asset).length; }
  /** Nodes with readable ids: "bed" when unique, "chair-1", "chair-2" otherwise. */
  nodes(): SceneNode[] {
    const total = new Map<string, number>(), used = new Map<string, number>();
    for (const p of this.placed) total.set(p.label, (total.get(p.label) ?? 0) + 1);
    return this.placed.map(({ label, node }) => {
      const i = (used.get(label) ?? 0) + 1; used.set(label, i);
      return { ...node, id: total.get(label) === 1 ? label : `${label}-${i}` };
    });
  }
}
