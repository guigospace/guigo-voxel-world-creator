import { BlueprintBuilder } from '../../core/builder.js';
import type { Rng } from '../../core/rng.js';
import type { TextureRef, Vec3 } from '../../core/types.js';
import { dec, int, limit, ring, shaded, v3 } from '../shape.js';

interface Blob { x: number; y: number; z: number; rx: number; ry: number; rz: number }

/** Drawing helpers shared by the tree species. All lengths are voxels. */
export class TreeKit {
  private readonly blobs: Blob[] = [];
  /** `h` total height, `reach` largest horizontal distance allowed from the trunk axis. */
  constructor(
    readonly b: BlueprintBuilder, readonly rng: Rng, readonly h: number, readonly reach: number,
    readonly bark: TextureRef, readonly leaves: TextureRef, readonly fullness: number, readonly snowy: boolean,
  ) {}

  /** Trunk through points with a flared foot. Returns the points. */
  trunk(points: Vec3[], r0: number, r1: number, part = 'trunk'): Vec3[] {
    this.b.part(part).curve(points, dec(r0), dec(r1), this.bark);
    const [x, , z] = points[0]!;
    this.b.cylinder([x, 0, z], Math.max(2, int(r0 * 1.6)), dec(r0 * 1.35 + 0.4), this.bark, { radiusTop: dec(r0) });
    return points;
  }
  /** Straight-ish trunk with a random lean and wobble. */
  wobbly(height: number, lean: number, wobble: number, steps = 4): Vec3[] {
    const a = this.rng.next() * Math.PI * 2, pts: Vec3[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, w = i === 0 ? 0 : wobble;
      pts.push(v3(Math.cos(a) * lean * t * t + this.rng.range(-w, w), height * t, Math.sin(a) * lean * t * t + this.rng.range(-w, w)));
    }
    return pts;
  }
  /** Surface roots crawling away from the trunk. */
  roots(count: number, length: number, r0: number, rise: number, at: Vec3 = [0, 0, 0]): void {
    this.b.part('roots');
    for (const a of ring(this.rng, count, 0.7)) {
      const l = length * this.rng.range(0.7, 1.15), bend = a + this.rng.range(-0.5, 0.5);
      const mid = v3(at[0] + Math.cos(a) * l * 0.45, rise * 0.3, at[2] + Math.sin(a) * l * 0.45);
      this.b.curve([v3(at[0], rise, at[2]), mid, v3(mid[0] + Math.cos(bend) * l * 0.55, -0.4, mid[2] + Math.sin(bend) * l * 0.55)], dec(r0), 0.5, this.bark);
    }
  }
  /** Limb from `from` in direction `angle`; `out` horizontal and `up` vertical length. Returns the tip. */
  limb(from: Vec3, angle: number, out: number, up: number, r0: number, r1 = 0.7, sag = 0): Vec3 {
    const [tx, tz] = limit(from[0] + Math.cos(angle) * out, from[2] + Math.sin(angle) * out, this.reach - 1);
    const tip = v3(tx, from[1] + up, tz), j = out * 0.1;
    const mid = v3((from[0] + tip[0]) / 2 + this.rng.range(-j, j), from[1] + up * 0.5 - sag, (from[2] + tip[2]) / 2 + this.rng.range(-j, j));
    this.b.part('branches').curve([from, mid, tip], dec(r0), dec(r1), this.bark);
    return tip;
  }
  /** Leaf mass that never leaves the footprint; its crown is lit and its base is shaded. */
  blob(at: Vec3, rx: number, ry: number, options: { rz?: number; noise?: number; tex?: TextureRef; shade?: number; light?: boolean } = {}): void {
    const noise = options.noise ?? 0.55, grow = 1 + noise / 2, cap = this.reach / grow;
    const k = Math.sqrt(this.fullness), RX = dec(Math.max(1.5, Math.min(cap, rx * k))), RZ = dec(Math.max(1.5, Math.min(cap, (options.rz ?? rx) * k))), RY = dec(Math.max(1.2, ry * k));
    const [x, z] = limit(at[0], at[2], this.reach - Math.max(RX, RZ) * grow), c = v3(x, at[1], z);
    const tex = options.tex ?? this.leaves, noiseSeed = this.rng.int(1, 9999), scale = dec(Math.max(3, Math.min(7, rx * 0.4)));
    this.b.part('leaves').ellipsoid(c, [RX, RY, RZ], shaded(tex, options.shade ?? 1), { noise, noiseScale: scale, noiseSeed, mode: 'fill' });
    if (options.light !== false) this.b.ellipsoid(v3(c[0] - RX * 0.18, c[1] + RY * 0.55, c[2] + RZ * 0.12), [dec(RX * 0.8), dec(RY * 0.62), dec(RZ * 0.8)], shaded(tex, (options.shade ?? 1) * 1.16), { noise: 0.7, noiseScale: scale, noiseSeed: noiseSeed + 1, mode: 'paint' });
    this.blobs.push({ x: c[0], y: c[1], z: c[2], rx: RX, ry: RY, rz: RZ });
  }
  /** Whitens the top of every leaf mass. */
  snow(): void {
    this.b.part('snow');
    for (const [i, m] of this.blobs.entries()) this.b.ellipsoid(v3(m.x, m.y + m.ry * 0.75, m.z), [dec(m.rx * 0.95), dec(m.ry * 0.62), dec(m.rz * 0.95)], 'snow', { mode: 'paint', noise: 0.5, noiseSeed: i + 1 });
  }
  /** Fallen leaves or petals lying around the trunk. */
  litter(count: number, radius: number, textures: readonly TextureRef[]): void {
    this.b.part('litter');
    const groups = textures.map((): Vec3[] => []);
    for (let i = 0; i < count; i++) {
      const a = this.rng.next() * Math.PI * 2, d = Math.sqrt(this.rng.next()) * Math.min(radius, this.reach - 1);
      groups[i % groups.length]!.push(v3(Math.cos(a) * d, 0, Math.sin(a) * d));
    }
    groups.forEach((cells, i) => { if (cells.length) this.b.cells(cells, textures[i]!, { mode: 'fill' }); });
  }
}
export const at = (points: readonly Vec3[], i: number): Vec3 => points[(i + points.length) % points.length]!;
export function along(points: readonly Vec3[], t: number): Vec3 {
  const f = Math.min(points.length - 1.001, Math.max(0, t * (points.length - 1))), i = Math.floor(f), a = points[i]!, b = points[i + 1]!, k = f - i;
  return v3(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
}
