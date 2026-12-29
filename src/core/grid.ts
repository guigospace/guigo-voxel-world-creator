import { Voxels } from 'guigo-voxel-engine';
import { BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute, Uint32BufferAttribute } from 'three';
import type { RGB } from './types.js';

// A cell is one integer: bit 31 occupied, bit 19 glass, bit 18 glow, 6 bits per channel with the engine's quantisation (40 gamma steps).
const LEVELS = 40, SIZE = 16, BIAS = 1 << 16;
const OCCUPIED = 0x80000000, GLOW = 1 << 18, GLASS = 1 << 19;
const LUT = Uint8Array.from({ length: 4097 }, (_, i) => Math.round(Math.pow(i / 4096, 1 / 2.2) * LEVELS));
const LINEAR = Float32Array.from({ length: 64 }, (_, i) => Math.pow(i / LEVELS, 2.2));
const level = (v: number): number => (v <= 0 ? 0 : v < 0.01 || v > 1 ? Math.min(63, Math.round(Math.pow(v, 1 / 2.2) * LEVELS)) : LUT[Math.round(v * 4096)]!);
const pack = (c: ArrayLike<number>, glow: boolean, glass = false): number => (OCCUPIED | (glow ? GLOW : 0) | (glass ? GLASS : 0) | (level(c[0]!) << 12) | (level(c[1]!) << 6) | level(c[2]!)) >>> 0;
const unpack = (id: number): RGB => [LINEAR[(id >> 12) & 63]!, LINEAR[(id >> 6) & 63]!, LINEAR[id & 63]!];

/** What voxel operations need from a grid; the engine's `Voxels` also satisfies it. */
export interface VoxelTarget {
  set(x: number, y: number, z: number, color: RGB, glow?: boolean, glass?: boolean): unknown;
  /** Recolours an existing voxel; without it `set` is used. */
  paint?(x: number, y: number, z: number, color: RGB, glow?: boolean, glass?: boolean): unknown;
  has(x: number, y: number, z: number): boolean;
  delete(x: number, y: number, z: number): unknown;
}
interface Dense { data: Uint32Array; min: [number, number, number]; dims: [number, number, number] }

/** Sparse voxel grid in typed arrays. Several times faster than `Voxels` for large models, with the same geometry layout. */
/** What `geometry` does with glass: `opaque` like any voxel, `skip` leaves it out (what is behind stays visible), `only` nothing else. */
export type GlassMode = 'opaque' | 'skip' | 'only';
export interface GeometryOptions { glass?: GlassMode; /** One quad per voxel face, for surfaces that bend. */ split?: boolean }

export class VoxelGrid implements VoxelTarget {
  private readonly chunks = new Map<number, Uint32Array>();
  private lastKey = -1;
  private last: Uint32Array | undefined;

  private chunk(x: number, y: number, z: number): Uint32Array | undefined {
    const key = (((x + BIAS) >> 4) * 8192 + ((y + BIAS) >> 4)) * 8192 + ((z + BIAS) >> 4);
    if (key !== this.lastKey) { this.lastKey = key; this.last = this.chunks.get(key); }
    return this.last;
  }
  set(x: number, y: number, z: number, color: RGB, glow = false, glass = false): this {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    if (!(Math.abs(x) < BIAS && Math.abs(y) < BIAS && Math.abs(z) < BIAS)) throw new RangeError(`Voxel [${x}, ${y}, ${z}] is out of range (±${BIAS})`);
    let c = this.chunk(x, y, z);
    if (!c) { c = new Uint32Array(SIZE ** 3); this.chunks.set(this.lastKey, c); this.last = c; }
    c[((x & 15) << 8) | ((y & 15) << 4) | (z & 15)] = pack(color, glow, glass);
    return this;
  }
  has(x: number, y: number, z: number): boolean {
    const c = this.chunk(Math.round(x), Math.round(y), Math.round(z));
    return !!c && c[((Math.round(x) & 15) << 8) | ((Math.round(y) & 15) << 4) | (Math.round(z) & 15)] !== 0;
  }
  delete(x: number, y: number, z: number): this {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    const c = this.chunk(x, y, z);
    if (c) c[((x & 15) << 8) | ((y & 15) << 4) | (z & 15)] = 0;
    return this;
  }
  /** Visits every voxel; `id` is internal. */
  each(fn: (x: number, y: number, z: number, id: number, glow: boolean) => void): void {
    for (const [key, c] of this.chunks) {
      const cz = (key % 8192) * 16 - BIAS, rest = Math.floor(key / 8192), cy = (rest % 8192) * 16 - BIAS, cx = Math.floor(rest / 8192) * 16 - BIAS;
      for (let i = 0; i < c.length; i++) if (c[i]) fn(cx + (i >> 8), cy + ((i >> 4) & 15), cz + (i & 15), c[i]!, (c[i]! & GLOW) !== 0);
    }
  }
  get hasGlass(): boolean { for (const c of this.chunks.values()) for (let i = 0; i < c.length; i++) if (c[i]! & GLASS) return true; return false; }
  /** Separate groups of voxels that touch (corners included). */
  components(): VoxelGrid[] {
    const ids = new Map<number, number>(), key = (x: number, y: number, z: number): number => ((x + BIAS) * 131072 + y + BIAS) * 131072 + z + BIAS, out: VoxelGrid[] = [];
    this.each((x, y, z, id) => { ids.set(key(x, y, z), id); });
    for (const [start] of ids) {
      const g = new VoxelGrid(), stack = [start];
      if (!ids.has(start)) continue;
      while (stack.length) {
        const k = stack.pop()!, id = ids.get(k);
        if (id === undefined) continue;
        ids.delete(k);
        const z = (k % 131072) - BIAS, r = Math.floor(k / 131072), y = (r % 131072) - BIAS, x = Math.floor(r / 131072) - BIAS;
        g.set(x, y, z, unpack(id), (id & GLOW) !== 0, (id & GLASS) !== 0);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const q = key(x + a, y + b, z + c); if (ids.has(q)) stack.push(q); }
      }
      out.push(g);
    }
    return out;
  }
  /**
   * Moves every column along X up or down by `shift(x)` voxels. Pieces joined sideways stay joined, and what stands on y = 0
   * grows `foot` voxels downwards, so nothing floats over uneven ground.
   */
  sheared(shift: (x: number) => number, foot: number): VoxelGrid {
    const out = new VoxelGrid();
    this.each((x, y, z, id) => {
      const s = shift(x), put = (h: number): void => { out.set(x, h, z, unpack(id), (id & GLOW) !== 0, (id & GLASS) !== 0); };
      put(y + s);
      if (y === 0) for (let k = 1; k <= foot; k++) put(s - k);
      for (const side of [-1, 1]) { const d = shift(x + side) - s; if (d > 1 && this.has(x + side, y, z)) for (let k = 1; k < d; k++) if (!this.has(x, y + k, z)) put(y + s + k); }
    });
    return out;
  }
  /** Moves every column (x, z) by `shift` voxels, or drops it when null; what stands on y = 0 grows `foot` voxels downwards. */
  laid(shift: (x: number, z: number) => number | null, foot: number): VoxelGrid {
    const out = new VoxelGrid();
    this.each((x, y, z, id) => {
      const s = shift(x, z);
      if (s === null) return;
      for (let k = y === 0 ? -foot : 0; k <= 0; k++) out.set(x, y + s + k, z, unpack(id), (id & GLOW) !== 0, (id & GLASS) !== 0);
    });
    return out;
  }
  get size(): number { let n = 0; this.each(() => { n++; }); return n; }
  /** min inclusive, max exclusive. */
  bounds(): { min: [number, number, number]; max: [number, number, number] } {
    const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    this.each((x, y, z) => {
      if (x < min[0]) min[0] = x; if (y < min[1]) min[1] = y; if (z < min[2]) min[2] = z;
      if (x >= max[0]) max[0] = x + 1; if (y >= max[1]) max[1] = y + 1; if (z >= max[2]) max[2] = z + 1;
    });
    return { min, max };
  }
  private dense(): Dense | null {
    const { min, max } = this.bounds();
    if (min[0] === Infinity) return null;
    const dims: [number, number, number] = [max[0] - min[0], max[1] - min[1], max[2] - min[2]], data = new Uint32Array(dims[0] * dims[1] * dims[2]);
    this.each((x, y, z, id) => { data[((x - min[0]) * dims[1] + y - min[1]) * dims[2] + z - min[2]] = id; });
    return { data, min, dims };
  }
  /** Engine voxels, for its drawing methods and options. */
  toVoxels(): Voxels {
    const v = new Voxels();
    this.each((x, y, z, id) => { v.set(x, y, z, unpack(id), (id & GLOW) !== 0); });
    return v;
  }
  /** Low detail version: each f x f x f block becomes one voxel with the mean colour. Mesh it with size * f. */
  reduce(f: number, fill = 0.2): VoxelGrid {
    const blocks = new Map<number, Float64Array>(), out = new VoxelGrid(), span = 1 << 17;
    this.each((x, y, z, id) => {
      const key = ((Math.floor(x / f) + BIAS) * span + Math.floor(y / f) + BIAS) * span + Math.floor(z / f) + BIAS;
      let b = blocks.get(key);
      if (!b) { b = new Float64Array(5); blocks.set(key, b); }
      b[0]! += LINEAR[(id >> 12) & 63]!; b[1]! += LINEAR[(id >> 6) & 63]!; b[2]! += LINEAR[id & 63]!; b[3]!++; if (id & GLOW) b[4]!++;
    });
    const need = f ** 3 * fill, keepAll = blocks.size < 8;
    for (const [key, b] of blocks) {
      const n = b[3]!;
      if (n < need && !keepAll) continue;
      const rest = Math.floor(key / span);
      out.set(Math.floor(rest / span) - BIAS, (rest % span) - BIAS, (key % span) - BIAS, [b[0]! / n, b[1]! / n, b[2]! / n], b[4]! * 2 > n);
    }
    return out;
  }
  /** Greedy mesh with the engine's layout: position, normal, linear color, index, groups 0 (lit) and 1 (glow). Pivot at the voxel origin. */
  geometry(size: number, options: GeometryOptions = {}): BufferGeometry {
    const mode = options.glass ?? 'opaque', split = options.split ?? false;
    const geo = new BufferGeometry(), d = this.dense(), pos: number[] = [], nor: number[] = [], col: number[] = [], lit: number[] = [], glow: number[] = [];
    if (d) {
      const { data, min, dims } = d;
      if (mode === 'skip') for (let i = 0; i < data.length; i++) if (data[i]! & GLASS) data[i] = 0;
      const stride = [dims[1] * dims[2], dims[2], 1];
      for (let ax = 0; ax < 3; ax++) {
        const u = (ax + 1) % 3, w = (ax + 2) % 3, du = dims[u]!, dw = dims[w]!, su = stride[u]!, sw = stride[w]!, sa = stride[ax]!, n = dims[ax]!, mask = new Uint32Array(du * dw);
        for (const s of [1, -1]) for (let i = 0; i < n; i++) {
          const edge = s > 0 ? i === n - 1 : i === 0, step = s * sa;
          let any = false;
          for (let b = 0, m = 0; b < dw; b++) for (let a = 0, p = i * sa + b * sw; a < du; a++, m++, p += su) {
            const id = data[p]!;
            if (id && (mode !== 'only' || id & GLASS) && (edge || !data[p + step])) { mask[m] = id; any = true; }
          }
          if (!any) continue;
          for (let b = 0; b < dw; b++) for (let a = 0; a < du;) {
            const id = mask[a + b * du]!;
            if (!id) { a++; continue; }
            let wa = 1, hb = 1;
            while (!split && a + wa < du && mask[a + wa + b * du] === id) wa++;
            grow: while (!split && b + hb < dw) { for (let k = 0; k < wa; k++) if (mask[a + k + (b + hb) * du] !== id) break grow; hb++; }
            for (let y = 0; y < hb; y++) mask.fill(0, a + (b + y) * du, a + wa + (b + y) * du);
            const base = pos.length / 3, c = unpack(id), plane = i + (s > 0 ? 1 : 0) + min[ax]!;
            for (let k = 0; k < 4; k++) {
              const v = [0, 0, 0];
              v[ax] = plane * size; v[u] = (a + (k === 1 || k === 2 ? wa : 0) + min[u]!) * size; v[w] = (b + (k > 1 ? hb : 0) + min[w]!) * size;
              pos.push(v[0]!, v[1]!, v[2]!); nor.push(ax === 0 ? s : 0, ax === 1 ? s : 0, ax === 2 ? s : 0); col.push(c[0], c[1], c[2]);
            }
            const out = id & GLOW ? glow : lit;
            if (s > 0) out.push(base, base + 1, base + 2, base, base + 2, base + 3); else out.push(base, base + 2, base + 1, base, base + 3, base + 2);
            a += wa;
          }
        }
      }
    }
    const index = lit.concat(glow), count = pos.length / 3;
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new Float32BufferAttribute(col, 3));
    geo.setIndex(count > 65535 ? new Uint32BufferAttribute(index, 1) : new Uint16BufferAttribute(index, 1));
    geo.addGroup(0, lit.length, 0);
    if (glow.length) geo.addGroup(lit.length, glow.length, 1);
    if (count) { geo.computeBoundingBox(); geo.computeBoundingSphere(); }
    geo.userData.size = size;
    return geo;
  }
}
