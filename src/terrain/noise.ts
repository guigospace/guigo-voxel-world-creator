const G = 0.7071067811865476;
const GX = new Float64Array([1, -1, 0, 0, G, -G, G, -G]), GZ = new Float64Array([0, 0, 1, -1, G, G, -G, -G]);
const PX = 374761393, PZ = 668265263, MIX = 1274126177;

/** Gradient noise for landforms: smoother and less grid-like than value noise. */
export class LandNoise {
  private readonly offset: number;
  constructor(readonly seed: number) { this.offset = Math.imul((seed | 0) + 1, MIX); }
  /** About -1..1, zero mean. The lattice hash is written out because this is the hot spot of terrain generation. */
  at(x: number, z: number): number {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, gx = fx - 1, gz = fz - 1;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), w = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const n = (Math.imul(ix, PX) + Math.imul(iz, PZ) + this.offset) | 0;
    let h = Math.imul(n ^ (n >>> 13), MIX); h = (h ^ (h >>> 16)) & 7;
    const a = GX[h]! * fx + GZ[h]! * fz;
    const nb = (n + PX) | 0; h = Math.imul(nb ^ (nb >>> 13), MIX); h = (h ^ (h >>> 16)) & 7;
    const b = GX[h]! * gx + GZ[h]! * fz;
    const nc = (n + PZ) | 0; h = Math.imul(nc ^ (nc >>> 13), MIX); h = (h ^ (h >>> 16)) & 7;
    const c = GX[h]! * fx + GZ[h]! * gz;
    const nd = (nb + PZ) | 0; h = Math.imul(nd ^ (nd >>> 13), MIX); h = (h ^ (h >>> 16)) & 7;
    const d = GX[h]! * gx + GZ[h]! * gz;
    return (a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w) * 1.5;
  }
  /** Sum of octaves in about -1..1. `size` = wavelength of the largest feature, in metres. */
  fbm(x: number, z: number, size: number, octaves = 4, gain = 0.5): number {
    let amp = 1, sum = 0, norm = 0, f = 1 / size;
    for (let i = 0; i < octaves; i++) { sum += this.at(x * f + i * 17.31, z * f - i * 9.17) * amp; norm += amp; amp *= gain; f *= 2.03; }
    return sum / norm;
  }
  /** Sharp crests in 0..1; detail concentrates on the crests, so valleys stay smooth. */
  ridge(x: number, z: number, size: number, octaves = 4): number {
    let amp = 1, sum = 0, norm = 0, f = 1 / size, prev = 1;
    for (let i = 0; i < octaves; i++) {
      const r = 1 - Math.min(1, Math.abs(this.at(x * f + i * 31.7, z * f + i * 11.3)) * 1.25), k = r * r;
      sum += k * amp * prev; norm += amp; prev = k; amp *= 0.5; f *= 2.07;
    }
    return sum / norm;
  }
}
