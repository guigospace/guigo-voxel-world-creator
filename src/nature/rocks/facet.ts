import type { BlueprintBuilder } from '../../core/builder.js';
import type { Rng } from '../../core/rng.js';
import type { OpMode, TextureRef, Vec2 } from '../../core/types.js';
import { dec, int, ring } from '../shape.js';

export interface FacetOptions {
  /** Centre of the base and half sizes, in voxels. */
  x: number; z: number; rx: number; rz: number; height: number; y?: number;
  tex: TextureRef;
  sides?: number;
  /** Side profile: larger = steeper walls and flatter top (1 = cone, 2.5 = boulder, 6 = table). */
  bulge?: number;
  /** Sideways drift of the top, in voxels. */
  lean?: Vec2;
  /** Layer thickness in voxels; bigger gives visible ledges. */
  step?: number;
  /** 0 = every side ends at the same height, 0.5 = strongly chipped. */
  chip?: number;
  /** Width of the top relative to the base (0.4). The very top slants towards one corner. */
  crown?: number;
  mode?: OpMode;
}

/** Angular rock made of stacked polygons: each corner has its own reach and height, which cuts oblique faces. */
export function facetedRock(b: BlueprintBuilder, rng: Rng, o: FacetOptions): void {
  const sides = o.sides ?? 7, bulge = o.bulge ?? 2.5, step = Math.max(1, o.step ?? 1), chip = o.chip ?? 0.4, [lx, lz] = o.lean ?? [0, 0], y0 = o.y ?? 0, crown = o.crown ?? 0.4;
  const corners = ring(rng, sides, 0.6).map((a, i) => ({ c: Math.cos(a), s: Math.sin(a), reach: rng.range(0.84, 1), top: i === 0 ? 1 : 1 - chip * rng.next() }));
  const h = Math.max(1, int(o.height)), peak = corners[0]!, px = o.x + peak.c * o.rx * crown * 0.6, pz = o.z + peak.s * o.rz * crown * 0.6;
  for (let y = 0; y < h; y += step) {
    const t = y / h, dx = lx * t, dz = lz * t, slant = t > 0.72 ? ((t - 0.72) / 0.28) * 0.55 : 0;
    const points = corners.map(({ c, s, reach, top }): Vec2 => {
      const k = reach * (1 - (1 - crown) * Math.min(1, t / top) ** bulge), x = o.x + c * o.rx * k, z = o.z + s * o.rz * k;
      return [dec(x + (px - x) * slant + dx), dec(z + (pz - z) * slant + dz)];
    });
    b.extrude('y', points, y0 + y, y0 + Math.min(h, y + step), o.tex, o.mode ? { mode: o.mode } : {});
  }
}

/** Hexagonal prism with a pointed end growing from `base` along the direction `tilt` (sideways drift at the tip). */
export function prism(b: BlueprintBuilder, base: readonly [number, number, number], radius: number, height: number, tilt: Vec2, tex: TextureRef, turn = 0): void {
  const h = Math.max(2, int(height)), tipFrom = 0.68;
  for (let y = 0; y < h; y++) {
    const t = y / h, k = t < tipFrom ? 0.86 + 0.14 * (t / tipFrom) : Math.max(0.12, 1 - (t - tipFrom) / (1 - tipFrom)), r = Math.max(0.75, radius * k);
    const cx = base[0] + 0.5 + tilt[0] * t, cz = base[2] + 0.5 + tilt[1] * t;
    b.extrude('y', Array.from({ length: 6 }, (_, i): Vec2 => [dec(cx + Math.cos(turn + (i * Math.PI) / 3) * r), dec(cz + Math.sin(turn + (i * Math.PI) / 3) * r)]), base[1] + y, base[1] + y + 1, tex);
  }
}
