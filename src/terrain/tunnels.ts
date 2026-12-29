import { distanceToShape } from '../core/math.js';
import type { TerrainEdit, TextureRef, Vec2 } from '../core/types.js';
import { shapeBounds } from './edits.js';
import { PolylineIndex } from './polyline.js';

type TunnelEdit = Extract<TerrainEdit, { type: 'tunnel' }>;
type HollowEdit = Extract<TerrainEdit, { type: 'hollow' }>;
/** Hollow vertical range of a column in voxels, [from, to), with the texture index of the rock around it (-1 = natural). */
export interface Span { from: number; to: number; texture: number }

/**
 * Tunnels as vertical ranges per column. `points` run through the centre: the cross-section is a horseshoe with a flat
 * floor at `y - radius` and a round ceiling at `y + radius`. Vertical segments make round shafts. Hollows are flat rooms.
 */
export class TunnelSet {
  private readonly tunnels: { edit: TunnelEdit; index: PolylineIndex; texture: number }[];
  private readonly rooms: { edit: HollowEdit; x0: number; z0: number; x1: number; z1: number; texture: number }[];
  /** Lowest floor in metres. */
  readonly lowest: number;
  constructor(edits: readonly (TunnelEdit | HollowEdit)[], private readonly voxelSize: number, texture: (ref: TextureRef) => number) {
    const id = (e: TunnelEdit | HollowEdit): number => (e.texture === undefined ? -1 : texture(e.texture));
    this.tunnels = edits.filter((e) => e.type === 'tunnel').filter((e) => e.points.length > 0 && e.radius > 0).map((edit) => ({
      edit, index: new PolylineIndex(edit.points.map((p): Vec2 => [p[0], p[2]]), edit.radius), texture: id(edit),
    }));
    this.rooms = edits.filter((e) => e.type === 'hollow').filter((e) => e.ceiling > e.floor).map((edit) => { const [x0, z0, x1, z1] = shapeBounds(edit.area, 0); return { edit, x0, z0, x1, z1, texture: id(edit) }; });
    this.lowest = Math.min(Infinity, ...this.tunnels.flatMap((t) => t.edit.points.map((p) => p[1] - t.edit.radius)), ...this.rooms.map((r) => r.edit.floor));
  }
  get empty(): boolean { return !this.tunnels.length && !this.rooms.length; }
  touches(x0: number, z0: number, x1: number, z1: number): boolean {
    return this.tunnels.some(({ index: i }) => i.x0 <= x1 && i.x1 >= x0 && i.z0 <= z1 && i.z1 >= z0) || this.rooms.some((r) => r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0);
  }
  /** Merged spans of the column, from bottom to top. */
  spans(x: number, z: number): Span[] {
    const out: Span[] = [], s = this.voxelSize;
    for (const { edit, index, texture } of this.tunnels) {
      const list = index.candidates(x, z);
      if (!list) continue;
      const r = edit.radius;
      for (const i of list) {
        const a = edit.points[i]!, b = edit.points[i + 1] ?? a, dx = b[0] - a[0], dz = b[2] - a[2], len = dx * dx + dz * dz;
        const project = len ? ((x - a[0]) * dx + (z - a[2]) * dz) / len : 0, t = Math.min(1, Math.max(0, project));
        const d2 = (x - a[0] - dx * t) ** 2 + (z - a[2] - dz * t) ** 2;
        if (d2 > r * r) continue;
        const y = a[1] + (b[1] - a[1]) * t, shaft = len < r * r, lo = shaft ? Math.min(a[1], b[1]) : y, hi = shaft ? Math.max(a[1], b[1]) : y;
        const from = Math.round((lo - r) / s), to = Math.round((hi + Math.sqrt(r * r - d2)) / s);
        if (to > from) out.push({ from, to, texture });
      }
    }
    for (const r of this.rooms) {
      if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1 || distanceToShape(r.edit.area, x, z) > 0) continue;
      const from = Math.round(r.edit.floor / s), to = Math.round(r.edit.ceiling / s);
      if (to > from) out.push({ from, to, texture: r.texture });
    }
    if (out.length < 2) return out;
    out.sort((p, q) => p.from - q.from);
    const merged = [out[0]!];
    for (const span of out.slice(1)) { const last = merged[merged.length - 1]!; if (span.from <= last.to) last.to = Math.max(last.to, span.to); else merged.push(span); }
    return merged;
  }
}
