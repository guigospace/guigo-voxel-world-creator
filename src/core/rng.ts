/** Deterministic random numbers and noise. Never use Math.random or Date in generators. */

export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Integer lattice hash in [0, 1). */
export function hash2(x: number, z: number, seed = 0): number {
  let n = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul((seed | 0) + 1, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
export function hash3(x: number, y: number, z: number, seed = 0): number {
  return hash2(Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663), z, seed);
}

export class Rng {
  private state: number;
  readonly seed: number;
  constructor(seed: number) { this.seed = seed >>> 0; this.state = this.seed; }
  /** Next number in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    const a = this.state;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(min: number, max: number): number { return min + (max - min) * this.next(); }
  /** Integer in [min, max], both inclusive. */
  int(min: number, max: number): number { return Math.floor(min + (max - min + 1) * this.next()); }
  chance(probability: number): boolean { return this.next() < probability; }
  pick<T>(items: readonly T[]): T {
    if (!items.length) throw new Error('Rng.pick: empty list');
    return items[Math.floor(this.next() * items.length)]!;
  }
  weighted<T>(items: readonly (readonly [T, number])[]): T {
    if (!items.length) throw new Error('Rng.weighted: empty list');
    let r = this.next() * items.reduce((s, [, w]) => s + w, 0);
    for (const [item, w] of items) { r -= w; if (r < 0) return item; }
    return items[items.length - 1]![0];
  }
  /** Shuffled copy. */
  shuffle<T>(items: readonly T[]): T[] {
    const a = items.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
    return a;
  }
  /** Independent generator: adding draws in one branch does not change the others. */
  fork(label: string | number): Rng { return new Rng(hashString(`${this.seed}:${label}`)); }
  /** Integer seed suitable for a child node. */
  childSeed(): number { return this.int(1, 999_999); }
}

/** 2D value noise in [0, 1]. */
export class Noise2 {
  constructor(readonly seed: number) {}
  value(x: number, z: number): number {
    const x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0;
    const u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz), s = this.seed;
    const a = hash2(x0, z0, s), b = hash2(x0 + 1, z0, s), c = hash2(x0, z0 + 1, s), d = hash2(x0 + 1, z0 + 1, s);
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  }
  fbm(x: number, z: number, octaves = 4): number {
    let amp = 1, freq = 1, sum = 0, norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += this.value(x * freq + i * 17.3, z * freq - i * 9.1) * amp; norm += amp; amp *= 0.5; freq *= 2;
    }
    return sum / norm;
  }
}
