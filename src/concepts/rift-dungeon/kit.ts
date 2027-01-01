import { BlueprintBuilder } from '../../core/builder.js';
import type { OpCommon, TextureRef, Vec2, Vec3 } from '../../core/types.js';

const r2 = (v: number): number => Math.round(v * 100) / 100 + 0;
/** BlueprintBuilder in metres, for shapes that are not aligned with the axes. */
export class Shaper {
  readonly b: BlueprintBuilder;
  constructor(readonly size: number, name: string) { this.b = new BlueprintBuilder(size, name); }
  part(name: string): this { this.b.part(name); return this; }
  at(p: Vec3): Vec3 { return [r2(p[0] / this.size), r2(p[1] / this.size), r2(p[2] / this.size)]; }
  /** Upright prism between two heights, optionally with a round hole. */
  prism(points: readonly Vec2[], y0: number, y1: number, tex: TextureRef, extra: OpCommon = {}, hole?: readonly Vec2[]): this {
    const v = (list: readonly Vec2[]): Vec2[] => list.map(([x, z]) => [r2(x / this.size), r2(z / this.size)]), outer = v(points), start = Math.round(y0 / this.size), end = Math.round(y1 / this.size);
    if (end <= start) return this;
    // the two edges that join the outline and the hole cancel each other out
    const ring = hole ? (() => { const inner = v(hole); return [...outer, outer[0]!, ...inner, inner[0]!]; })() : outer;
    this.b.extrude('y', ring, start, end, tex, extra);
    return this;
  }
  carve(points: readonly Vec2[], y0: number, y1: number): this { return this.prism(points, y0, y1, 'stone', { mode: 'carve' }); }
  /** Tube through points, radii in metres. */
  tube(points: readonly Vec3[], r0: number, r1: number, tex: TextureRef, extra: OpCommon = {}): this { this.b.curve(points.map((p) => this.at(p)), r2(r0 / this.size), r2(r1 / this.size), tex, extra); return this; }
  ball(c: Vec3, r: Vec3, tex: TextureRef, extra: OpCommon & { noise?: number; noiseScale?: number; noiseSeed?: number } = {}): this { this.b.ellipsoid(this.at(c), [r2(r[0] / this.size), r2(r[1] / this.size), r2(r[2] / this.size)], tex, extra); return this; }
  /** Cone or cylinder standing on `base`. */
  cone(base: Vec3, height: number, r0: number, r1: number, tex: TextureRef, extra: OpCommon & { hollow?: number } = {}): this {
    const [x, y, z] = this.at(base), { hollow, ...rest } = extra;
    this.b.cylinder([x, Math.round(y), z], Math.max(1, Math.round(height / this.size)), r2(r0 / this.size), tex, { radiusTop: r2(r1 / this.size), ...(hollow ? { hollow: Math.max(1, Math.round(hollow / this.size)) } : {}), ...rest });
    return this;
  }
  /** Round passage of radius `r` between two points. */
  bore(from: Vec3, to: Vec3, r: number): this { return this.tube([from, to], r, r, 'stone', { mode: 'carve' }); }
  light(name: string, p: Vec3, color?: string): this { this.b.anchor(name, 'light', this.at(p).map(Math.round) as Vec3, undefined, color); return this; }
}
