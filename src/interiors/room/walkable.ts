import type { Box } from './geometry.js';

const CELL = 0.1;
/** Half of the narrowest accepted passage (0.6 m). */
export const BODY = 0.3;

/** Occupancy grid used to keep every piece of furniture reachable from the door. */
export class WalkGrid {
  private readonly nx: number;
  private readonly nz: number;
  private readonly blocked: Uint8Array;
  private readonly seen: Uint8Array;
  private readonly queue: Int32Array;
  constructor(private readonly width: number, private readonly depth: number) {
    this.nx = Math.max(1, Math.round(width / CELL)); this.nz = Math.max(1, Math.round(depth / CELL));
    this.blocked = new Uint8Array(this.nx * this.nz); this.seen = new Uint8Array(this.nx * this.nz); this.queue = new Int32Array(this.nx * this.nz);
    for (let i = 0; i < this.nx; i++) for (let j = 0; j < this.nz; j++) {
      const x = this.cx(i), z = this.cz(j);
      if (Math.abs(x) > width / 2 - BODY + 0.02 || Math.abs(z) > depth / 2 - BODY + 0.02) this.blocked[j * this.nx + i] = 1;
    }
  }
  private cx(i: number): number { return (i + 0.5) * (this.width / this.nx) - this.width / 2; }
  private cz(j: number): number { return (j + 0.5) * (this.depth / this.nz) - this.depth / 2; }
  private cells(b: Box, margin: number, visit: (k: number) => boolean | void): boolean {
    const sx = this.width / this.nx, sz = this.depth / this.nz;
    const i0 = Math.max(0, Math.ceil((b.x0 - margin + this.width / 2) / sx - 0.5)), i1 = Math.min(this.nx - 1, Math.floor((b.x1 + margin + this.width / 2) / sx - 0.5));
    const j0 = Math.max(0, Math.ceil((b.z0 - margin + this.depth / 2) / sz - 0.5)), j1 = Math.min(this.nz - 1, Math.floor((b.z1 + margin + this.depth / 2) / sz - 0.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (visit(j * this.nx + i)) return true;
    return false;
  }
  /** Marks (+1) or unmarks (-1) an obstacle. */
  mark(b: Box, delta: 1 | -1): void { this.cells(b, BODY - 0.02, (k) => { this.blocked[k]! += delta; }); }
  /** Walks from the first free cell of `start`. False when it is completely blocked. */
  flood(start: Box): boolean {
    const { nx, blocked } = this, seen = this.seen.fill(0), queue = this.queue;
    let end = 0;
    this.cells(start, 0, (k) => { if (!blocked[k]) { seen[k] = 1; queue[end++] = k; return true; } });
    const visit = (m: number): void => { if (!seen[m] && !blocked[m]) { seen[m] = 1; queue[end++] = m; } };
    for (let q = 0; q < end; q++) {
      const k = queue[q]!, i = k % nx;
      if (i > 0) visit(k - 1);
      if (i < nx - 1) visit(k + 1);
      if (k >= nx) visit(k - nx);
      if (k + nx < seen.length) visit(k + nx);
    }
    return end > 0;
  }
  /** After `flood`: can a person stand within `margin` of the box? */
  reached(b: Box, margin: number): boolean { return this.cells(b, margin, (k) => this.seen[k] === 1); }
}
