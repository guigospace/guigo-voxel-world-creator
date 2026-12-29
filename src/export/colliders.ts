import type { Voxels } from 'guigo-voxel-engine';
import type { Blueprint, Vec3 } from '../core/types.js';

/** Axis-aligned box in metres, in the space of the model. */
export interface CollisionBox { min: Vec3; max: Vec3 }
export interface ColliderOptions {
  /** Size in metres of the blocks used to simplify the shape (default 0.25, never below one voxel). */
  resolution?: number;
  /** Blocks double in size until the model fits this many boxes (default 2500). Low limits close the doors of large buildings. */
  maxBoxes?: number;
}
/** Blueprint without the solid voxels of some parts (open doors). What those parts carve stays carved. */
export const withoutParts = (blueprint: Blueprint, names: readonly string[]): Blueprint => ({
  ...blueprint, parts: blueprint.parts.map((p) => (names.includes(p.name) ? { ...p, ops: p.ops.filter((o) => o.mode === 'carve') } : p)),
});

/** Covers the solid voxels with few boxes. Glowing voxels (flames, light) are ignored. */
export function collisionBoxes(voxels: Voxels, voxelSize: number, options: ColliderOptions = {}): CollisionBox[] {
  const limit = options.maxBoxes ?? 2500;
  let f = Math.max(1, Math.round((options.resolution ?? 0.25) / voxelSize)), boxes = merge(voxels, f);
  while (boxes.length > limit && f < 4096) { f *= 2; boxes = merge(voxels, f); }
  return boxes.map((b) => ({ min: b.min.map((v) => round(v * voxelSize)) as Vec3, max: b.max.map((v) => round(v * voxelSize)) as Vec3 }));
}
const round = (v: number): number => Math.round(v * 1000) / 1000;

interface Block { x: number; y: number; z: number; n: number; min: Vec3; max: Vec3 }
function merge(voxels: Voxels, f: number): CollisionBox[] {
  const blocks = new Map<string, Block>(), key = (x: number, y: number, z: number): string => `${x},${y},${z}`;
  for (const v of voxels.cells.values()) {
    if (v.glow) continue;
    const x = Math.floor(v.x / f), y = Math.floor(v.y / f), z = Math.floor(v.z / f), k = key(x, y, z);
    let b = blocks.get(k);
    if (!b) blocks.set(k, b = { x, y, z, n: 0, min: [v.x, v.y, v.z], max: [v.x + 1, v.y + 1, v.z + 1] });
    b.n++;
    b.min = [Math.min(b.min[0], v.x), Math.min(b.min[1], v.y), Math.min(b.min[2], v.z)];
    b.max = [Math.max(b.max[0], v.x + 1), Math.max(b.max[1], v.y + 1), Math.max(b.max[2], v.z + 1)];
  }
  // sparse blocks (leaf tips, crumbs) do not stop anybody, unless there is nothing else
  const min = f * f * f * 0.03;
  let solid = [...blocks.values()].filter((b) => b.n >= min);
  if (!solid.length) solid = [...blocks.values()];
  const free = new Map(solid.map((b) => [key(b.x, b.y, b.z), b]));
  solid.sort((a, b) => a.y - b.y || a.z - b.z || a.x - b.x);
  const out: CollisionBox[] = [];
  for (const s of solid) {
    if (!free.has(key(s.x, s.y, s.z))) continue;
    let nx = 1, ny = 1, nz = 1;
    // blocks only join along `axis` when they touch and are flush (one voxel more or less) on the other two: a floor never rises to the height of a wall
    const level = (b: Block, c: 0 | 1 | 2): boolean => { const i = (c === 0 ? b.x - s.x : c === 1 ? b.y - s.y : b.z - s.z) * f; return Math.abs(b.min[c] - i - s.min[c]) <= 1 && Math.abs(b.max[c] - i - s.max[c]) <= 1; };
    const joins = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, axis: 0 | 1 | 2): boolean => {
      for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) {
        const b = free.get(key(x, y, z)), a = b && free.get(key(x - (axis === 0 ? 1 : 0), y - (axis === 1 ? 1 : 0), z - (axis === 2 ? 1 : 0)));
        if (!b || !a || b.min[axis] - a.max[axis] > 1) return false;
        for (const c of [0, 1, 2] as const) if (c !== axis && !level(b, c)) return false;
      }
      return true;
    };
    while (joins(s.x + nx, s.y, s.z, s.x + nx + 1, s.y + 1, s.z + 1, 0)) nx++;
    while (joins(s.x, s.y, s.z + nz, s.x + nx, s.y + 1, s.z + nz + 1, 2)) nz++;
    while (joins(s.x, s.y + ny, s.z, s.x + nx, s.y + ny + 1, s.z + nz, 1)) ny++;
    const box: CollisionBox = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    for (let x = s.x; x < s.x + nx; x++) for (let y = s.y; y < s.y + ny; y++) for (let z = s.z; z < s.z + nz; z++) {
      const k = key(x, y, z), b = free.get(k)!;
      free.delete(k);
      for (let c = 0; c < 3; c++) { box.min[c] = Math.min(box.min[c]!, b.min[c]!); box.max[c] = Math.max(box.max[c]!, b.max[c]!); }
    }
    out.push(box);
  }
  return out;
}
