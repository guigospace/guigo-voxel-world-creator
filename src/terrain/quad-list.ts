import { BufferGeometry, Float32BufferAttribute, Uint32BufferAttribute } from 'three';
import type { RGB } from '../core/types.js';

/** Free quads in metres, in the engine layout (position, normal, color). */
export class QuadList {
  private readonly p: number[] = []; private readonly n: number[] = []; private readonly c: number[] = []; private readonly i: number[] = [];
  get empty(): boolean { return !this.i.length; }
  add(corners: readonly number[], normal: readonly [number, number, number], color: RGB, shade = 1): void {
    const base = this.p.length / 3;
    for (let k = 0; k < 12; k++) this.p.push(corners[k]!);
    for (let k = 0; k < 4; k++) { this.n.push(normal[0], normal[1], normal[2]); this.c.push(color[0] * shade, color[1] * shade, color[2] * shade); }
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  geometry(lift = 0): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new Float32BufferAttribute(this.c, 3));
    g.setIndex(new Uint32BufferAttribute(this.i, 1));
    if (lift) g.translate(0, lift, 0);
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}
