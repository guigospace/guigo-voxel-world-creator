import { rotate2 } from '../../core/math.js';
import { hasGenerator } from '../../core/registry.js';
import type { Rng } from '../../core/rng.js';
import type { ComposeContext, JsonValue, SceneNode } from '../../core/types.js';
import { safeParams } from '../conditions.js';
import { overlaps, rectAt, type Rect } from '../paths.js';
import { Ids } from '../place.js';

export type RoomSide = 'N' | 'S' | 'E' | 'W';
export const ROOM_SIDES: RoomSide[] = ['N', 'W', 'E', 'S'];
const ROTATION: Record<RoomSide, number> = { N: 0, W: 90, S: 180, E: 270 }, CELL = 0.25, BODY = 0.27;
const r2 = (n: number): number => Math.round(n * 100) / 100 + 0;
type Params = Record<string, JsonValue>;
export interface StageDoor { side: RoomSide; /** Distance from the middle of that side, along the wall frame. */ u: number }
interface PutOptions { y?: number; /** Does not block the way (rugs, traps, wall torches). */ flat?: boolean; /** Skips every check: parts of a group already tested. */ raw?: boolean; tags?: string[] }

/** Places things in a room, refusing whatever overlaps, blocks a door or cuts the way between the doors. Origin at the centre. */
export class RoomStage {
  readonly nodes: SceneNode[] = [];
  private readonly ids = new Ids();
  private readonly taken: Rect[] = [];
  private readonly flats: Rect[] = [];
  private readonly doorways: Rect[];
  private readonly targets: [number, number][] = [];
  /** `width`, `depth`: free space between the wall faces, in metres. */
  constructor(readonly width: number, readonly depth: number, readonly doors: StageDoor[], readonly rng: Rng, private readonly ctx: ComposeContext, private readonly floor = 0.1) {
    this.doorways = doors.map((d) => { const [x, z] = this.at(d.side, d.u, 0.6); return rectAt(x, z, 1.5, 1.5); });
    for (const d of doors) this.targets.push(this.at(d.side, d.u, 0.5));
  }
  /** Length of a wall. */
  span(side: RoomSide): number { return side === 'N' || side === 'S' ? this.width : this.depth; }
  /** Point at `u` along a wall and `v` metres away from it. */
  at(side: RoomSide, u: number, v: number): [number, number] { return rotate2(u, v - (side === 'N' || side === 'S' ? this.depth : this.width) / 2, ROTATION[side]); }
  freeSides(): RoomSide[] { return this.rng.shuffle(ROOM_SIDES.filter((s) => !this.doors.some((d) => d.side === s))); }
  size(asset: string, params: Params = {}): { width: number; depth: number } | null { return hasGenerator(asset) ? this.ctx.footprintOf(asset, safeParams(asset, params)) : null; }

  put(asset: string, params: Params, x: number, z: number, rotation = 0, o: PutOptions = {}): boolean {
    const f = this.size(asset, params); if (!f) return false;
    const a = (rotation * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), rect = rectAt(x, z, c * f.width + s * f.depth, s * f.width + c * f.depth);
    if (!o.raw && !this.fits(rect, o.flat ?? false)) return false;
    if (!o.raw) (o.flat ? this.flats : this.taken).push(rect);
    const rot = ((rotation % 360) + 360) % 360;
    this.nodes.push({ id: this.ids.next(asset), asset, params: safeParams(asset, { ...params, seed: this.rng.int(1, 3) }), position: [r2(x), r2(this.floor + (o.y ?? 0)), r2(z)], ...(rot ? { rotation: rot } : {}), ...(o.tags ? { tags: o.tags } : {}) });
    return true;
  }
  /** Reserves a rectangle for a group, when it is free. */
  reserve(rect: Rect): boolean { if (!this.fits(rect, false)) return false; this.taken.push(rect); return true; }
  private fits(r: Rect, flat: boolean): boolean {
    const hw = this.width / 2 + 0.03, hd = this.depth / 2 + 0.03;
    if (r.x0 < -hw || r.x1 > hw || r.z0 < -hd || r.z1 > hd || (flat ? this.flats : this.taken).some((t) => overlaps(t, r, -0.02))) return false;
    if (flat) return !this.taken.some((t) => overlaps(t, r, -0.3));
    return !this.doorways.some((d) => overlaps(d, r)) && this.connected([...this.taken, r]);
  }
  /** All doors stay joined, for a person about 0.5 m wide. */
  connected(solids: Rect[] = this.taken): boolean {
    const nx = Math.round(this.width / CELL), nz = Math.round(this.depth / CELL), seen = new Uint8Array(nx * nz);
    const free = (i: number, k: number): boolean => { const x = (i + 0.5) * CELL - this.width / 2, z = (k + 0.5) * CELL - this.depth / 2; return !solids.some((r) => x > r.x0 - BODY && x < r.x1 + BODY && z > r.z0 - BODY && z < r.z1 + BODY); };
    const cell = ([x, z]: [number, number]): [number, number] => [Math.max(0, Math.min(nx - 1, Math.floor((x + this.width / 2) / CELL))), Math.max(0, Math.min(nz - 1, Math.floor((z + this.depth / 2) / CELL)))];
    if (!this.targets.length) return true;
    const queue = [cell(this.targets[0]!)]; seen[queue[0]![1] * nx + queue[0]![0]] = 1;
    for (const [i, k] of queue) for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const a = i + di, b = k + dk; if (a < 0 || b < 0 || a >= nx || b >= nz || seen[b * nx + a] || !free(a, b)) continue; seen[b * nx + a] = 1; queue.push([a, b]); }
    return this.targets.every((t) => { const [i, k] = cell(t); return seen[k * nx + i] === 1; });
  }
  /** Back against a wall. Tries the given sides, or all of them, at random spots (or at `u`). */
  wall(asset: string, params: Params = {}, o: PutOptions & { sides?: RoomSide[]; u?: number; gap?: number } = {}): RoomSide | null {
    const f = this.size(asset, params); if (!f) return null;
    for (const side of o.sides ?? this.rng.shuffle([...ROOM_SIDES])) {
      const room = (this.span(side) - f.width) / 2; if (room < -0.02) continue;
      for (let t = 0; t < 7; t++) {
        const u = o.u !== undefined ? o.u : this.rng.range(-room, room), [x, z] = this.at(side, u, f.depth / 2 + (o.gap ?? 0.02));
        if (this.put(asset, params, x, z, ROTATION[side], o)) return side;
        if (o.u !== undefined) break;
      }
    }
    return null;
  }
  corner(asset: string, params: Params = {}, o: PutOptions = {}): boolean {
    const f = this.size(asset, params); if (!f) return false;
    const x = (this.width - f.width) / 2 - 0.05, z = (this.depth - f.depth) / 2 - 0.05;
    return this.rng.shuffle([[-1, -1], [1, -1], [-1, 1], [1, 1]]).some(([a, b]) => this.put(asset, params, a! * x, b! * z, b! < 0 ? 0 : 180, o));
  }
  /** Somewhere on the floor, any angle. */
  loose(asset: string, params: Params = {}, o: PutOptions = {}, turn = true): boolean {
    for (let t = 0; t < 10; t++) if (this.put(asset, params, this.rng.range(-0.42, 0.42) * this.width, this.rng.range(-0.42, 0.42) * this.depth, turn ? this.rng.int(0, 7) * 45 : 0, o)) return true;
    return false;
  }
}
