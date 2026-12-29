import { rotate2 } from '../core/math.js';
import type { ResolvedModel } from '../scene/index.js';
import { isSoftAsset, SolidShape } from './solid.js';

interface Body { shape: SolidShape; x: number; y: number; z: number; rotation: number; scale: number; path: string }
const BUCKET = 8;
/** Longest radius a query may have. */
const MARGIN = 1.5;

export interface CollisionOptions {
  /** Leaves a model out, for example doors the game opens by itself. */
  ignore?: (model: ResolvedModel) => boolean;
}

/**
 * Everything solid in a world, voxel by voxel, for characters shaped like an upright cylinder. The ground is not included:
 * combine `support` with `terrain.height`. Leaves, crops and flames do not collide.
 *
 *   const solids = createCollisionWorld(resolveScene(doc).models);
 *   [x, z] = solids.pushOut(x, z, 0.3, feet + 0.45, feet + 1.7);          // walls, after moving
 *   floor = Math.max(terrain.height(x, z), solids.support(x, z, 0.2, feet + 0.45));   // floors, stairs, bridges
 */
export class CollisionWorld {
  private readonly buckets = new Map<number, Body[]>();
  private readonly shapes = new Map<string, SolidShape>();
  private readonly bodies = new Map<string, Body>();
  constructor(private readonly options: CollisionOptions = {}) {}

  /** Adds the models one by one: every `yield` (progress from 0 to 1) lets a page breathe. */
  *add(models: readonly ResolvedModel[]): Generator<number> {
    for (const [i, m] of models.entries()) {
      if (isSoftAsset(m.asset) || this.options.ignore?.(m)) continue;
      let shape = this.shapes.get(m.key);
      if (!shape) { this.shapes.set(m.key, shape = new SolidShape(m.blueprint(), { seed: m.seed, edits: m.edits })); yield i / models.length; }
      if (shape.empty) continue;
      const { position: [x, y, z], rotation, scale } = m.transform, body: Body = { shape, x, y, z, rotation, scale, path: m.path }, reach = shape.reach * scale + MARGIN;
      this.remove(m.path);
      this.bodies.set(m.path, body);
      this.visit(x, z, reach, (key) => { const l = this.buckets.get(key); if (l) l.push(body); else this.buckets.set(key, [body]); });
    }
  }
  /** Takes a model out (a door that opens, a felled tree). */
  remove(path: string): boolean {
    const body = this.bodies.get(path);
    if (!body) return false;
    this.bodies.delete(path);
    this.visit(body.x, body.z, body.shape.reach * body.scale + MARGIN, (key) => { const l = this.buckets.get(key)!, i = l.indexOf(body); if (i >= 0) l.splice(i, 1); });
    return true;
  }

  /** Highest surface under a circle that is not above `limit`; -Infinity when there is none. */
  support(x: number, z: number, radius: number, limit: number): number {
    let best = -Infinity;
    this.runs(x, z, radius, (_b, _t, top) => { if (top <= limit + 1e-6 && top > best) best = top; });
    return best;
  }
  /** Lowest underside over a circle, from `from` up; Infinity in the open. For jumps and low doors. */
  ceiling(x: number, z: number, radius: number, from: number): number {
    let best = Infinity;
    this.runs(x, z, radius, (_b, bottom) => { if (bottom >= from - 1e-6 && bottom < best) best = bottom; });
    return best;
  }
  /** Moves a circle out of everything solid between the heights `feet` and `head`. */
  pushOut(x: number, z: number, radius: number, feet: number, head: number): [x: number, z: number] {
    for (let pass = 0; pass < 8; pass++) {
      // the deepest contact first: along a wall that is the voxel straight ahead, so she slides without catching on the seams
      let depth = 1e-4, nx = 0, nz = 0;
      this.runs(x, z, radius, (body, bottom, top, distance, dx, dz) => {
        if (top <= feet + 1e-6 || bottom >= head - 1e-6 || radius - distance <= depth) return;
        depth = radius - distance; [nx, nz] = rotate2(dx, dz, body.rotation);
      });
      if (!nx && !nz) break;
      x += nx * depth; z += nz * depth;
    }
    return [x, z];
  }
  /** True when a circle between two heights touches nothing solid. */
  isFree(x: number, z: number, radius: number, feet: number, head: number): boolean {
    let free = true;
    this.runs(x, z, radius, (_b, bottom, top) => { if (top > feet + 1e-6 && bottom < head - 1e-6) free = false; });
    return free;
  }
  /** True when a point is inside something solid. */
  contains(x: number, y: number, z: number): boolean { return !this.isFree(x, z, 0, y, y + 0.001); }

  /** Calls `fn` with every run of voxels whose column is nearer than `radius`, and the way out in the axes of the body. */
  private runs(x: number, z: number, radius: number, fn: (body: Body, bottom: number, top: number, distance: number, dx: number, dz: number) => void): void {
    for (const body of this.buckets.get(this.key(Math.floor(x / BUCKET), Math.floor(z / BUCKET))) ?? []) {
      const { shape } = body, s = shape.voxelSize * body.scale, [lx, lz] = rotate2(x - body.x, z - body.z, -body.rotation), px = lx / s - shape.x0, pz = lz / s - shape.z0, r = radius / s;
      const i0 = Math.max(0, Math.floor(px - r)), i1 = Math.min(shape.nx - 1, Math.floor(px + r)), j0 = Math.max(0, Math.floor(pz - r)), j1 = Math.min(shape.nz - 1, Math.floor(pz + r));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const c = j * shape.nx + i, a = shape.start[c]!, b = shape.start[c + 1]!;
        if (a === b) continue;
        let dx = px < i ? px - i : px > i + 1 ? px - i - 1 : 0, dz = pz < j ? pz - j : pz > j + 1 ? pz - j - 1 : 0, d = Math.hypot(dx, dz);
        if (d > r) continue;
        if (d > 0) { dx /= d; dz /= d; } else {
          // the centre is inside this voxel: out through its nearest side
          const sides = [px - i, i + 1 - px, pz - j, j + 1 - pz], k = sides.indexOf(Math.min(...sides));
          d = -sides[k]!; dx = k === 0 ? -1 : k === 1 ? 1 : 0; dz = k === 2 ? -1 : k === 3 ? 1 : 0;
        }
        for (let k = a; k < b; k += 2) fn(body, body.y + shape.runs[k]! * s, body.y + shape.runs[k + 1]! * s, d * s, dx, dz);
      }
    }
  }
  private key(i: number, j: number): number { return (i + 50_000) * 100_003 + j + 50_000; }
  private visit(x: number, z: number, reach: number, fn: (key: number) => void): void {
    for (let i = Math.floor((x - reach) / BUCKET); i <= Math.floor((x + reach) / BUCKET); i++) for (let j = Math.floor((z - reach) / BUCKET); j <= Math.floor((z + reach) / BUCKET); j++) fn(this.key(i, j));
  }
}
/** Collision world with all the models at once. For a loading bar, iterate `new CollisionWorld().add(models)` instead. */
export function createCollisionWorld(models: readonly ResolvedModel[], options?: CollisionOptions): CollisionWorld {
  const world = new CollisionWorld(options);
  for (const _ of world.add(models));
  return world;
}
