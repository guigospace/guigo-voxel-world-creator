import type {
  Anchor, Blueprint, BoxOp, CylinderOp, EllipsoidOp, ExtrudeOp, Motion, OpCommon, RoofOp, TextureRef, Vec2, Vec3, VoxelOp,
} from './types.js';

type Extra<T extends VoxelOp> = Omit<Partial<T>, 'op' | 'tex'>;

/**
 * Fluent helper that records editable operations into named parts.
 *
 *   const b = new BlueprintBuilder(0.1, 'Well');
 *   b.part('ring').cylinder([0, 0, 0], 8, 10, 'stone_bricks', { hollow: 2 });
 *   return b.done();
 */
export class BlueprintBuilder {
  private readonly blueprint: Blueprint;
  private current: VoxelOp[] = [];
  constructor(readonly voxelSize: number, name?: string) { this.blueprint = { ...(name ? { name } : {}), voxelSize, parts: [] }; }

  /** Metres to whole voxels. */
  v(metres: number): number { return Math.round(metres / this.voxelSize); }
  /** Starts (or resumes) a named part; following operations go into it. */
  part(name: string): this {
    let part = this.blueprint.parts.find((p) => p.name === name);
    if (!part) { part = { name, ops: [] }; this.blueprint.parts.push(part); }
    this.current = part.ops;
    return this;
  }
  /** Movement of the current part in a WorldView. */
  motion(motion: Motion): this { const p = this.blueprint.parts.find((q) => q.ops === this.current); if (p) p.motion = motion; return this; }
  /** Whether people collide with the current part. */
  solid(solid: boolean): this { const p = this.blueprint.parts.find((q) => q.ops === this.current); if (p) p.solid = solid; return this; }
  op(op: VoxelOp): this {
    if (!this.blueprint.parts.length) this.part('main');
    this.current.push(op);
    return this;
  }
  /** `from` inclusive, `to` exclusive. */
  box(from: Vec3, to: Vec3, tex: TextureRef, extra: Extra<BoxOp> = {}): this { return this.op({ op: 'box', from, to, tex, ...extra }); }
  ellipsoid(center: Vec3, radius: Vec3, tex: TextureRef, extra: Extra<EllipsoidOp> = {}): this { return this.op({ op: 'ellipsoid', center, radius, tex, ...extra }); }
  cylinder(base: Vec3, height: number, radius: number, tex: TextureRef, extra: Extra<CylinderOp> = {}): this { return this.op({ op: 'cylinder', base, height, radius, tex, ...extra }); }
  line(from: Vec3, to: Vec3, r0: number, r1: number, tex: TextureRef, extra: OpCommon = {}): this { return this.op({ op: 'line', from, to, r0, r1, tex, ...extra }); }
  curve(points: Vec3[], r0: number, r1: number, tex: TextureRef, extra: OpCommon = {}): this { return this.op({ op: 'curve', points, r0, r1, tex, ...extra }); }
  extrude(axis: ExtrudeOp['axis'], points: Vec2[], start: number, end: number, tex: TextureRef, extra: OpCommon = {}): this { return this.op({ op: 'extrude', axis, points, start, end, tex, ...extra }); }
  roof(style: RoofOp['style'], from: Vec2, to: Vec2, y: number, rise: number, tex: TextureRef, extra: Extra<RoofOp> = {}): this { return this.op({ op: 'roof', style, from, to, y, rise, tex, ...extra }); }
  cells(cells: Vec3[], tex: TextureRef, extra: OpCommon = {}): this { return this.op({ op: 'cells', cells, tex, ...extra }); }
  /** Erases a box. */
  carve(from: Vec3, to: Vec3, extra: Extra<BoxOp> = {}): this { return this.op({ op: 'box', from, to, mode: 'carve', ...extra }); }
  /** Position in voxels. */
  anchor(name: string, kind: string, position: Vec3, facing?: number, color?: string): this {
    const a: Anchor = { name, kind, position, ...(facing === undefined ? {} : { facing }), ...(color === undefined ? {} : { color }) };
    (this.blueprint.anchors ??= []).push(a);
    return this;
  }
  /** Finished data; -0 becomes 0 so it survives JSON unchanged. */
  done(): Blueprint { return plain(this.blueprint); }
}

function plain<T>(v: T): T {
  if (v === 0) return 0 as T;
  if (Array.isArray(v)) return v.map(plain) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, plain(x)])) as T;
  return v;
}
