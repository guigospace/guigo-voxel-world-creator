import type { BlueprintBuilder } from '../../core/builder.js';
import type { BoxOp, OpCommon, TextureRef, Vec2, Vec3 } from '../../core/types.js';

export type Side = 'front' | 'right' | 'back' | 'left';
export const SIDES: readonly Side[] = ['front', 'right', 'back', 'left'];
/** Degrees of the outward direction of each side. */
export const SIDE_ROTATION: Record<Side, number> = { front: 0, right: 90, back: 180, left: 270 };
export const OPPOSITE: Record<Side, Side> = { front: 'back', back: 'front', left: 'right', right: 'left' };

/** Horizontal rectangle in voxels, end exclusive. */
export interface Rect { x0: number; z0: number; x1: number; z1: number }
export const rectWidth = (r: Rect): number => r.x1 - r.x0;
export const rectDepth = (r: Rect): number => r.z1 - r.z0;
export const inset = (r: Rect, n: number): Rect => ({ x0: r.x0 + n, z0: r.z0 + n, x1: r.x1 - n, z1: r.z1 - n });
export const intersect = (a: Rect, b: Rect): Rect | null => {
  const r = { x0: Math.max(a.x0, b.x0), z0: Math.max(a.z0, b.z0), x1: Math.min(a.x1, b.x1), z1: Math.min(a.z1, b.z1) };
  return r.x1 > r.x0 && r.z1 > r.z0 ? r : null;
};

type BoxExtra = Omit<Partial<BoxOp>, 'op' | 'tex'>;

/**
 * Drawing plane glued to one side of a rectangle, so the same code works on the four sides.
 *   u: voxels along the wall, from left to right for someone standing outside, 0..length
 *   y: voxels up
 *   d: voxels outwards; 0 is the wall face, positive sticks out, negative goes into the wall and the room
 * All ranges are [start, end).
 */
export class Facade {
  readonly length: number;
  constructor(readonly b: BlueprintBuilder, readonly rect: Rect, readonly side: Side) {
    this.length = side === 'front' || side === 'back' ? rectWidth(rect) : rectDepth(rect);
  }
  /** Same side, with the zero plane moved `d` voxels outwards. */
  offset(d: number): Facade {
    const r = { ...this.rect };
    if (this.side === 'front') r.z1 += d; else if (this.side === 'back') r.z0 -= d; else if (this.side === 'right') r.x1 += d; else r.x0 -= d;
    return new Facade(this.b, r, this.side);
  }
  /** Plan rectangle covered by a range of u and d. */
  area(u0: number, u1: number, d0: number, d1: number): Rect {
    const { x0, z0, x1, z1 } = this.rect;
    switch (this.side) {
      case 'front': return { x0: x0 + u0, x1: x0 + u1, z0: z1 + d0, z1: z1 + d1 };
      case 'back': return { x0: x1 - u1, x1: x1 - u0, z0: z0 - d1, z1: z0 - d0 };
      case 'right': return { x0: x1 + d0, x1: x1 + d1, z0: z1 - u1, z1: z1 - u0 };
      case 'left': return { x0: x0 - d1, x1: x0 - d0, z0: z0 + u0, z1: z0 + u1 };
    }
  }
  /** Voxel at (u, y, d). */
  point(u: number, y: number, d: number): Vec3 { const a = this.area(u, u + 1, d, d + 1); return [a.x0, y, a.z0]; }
  /** Repeat step of `du` voxels along the wall. */
  step(du: number, dy = 0, dd = 0): Vec3 {
    const a = this.point(0, 0, 0), b = this.point(du, dy, dd);
    return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  }
  box(u0: number, y0: number, d0: number, u1: number, y1: number, d1: number, tex: TextureRef, extra: BoxExtra = {}): this {
    const a = this.area(u0, u1, d0, d1);
    if (u1 > u0 && y1 > y0 && d1 > d0) this.b.box([a.x0, y0, a.z0], [a.x1, y1, a.z1], tex, extra);
    return this;
  }
  carve(u0: number, y0: number, d0: number, u1: number, y1: number, d1: number, extra: BoxExtra = {}): this {
    const a = this.area(u0, u1, d0, d1);
    if (u1 > u0 && y1 > y0 && d1 > d0) this.b.carve([a.x0, y0, a.z0], [a.x1, y1, a.z1], extra);
    return this;
  }
  /** Polygon of [u, y] points on the wall plane, thick from d0 to d1 (gables, braces, arches). */
  poly(points: Vec2[], d0: number, d1: number, tex: TextureRef, extra: OpCommon = {}): this {
    const { x0, z0, x1, z1 } = this.rect;
    if (this.side === 'front') this.b.extrude('z', points.map(([u, y]) => [x0 + u, y]), z1 + d0, z1 + d1, tex, extra);
    else if (this.side === 'back') this.b.extrude('z', points.map(([u, y]) => [x1 - u, y]), z0 - d1, z0 - d0, tex, extra);
    else if (this.side === 'right') this.b.extrude('x', points.map(([u, y]) => [z1 - u, y]), x1 + d0, x1 + d1, tex, extra);
    else this.b.extrude('x', points.map(([u, y]) => [z0 + u, y]), x0 - d1, x0 - d0, tex, extra);
    return this;
  }
  /** Side profile of [d, y] points extruded along the wall from u0 to u1 (porch roofs, awnings, buttresses). */
  profile(points: Vec2[], u0: number, u1: number, tex: TextureRef, extra: OpCommon = {}): this {
    const { x0, z0, x1, z1 } = this.rect;
    if (this.side === 'front') this.b.extrude('x', points.map(([d, y]) => [z1 + d, y]), x0 + u0, x0 + u1, tex, extra);
    else if (this.side === 'back') this.b.extrude('x', points.map(([d, y]) => [z0 - d, y]), x1 - u1, x1 - u0, tex, extra);
    else if (this.side === 'right') this.b.extrude('z', points.map(([d, y]) => [x1 + d, y]), z1 - u1, z1 - u0, tex, extra);
    else this.b.extrude('z', points.map(([d, y]) => [x0 - d, y]), z0 + u0, z0 + u1, tex, extra);
    return this;
  }
  /** Round plate centred on the voxel (u, y): clocks, rose windows, wheels. Odd diameter 2r + 1. */
  disc(u: number, y: number, r: number, d0: number, d1: number, tex: TextureRef, hollow?: number): this {
    const p = this.point(u, y, d0), q = this.point(u, y, d1 - 1), axis = this.side === 'front' || this.side === 'back' ? 'z' : 'x';
    const base: Vec3 = [Math.min(p[0], q[0]), y, Math.min(p[2], q[2])];
    this.b.cylinder(base, d1 - d0, r, tex, { axis, ...(hollow ? { hollow } : {}) });
    return this;
  }
}
