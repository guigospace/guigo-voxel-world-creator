import { noise, type Voxels } from 'guigo-voxel-engine';
import { VoxelGrid, type VoxelTarget } from './grid.js';
import type { BufferGeometry } from 'three';
import { textureSampler } from '../textures/registry.js';
import type { Blueprint, BlueprintPart, Motion, RGB, Vec3, VoxelOp } from './types.js';

type Emit = (x: number, y: number, z: number) => void;
/** Hard limit per operation, so a typo in a hand-written blueprint fails fast instead of freezing. */
export const MAX_CELLS_PER_OP = 6_000_000;

function guard(op: VoxelOp, dx: number, dy: number, dz: number): void {
  const cells = Math.max(0, dx) * Math.max(0, dy) * Math.max(0, dz);
  if (!(cells <= MAX_CELLS_PER_OP)) throw new Error(`Operation "${op.op}" covers ${cells} cells (limit ${MAX_CELLS_PER_OP}). Use a larger voxelSize or split the model.`);
}

/** Distance test shared by lines: tapered capsule. */
function emitLine(op: VoxelOp, a: Vec3, b: Vec3, r0: number, r1: number, emit: Emit): void {
  const R = Math.max(r0, r1, 0.5);
  const lo = [0, 1, 2].map((i) => Math.floor(Math.min(a[i]!, b[i]!) - R)), hi = [0, 1, 2].map((i) => Math.ceil(Math.max(a[i]!, b[i]!) + R));
  guard(op, hi[0]! - lo[0]! + 1, hi[1]! - lo[1]! + 1, hi[2]! - lo[2]! + 1);
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, len = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  for (let x = lo[0]!; x <= hi[0]!; x++) for (let y = lo[1]!; y <= hi[1]!; y++) for (let z = lo[2]!; z <= hi[2]!; z++) {
    const t = len ? Math.min(1, Math.max(0, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / len)) : 0;
    const r = Math.max(0.5, r0 + (r1 - r0) * t);
    if ((x - a[0] - d[0] * t) ** 2 + (y - a[1] - d[1] * t) ** 2 + (z - a[2] - d[2] * t) ** 2 <= r * r) emit(x, y, z);
  }
}

/** Calls `emit` for every cell of the shape; `emitAlt` receives the gable walls of a roof. */
function rasterize(op: VoxelOp, emit: Emit, emitAlt: Emit): void {
  switch (op.op) {
    case 'box': {
      const [x0, y0, z0] = op.from, [x1, y1, z1] = op.to, h = op.hollow ?? 0;
      guard(op, x1 - x0, y1 - y0, z1 - z0);
      for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) {
        if (h && x >= x0 + h && x < x1 - h && y >= y0 + h && y < y1 - h && z >= z0 + h && z < z1 - h) continue;
        emit(x, y, z);
      }
      return;
    }
    case 'ellipsoid': {
      const [cx, cy, cz] = op.center, [rx, ry, rz] = op.radius, n = op.noise ?? 0, m = 1 + n / 2, s = op.noiseScale ?? 3.5;
      guard(op, 2 * rx * m, 2 * ry * m, 2 * rz * m);
      for (let x = Math.floor(cx - rx * m); x <= Math.ceil(cx + rx * m); x++)
        for (let y = Math.floor(cy - ry * m); y <= Math.ceil(cy + ry * m); y++)
          for (let z = Math.floor(cz - rz * m); z <= Math.ceil(cz + rz * m); z++) {
            const d = Math.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2);
            if (d + (n ? (noise(x, y, z, s, op.noiseSeed ?? 0) - 0.5) * n : 0) <= 1) emit(x, y, z);
          }
      return;
    }
    case 'cylinder': {
      const axis = op.axis ?? 'y', r1 = op.radiusTop ?? op.radius, R = Math.ceil(Math.max(op.radius, r1));
      guard(op, 2 * R + 1, op.height, 2 * R + 1);
      const [bx, by, bz] = op.base;
      const [cu, cw] = axis === 'y' ? [bx, bz] : axis === 'x' ? [bz, by] : [bx, by];
      for (let i = 0; i < op.height; i++) {
        const r = op.height > 1 ? op.radius + (r1 - op.radius) * (i / (op.height - 1)) : op.radius;
        const inner = op.hollow ? r - op.hollow : -1;
        for (let u = Math.floor(cu - r); u <= Math.ceil(cu + r); u++) for (let w = Math.floor(cw - r); w <= Math.ceil(cw + r); w++) {
          const d = Math.hypot(u - cu, w - cw);
          if (d > r || (inner > 0 && d <= inner)) continue;
          if (axis === 'y') emit(u, by + i, w); else if (axis === 'x') emit(bx + i, w, u); else emit(u, w, bz + i);
        }
      }
      return;
    }
    case 'line': return emitLine(op, op.from, op.to, op.r0, op.r1 ?? op.r0, emit);
    case 'curve': {
      const n = op.points.length - 1, r1 = op.r1 ?? op.r0;
      if (n === 0) return emitLine(op, op.points[0]!, op.points[0]!, op.r0, r1, emit);
      for (let i = 0; i < n; i++)
        emitLine(op, op.points[i]!, op.points[i + 1]!, op.r0 + ((r1 - op.r0) * i) / n, op.r0 + ((r1 - op.r0) * (i + 1)) / n, emit);
      return;
    }
    case 'extrude': {
      const us = op.points.map((p) => p[0]), ws = op.points.map((p) => p[1]);
      const u0 = Math.floor(Math.min(...us)), u1 = Math.ceil(Math.max(...us)), w0 = Math.floor(Math.min(...ws)), w1 = Math.ceil(Math.max(...ws));
      guard(op, u1 - u0, op.end - op.start, w1 - w0);
      // one look at the edges per row instead of one per cell: the same answer as insidePolygon2
      const wide = u1 - u0, tall = w1 - w0, inside = new Uint8Array(wide * tall);
      for (let j = 0; j < tall; j++) {
        const pw = w0 + j + 0.5;
        op.points.forEach(([ui, wi], i) => {
          const [uj, wj] = op.points[(i || op.points.length) - 1]!;
          if (wi > pw === wj > pw) return;
          const cross = ((uj - ui) * (pw - wi)) / (wj - wi) + ui;
          for (let k = 0; k < wide && u0 + k + 0.5 < cross; k++) inside[k * tall + j]! ^= 1;
        });
      }
      for (let u = u0; u < u1; u++) for (let w = w0; w < w1; w++) {
        if (!inside[(u - u0) * tall + w - w0]) continue;
        for (let i = op.start; i < op.end; i++) {
          if (op.axis === 'y') emit(u, i, w); else if (op.axis === 'z') emit(u, w, i); else emit(i, w, u);
        }
      }
      return;
    }
    case 'roof': {
      const [x0, z0] = op.from, [x1, z1] = op.to, w = x1 - x0, d = z1 - z0, ridge = op.ridge ?? (w >= d ? 'x' : 'z');
      guard(op, w, op.rise, d);
      const th = op.thickness ?? Infinity;
      for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
        // u/v: 0 at the eave, 1 at the ridge
        const ex = Math.min(x - x0 + 1, x1 - x) / (w / 2), ez = Math.min(z - z0 + 1, z1 - z) / (d / 2);
        let t: number;
        if (op.style === 'gable') t = ridge === 'x' ? ez : ex;
        else if (op.style === 'shed') t = ridge === 'x' ? (z1 - z) / d : (x - x0 + 1) / w;
        else if (op.style === 'pyramid') t = Math.min(ex, ez);
        else t = Math.min(Math.min(x - x0 + 1, x1 - x), Math.min(z - z0 + 1, z1 - z)) / (Math.min(w, d) / 2);
        const top = Math.max(1, Math.round(Math.min(1, t) * op.rise));
        const atEnd = ridge === 'x' ? x === x0 || x === x1 - 1 : z === z0 || z === z1 - 1;
        for (let y = 0; y < top; y++) {
          if (y >= top - th) emit(x, op.y + y, z);
          else if (op.gableTex && atEnd && (op.style === 'gable' || op.style === 'shed')) emitAlt(x, op.y + y, z);
        }
      }
      return;
    }
    case 'cells': for (const [x, y, z] of op.cells) emit(x, y, z); return;
    default: throw new Error(`Unknown voxel operation "${(op as { op?: string }).op}"`);
  }
}

/** Applies operations over a voxel grid, in order. */
export function applyOps<T extends VoxelTarget>(voxels: T, ops: readonly VoxelOp[], seed = 1): T {
  for (const op of ops) {
    const mode = op.mode ?? 'add';
    if (mode !== 'carve' && op.tex === undefined) throw new Error(`Operation "${op.op}" needs "tex" (or mode "carve")`);
    const main = mode === 'carve' ? null : textureSampler(op.tex!, seed);
    const alt = op.op === 'roof' && op.gableTex ? textureSampler(op.gableTex, seed) : main;
    const write = (x: number, y: number, z: number, s: typeof main): void => {
      if (!s) { voxels.delete(x, y, z); return; }
      if (mode === 'paint' ? !voxels.has(x, y, z) : mode === 'fill' && voxels.has(x, y, z)) return;
      const color = s.sample(x, y, z) as RGB, glow = op.glow ?? s.glow;
      if (mode === 'paint' && voxels.paint) voxels.paint(x, y, z, color, glow, s.glass); else voxels.set(x, y, z, color, glow, s.glass);
    };
    const mx = op.mirror === 'x' || op.mirror === 'xz', mz = op.mirror === 'z' || op.mirror === 'xz';
    const count = Math.max(1, Math.floor(op.repeat?.count ?? 1)), step = op.repeat?.step ?? [0, 0, 0];
    for (let i = 0; i < count; i++) {
      const place = (s: typeof main): Emit => (x0, y0, z0) => {
        const x = x0 + step[0] * i, y = y0 + step[1] * i, z = z0 + step[2] * i;
        write(x, y, z, s);
        if (mx) write(-1 - x, y, z, s);
        if (mz) write(x, y, -1 - z, s);
        if (mx && mz) write(-1 - x, y, -1 - z, s);
      };
      rasterize(op, place(main), place(alt));
    }
  }
  return voxels;
}

export interface CompileOptions { seed?: number; edits?: readonly VoxelOp[] }
/** Blueprint to a typed voxel grid (the fast path). `edits` are applied last. Coordinates are kept. */
export function compileGrid(blueprint: Blueprint, options: CompileOptions = {}): VoxelGrid {
  const grid = new VoxelGrid();
  for (const part of blueprint.parts) {
    try { applyOps(grid, part.ops, options.seed); }
    catch (e) { throw new Error(`Part "${part.name}": ${(e as Error).message}`); }
  }
  if (options.edits) applyOps(grid, options.edits, options.seed);
  return draped(grid, blueprint);
}
/** How far feet and walls go on under the ground, metres. */
const FOOT = 0.4;
function draped(grid: VoxelGrid, { drape, voxelSize }: Blueprint): VoxelGrid {
  if (!drape?.heights.length) return grid;
  const { step, rows } = drape, heights = drape.heights as number[], last = heights.length - 1;
  if (rows) {
    const nx = heights.length / rows;
    return grid.laid((x, z) => {
      const h = heights[Math.min(rows - 1, Math.max(0, Math.floor(((z + 0.5) * voxelSize) / step + rows / 2))) * nx + Math.min(nx - 1, Math.max(0, Math.floor(((x + 0.5) * voxelSize) / step + nx / 2)))];
      return h === null || h === undefined ? null : Math.round(h / voxelSize);
    }, Math.round(FOOT / 2 / voxelSize));
  }
  return grid.sheared((x) => {
    const u = Math.min(last, Math.max(0, ((x + 0.5) * voxelSize) / step + last / 2)), i = Math.min(last, Math.floor(u)), a = heights[i]!;
    return Math.round((a + ((heights[i + 1] ?? a) - a) * (u - i)) / voxelSize);
  }, Math.round(FOOT / voxelSize));
}
/** Voxels that move together. */
export interface MovingLayer { motion: Motion; grid: VoxelGrid }
export interface ModelLayers { still: VoxelGrid; moving: MovingLayer[] }

const FLAMES = /^(flames?|fire|torch|candles?|burner)$/;
/** Sends each voxel to the still grid or to the layer of its movement; the shape of one never cuts the other. */
class LayerTarget implements VoxelTarget {
  readonly still = new VoxelGrid();
  readonly moving = new Map<string, MovingLayer>();
  motion: Motion | null = null;
  private layer(m: Motion): VoxelGrid {
    const key = JSON.stringify(m);
    let l = this.moving.get(key);
    if (!l) this.moving.set(key, l = { motion: m, grid: new VoxelGrid() });
    return l.grid;
  }
  set(x: number, y: number, z: number, color: RGB, glow = false, glass = false): void {
    // logs and wax of a fire stay still
    (this.motion && (this.motion.kind !== 'flame' || glow) ? this.layer(this.motion) : this.still).set(x, y, z, color, glow, glass);
  }
  has(x: number, y: number, z: number): boolean {
    if (this.motion?.kind === 'spin') return this.moving.get(JSON.stringify(this.motion))?.grid.has(x, y, z) ?? false;
    if (this.still.has(x, y, z)) return true;
    for (const l of this.moving.values()) if (l.motion.kind !== 'spin' && l.grid.has(x, y, z)) return true;
    return false;
  }
  delete(x: number, y: number, z: number): void {
    if (this.motion?.kind !== 'spin') this.still.delete(x, y, z);
    for (const l of this.moving.values()) if (l.motion.kind !== 'spin' || JSON.stringify(l.motion) === JSON.stringify(this.motion)) l.grid.delete(x, y, z);
  }
  paint(x: number, y: number, z: number, color: RGB, glow?: boolean, glass?: boolean): void {
    if (this.still.has(x, y, z)) this.still.set(x, y, z, color, glow, glass);
    for (const l of this.moving.values()) if (l.grid.has(x, y, z)) l.grid.set(x, y, z, color, glow, glass);
  }
}
/** Blueprint split into what stays still and what moves. */
export function compileLayers(blueprint: Blueprint, options: CompileOptions = {}): ModelLayers {
  const target = new LayerTarget();
  const run = (ops: readonly VoxelOp[], part?: BlueprintPart): void => {
    for (const op of ops) {
      target.motion = op.motion !== undefined ? op.motion : part?.motion ?? (part && FLAMES.test(part.name) ? { kind: 'flame' } : null);
      applyOps(target, [op], options.seed);
    }
  };
  for (const part of blueprint.parts) {
    try { run(part.ops, part); } catch (e) { throw new Error(`Part "${part.name}": ${(e as Error).message}`); }
  }
  if (options.edits) run(options.edits);
  return { still: draped(target.still, blueprint), moving: [...target.moving.values()].filter((l) => l.grid.size).map((l) => ({ ...l, grid: draped(l.grid, blueprint) })) };
}
/** Blueprint to engine voxels, to keep drawing with the engine API. Use geometry({ origin: 'none' }) to keep the pivot. */
export const compileBlueprint = (blueprint: Blueprint, options: CompileOptions = {}): Voxels => compileGrid(blueprint, options).toVoxels();
/** Blueprint to geometry with the pivot at the origin. `reduce` (2, 4...) builds a low detail version. */
export function blueprintGeometry(blueprint: Blueprint, options: CompileOptions & { reduce?: number } = {}): BufferGeometry {
  const grid = compileGrid(blueprint, options), f = options.reduce ?? 1;
  return (f > 1 ? grid.reduce(f) : grid).geometry(blueprint.voxelSize * f);
}
/** The blueprint without the parts that only matter from close by. */
export const lightBlueprint = (bp: Blueprint): Blueprint => (bp.parts.some((p) => p.detail === 'near') ? { ...bp, parts: bp.parts.filter((p) => p.detail !== 'near') } : bp);
