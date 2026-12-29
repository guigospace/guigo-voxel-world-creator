import { BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute, Uint32BufferAttribute } from 'three';
import type { RGB } from '../core/types.js';

/** Interns colours: equal colours get the same number, so faces can be merged. */
export class Palette {
  readonly colors: { c: RGB; glow: boolean }[] = [];
  private readonly ids = new Map<number, number>();
  id(c: RGB, glow: boolean): number {
    const k = (Math.round(c[0] * 4095) * 16777216 + Math.round(c[1] * 4095) * 4096 + Math.round(c[2] * 4095)) * 2 + (glow ? 1 : 0);
    let n = this.ids.get(k);
    if (n === undefined) { n = this.colors.length; this.colors.push({ c, glow }); this.ids.set(k, n); }
    return n;
  }
}
interface Buffer { p: number[]; n: number[]; c: number[]; i: number[] }

/** Collects quads and creates a geometry with the engine layout: position, normal, color, groups 0 (lit) and 1 (glow). */
export class QuadBuilder {
  private readonly parts: [Buffer, Buffer] = [{ p: [], n: [], c: [], i: [] }, { p: [], n: [], c: [], i: [] }];
  constructor(private readonly size: number) {}
  get empty(): boolean { return !this.parts[0].i.length && !this.parts[1].i.length; }
  /** Rectangle on the plane `plane` of `axis`, from (a, b) with sides (da, db) along the next two axes (x->y,z  y->z,x  z->x,y). Voxel units. */
  quad(axis: 0 | 1 | 2, sign: 1 | -1, plane: number, a: number, b: number, da: number, db: number, color: RGB, glow: boolean): void {
    const B = this.parts[glow ? 1 : 0], base = B.p.length / 3, s = this.size;
    for (let k = 0; k < 4; k++) {
      const u = (a + (k === 1 || k === 2 ? da : 0)) * s, w = (b + (k >= 2 ? db : 0)) * s, q = plane * s;
      if (axis === 0) { B.p.push(q, u, w); B.n.push(sign, 0, 0); } else if (axis === 1) { B.p.push(w, q, u); B.n.push(0, sign, 0); } else { B.p.push(u, w, q); B.n.push(0, 0, sign); }
      B.c.push(color[0], color[1], color[2]);
    }
    if (sign > 0) B.i.push(base, base + 1, base + 2, base, base + 2, base + 3); else B.i.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  build(): BufferGeometry {
    const [a, b] = this.parts, g = new BufferGeometry(), join = (k: 'p' | 'n' | 'c'): Float32Array => { const out = new Float32Array(a[k].length + b[k].length); out.set(a[k]); out.set(b[k], a[k].length); return out; };
    const va = a.p.length / 3, count = va + b.p.length / 3, index = count > 65535 ? new Uint32Array(a.i.length + b.i.length) : new Uint16Array(a.i.length + b.i.length);
    index.set(a.i);
    for (let i = 0; i < b.i.length; i++) index[a.i.length + i] = b.i[i]! + va;
    g.setAttribute('position', new Float32BufferAttribute(join('p'), 3));
    g.setAttribute('normal', new Float32BufferAttribute(join('n'), 3));
    g.setAttribute('color', new Float32BufferAttribute(join('c'), 3));
    g.setIndex(index instanceof Uint32Array ? new Uint32BufferAttribute(index, 1) : new Uint16BufferAttribute(index, 1));
    g.addGroup(0, a.i.length, 0);
    if (b.i.length) g.addGroup(a.i.length, b.i.length, 1);
    g.computeBoundingBox(); g.computeBoundingSphere();
    g.userData.size = this.size; g.userData.tamanho = this.size;
    return g;
  }
}
/** Greedy merge of equal cells: `mask` holds key + 1 (0 = nothing) and is cleared. Calls `emit(key, a, b, width, height)`. */
export function mergeRectangles(mask: Int32Array, width: number, height: number, emit: (key: number, a: number, b: number, da: number, db: number) => void): void {
  for (let b = 0; b < height; b++) for (let a = 0; a < width;) {
    const id = mask[b * width + a]!;
    if (!id) { a++; continue; }
    let w = 1, h = 1;
    while (a + w < width && mask[b * width + a + w] === id) w++;
    grow: while (b + h < height) { for (let k = 0; k < w; k++) if (mask[(b + h) * width + a + k] !== id) break grow; h++; }
    for (let y = 0; y < h; y++) mask.fill(0, (b + y) * width + a, (b + y) * width + a + w);
    emit(id - 1, a, b, w, h);
    a += w;
  }
}
