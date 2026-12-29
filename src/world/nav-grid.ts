import type { Terrain } from '../terrain/index.js';

/** Coarse copy of the terrain for planning: heights and water every few metres, without building the full columns. */
export class NavGrid {
  readonly cell: number; readonly nx: number; readonly nz: number;
  readonly height: Float32Array;
  /** Share of the cell under water, 0..1. */
  readonly wet: Float32Array;
  constructor(readonly terrain: Terrain, readonly width: number, readonly depth: number) {
    this.cell = Math.max(3, Math.max(width, depth) / 260);
    this.nx = Math.max(4, Math.floor(width / this.cell)); this.nz = Math.max(4, Math.floor(depth / this.cell));
    this.height = new Float32Array(this.nx * this.nz); this.wet = new Float32Array(this.nx * this.nz);
    for (let i = 0; i < this.height.length; i++) this.sample(i);
  }
  private sample(i: number): void {
    const sea = this.terrain.columns.field.waterLevel, q = this.cell / 4;
    let h = 0, wet = 0;
    for (const [dx, dz] of [[-q, -q], [q, -q], [-q, q], [q, q]] as const) {
      const c = this.terrain.columns.probe(this.x(i) + dx, this.z(i) + dz), level = Math.max(sea ?? -Infinity, Number.isNaN(c.water) ? -Infinity : c.water);
      h += Math.max(c.h, level); if (level > c.h) wet++;
    }
    this.height[i] = h / 4; this.wet[i] = wet / 4;
  }
  x(i: number): number { return ((i % this.nx) + 0.5) * this.cell - (this.nx * this.cell) / 2; }
  z(i: number): number { return (Math.floor(i / this.nx) + 0.5) * this.cell - (this.nz * this.cell) / 2; }
  /** Cell that contains the point, clamped to the map. */
  at(x: number, z: number): number {
    const i = Math.min(this.nx - 1, Math.max(0, Math.floor((x + (this.nx * this.cell) / 2) / this.cell))), j = Math.min(this.nz - 1, Math.max(0, Math.floor((z + (this.nz * this.cell) / 2) / this.cell)));
    return j * this.nx + i;
  }
}
