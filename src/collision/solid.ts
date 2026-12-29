/** Which voxels stop a person: everything except foliage, crops, flames and what the blueprint marks with `solid: false`. */
import { compileGrid } from '../core/compile.js';
import type { Blueprint, VoxelOp } from '../core/types.js';

/** Parts people walk through unless they say `solid: true`. */
const SOFT_PARTS = /^(leaves|needles|fronds|curtains|vines|litter|coconuts|snow|blades|stems|blooms|cattails|pads|berries|moss|grass|crop|flowers|ivy|bees|papers|stains|ropes?-loose|flames?|smoke|bones|chips|sawdust|straw)$/;
/** Small plants without any solid part. */
const SOFT_ASSETS = new Set(['grass-tuft', 'grass-field', 'flowers', 'fern', 'reeds', 'lily-pads', 'mushroom']);

/** True when nothing of the model stops a person. */
export const isSoftAsset = (asset: string | undefined): boolean => asset !== undefined && SOFT_ASSETS.has(asset);
/** The blueprint with only its solid parts. What the others carve stays carved. */
export const solidBlueprint = (blueprint: Blueprint): Blueprint => ({
  ...blueprint, parts: blueprint.parts.map((p) => ((p.solid ?? !SOFT_PARTS.test(p.name)) ? p : { ...p, ops: p.ops.filter((o) => o.mode === 'carve') })),
});

/** Solid voxels of a model as vertical runs per column: exact doors, steps and tables, and quick to query. */
export class SolidShape {
  /** First column and columns per side, in voxels. */
  readonly x0: number; readonly z0: number; readonly nx: number; readonly nz: number;
  /** Runs of column `c` are `runs[start[c]] .. runs[start[c + 1]]`, as pairs bottom, top (exclusive). */
  readonly start: Uint32Array; readonly runs: Int16Array;
  constructor(blueprint: Blueprint, options: { seed?: number; edits?: readonly VoxelOp[] } = {}) {
    this.voxelSize = blueprint.voxelSize;
    const grid = compileGrid(solidBlueprint(blueprint), options), columns = new Map<number, number[]>(), { min, max } = grid.bounds(), empty = !Number.isFinite(min[0]);
    this.x0 = empty ? 0 : min[0]; this.z0 = empty ? 0 : min[2]; this.nx = empty ? 0 : max[0] - min[0]; this.nz = empty ? 0 : max[2] - min[2];
    grid.each((x, y, z, _id, glow) => {
      if (glow) return;
      const c = (z - this.z0) * this.nx + x - this.x0, l = columns.get(c);
      if (l) l.push(y); else columns.set(c, [y]);
    });
    const start = new Uint32Array(this.nx * this.nz + 1), runs: number[] = [];
    for (let c = 0; c < this.nx * this.nz; c++) {
      start[c] = runs.length;
      const ys = columns.get(c);
      if (!ys) continue;
      ys.sort((a, b) => a - b);
      let from = ys[0]!, to = from + 1;
      for (let i = 1; i < ys.length; i++) { if (ys[i] === to) { to++; continue; } runs.push(from, to); from = ys[i]!; to = from + 1; }
      runs.push(from, to);
    }
    start[this.nx * this.nz] = runs.length;
    this.start = start; this.runs = Int16Array.from(runs);
  }
  readonly voxelSize: number;
  get empty(): boolean { return !this.runs.length; }
  /** Largest distance from the pivot on the ground plane, in metres. */
  get reach(): number { const s = this.voxelSize, x = Math.max(Math.abs(this.x0), Math.abs(this.x0 + this.nx)), z = Math.max(Math.abs(this.z0), Math.abs(this.z0 + this.nz)); return Math.hypot(x, z) * s; }
}
