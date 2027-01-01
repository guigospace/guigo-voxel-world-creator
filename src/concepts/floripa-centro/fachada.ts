import { BlueprintBuilder } from '../../core/builder.js';
import type { OpCommon, TextureRef, Vec3 } from '../../core/types.js';

export type Side = 'front' | 'back' | 'right' | 'left';
/** Block of a building in metres, `x0 < x1`, `z0 < z1`. */
export interface Mass { x0: number; x1: number; z0: number; z1: number }
export interface Opening {
  /** Centre along the wall and foot, in metres. */
  u: number; y: number; w: number; h: number;
  /** Half circle on top, included in `h`. */
  arch?: boolean;
  /** Width and texture of the frame (0 = none). */
  frame?: number; frameTex?: TextureRef;
  fill?: TextureRef; depth?: number;
  /** Bars over the filling. */
  bars?: TextureRef;
}

/** Builder in metres for masonry with classical ornament. */
export class Casa {
  readonly b: BlueprintBuilder;
  constructor(readonly size: number, name: string) { this.b = new BlueprintBuilder(size, name); }
  v(m: number): number { return Math.round(m / this.size + 1e-6); }
  part(name: string): this { this.b.part(name); return this; }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, tex: TextureRef, extra: OpCommon & { hollow?: number } = {}): this {
    const a: Vec3 = [this.v(x0), this.v(y0), this.v(z0)], c: Vec3 = [this.v(x1), this.v(y1), this.v(z1)];
    if (c.every((n, i) => n > a[i]!)) this.b.box(a, c, tex, extra);
    return this;
  }
  /** Solid outside, empty inside: what nobody sees costs nothing. */
  mass(m: Mass, y0: number, y1: number, tex: TextureRef): this { return this.box(m.x0, m.x1, y0, y1, m.z0, m.z1, tex, { hollow: this.v(1) }); }
  /** Band around the block that stands out `out` metres. */
  band(m: Mass, y0: number, y1: number, out: number, tex: TextureRef): this {
    this.box(m.x0 - out, m.x1 + out, y0, y1, m.z0 - out, m.z0 + 0.5, tex).box(m.x0 - out, m.x1 + out, y0, y1, m.z1 - 0.5, m.z1 + out, tex);
    return this.box(m.x0 - out, m.x0 + 0.5, y0, y1, m.z0, m.z1, tex).box(m.x1 - 0.5, m.x1 + out, y0, y1, m.z0, m.z1, tex);
  }
  face(m: Mass, side: Side): Fachada { return new Fachada(this, m, side); }
  /** White stones at the four corners, long and short. */
  quoins(m: Mass, y0: number, y1: number, tex: TextureRef, step = 0.5, long = 0.9): this {
    for (let y = y0, k = 0; y < y1 - 0.01; y += step, k++) {
      const a = k % 2 ? long : long * 0.6, o = this.size;
      for (const [x, sx] of [[m.x0, 1], [m.x1, -1]] as const) for (const [z, sz] of [[m.z0, 1], [m.z1, -1]] as const) {
        const X = [x - sx * o, x + sx * a].sort((p, q) => p - q), Z = [z - sz * o, z + sz * a].sort((p, q) => p - q);
        this.box(X[0]!, X[1]!, y, Math.min(y1, y + step), Z[0]!, Z[1]!, tex);
      }
    }
    return this;
  }
  /** Parapet with posts and balusters around a block. */
  parapet(m: Mass, y: number, h: number, every: number, tex: TextureRef, sides: readonly Side[] = ['front', 'back', 'right', 'left']): this {
    for (const s of sides) this.face(m, s).balustrade(0, this.face(m, s).width, y, h, every, tex);
    return this;
  }
  hip(m: Mass, y: number, rise: number, tex: TextureRef): this { this.b.roof('hip', [this.v(m.x0), this.v(m.z0)], [this.v(m.x1), this.v(m.z1)], this.v(y), this.v(rise), tex, { ridge: m.x1 - m.x0 >= m.z1 - m.z0 ? 'x' : 'z' }); return this; }
  ball(x: number, y: number, z: number, r: number, tex: TextureRef, ry = r): this { const s = this.size; this.b.ellipsoid([x / s, y / s, z / s], [r / s, ry / s, r / s], tex); return this; }
  disc(x: number, y: number, z: number, h: number, r: number, tex: TextureRef, r1 = r): this { const s = this.size; this.b.cylinder([x / s, this.v(y), z / s], Math.max(1, this.v(h)), r / s, tex, { radiusTop: r1 / s }); return this; }
  /** Small draped figure. */
  statue(x: number, y: number, z: number, h: number, tex: TextureRef): this { return this.disc(x, y, z, h * 0.72, h * 0.19, tex, h * 0.13).ball(x, y + h * 0.68, z, h * 0.17, tex).ball(x, y + h * 0.9, z, h * 0.1, tex); }
}

/** One wall: `u` runs from left to right seen from outside (0 = middle), `d` outwards. */
export class Fachada {
  readonly width: number;
  constructor(private readonly c: Casa, private readonly m: Mass, private readonly side: Side) { this.width = side === 'front' || side === 'back' ? m.x1 - m.x0 : m.z1 - m.z0; }
  box(u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, tex: TextureRef, extra: OpCommon = {}): this {
    const { m, c } = this, cx = (m.x0 + m.x1) / 2, cz = (m.z0 + m.z1) / 2;
    if (this.side === 'front') c.box(cx + u0, cx + u1, y0, y1, m.z1 + d0, m.z1 + d1, tex, extra);
    else if (this.side === 'back') c.box(cx - u1, cx - u0, y0, y1, m.z0 - d1, m.z0 - d0, tex, extra);
    else if (this.side === 'right') c.box(m.x1 + d0, m.x1 + d1, y0, y1, cz - u1, cz - u0, tex, extra);
    else c.box(m.x0 - d1, m.x0 - d0, y0, y1, cz + u0, cz + u1, tex, extra);
    return this;
  }
  carve(u0: number, u1: number, y0: number, y1: number, d0: number, d1: number): this { return this.box(u0, u1, y0, y1, d0, d1, 'stone', { mode: 'carve' }); }
  /** Rows of a shape with a round top. */
  private arched(u: number, y: number, w: number, h: number, round: boolean, put: (u0: number, u1: number, y0: number, y1: number) => void): void {
    const r = w / 2, s = this.c.size, straight = round ? Math.round((h - r) / s) * s : h;
    put(u - r, u + r, y, y + straight);
    if (!round) return;
    // equal rows join in one box
    const n = Math.round(r / s), half = (j: number): number => Math.round(Math.sqrt(Math.max(0, r * r - ((j + 0.5) * s) ** 2)) / s) * s;
    for (let j = 0; j < n;) { let k = j + 1; while (k < n && half(k) === half(j)) k++; if (half(j) > 0) put(u - half(j), u + half(j), y + straight + j * s, y + straight + k * s); j = k; }
  }
  opening(o: Opening): this {
    const s = this.c.size, f = o.frame ?? 0.35, deep = o.depth ?? 0.5, round = o.arch ?? true;
    if (f > 0) this.arched(o.u, o.y, o.w + f * 2, o.h + f, round, (a, b, y0, y1) => this.box(a, b, y0, y1, -s, s, o.frameTex ?? 'fl_branco'));
    this.arched(o.u, o.y, o.w, o.h, round, (a, b, y0, y1) => this.carve(a, b, y0, y1, -deep, s * 2));
    const fill = o.fill ?? 'fl_vidro';
    this.arched(o.u, o.y, o.w, o.h, round, (a, b, y0, y1) => this.box(a, b, y0, y1, -deep - s, -deep, fill));
    if (o.bars) {
      const spring = o.y + o.h - (round ? o.w / 2 : o.h * 0.3);
      this.box(o.u - s / 2, o.u + s / 2, o.y, o.y + o.h - s, -deep, -deep + s, o.bars).box(o.u - o.w / 2, o.u + o.w / 2, spring - s, spring, -deep, -deep + s, o.bars);
    }
    return this;
  }
  /** Passage through the whole wall. */
  passage(u: number, y: number, w: number, h: number, through: number, frame = 0.4, tex: TextureRef = 'fl_branco'): this {
    const s = this.c.size;
    if (frame > 0) this.arched(u, y, w + frame * 2, h + frame, true, (a, b, y0, y1) => this.box(a, b, y0, y1, -s, s, tex));
    this.arched(u, y, w, h, true, (a, b, y0, y1) => this.carve(a, b, y0, y1, -through, s * 2));
    return this;
  }
  /** Round window. */
  oculus(u: number, y: number, r: number, tex: TextureRef = 'fl_branco', fill: TextureRef = 'fl_vidro'): this {
    const s = this.c.size, disc = (q: number, d0: number, d1: number, t: TextureRef): void => { for (let j = -Math.round(q / s); j < Math.round(q / s); j++) { const h = Math.sqrt(Math.max(0, q * q - ((j + 0.5) * s) ** 2)); this.box(u - h, u + h, y + j * s, y + (j + 1) * s, d0, d1, t); } };
    disc(r + s, -s, s, tex); disc(r, 0, s, fill);
    return this;
  }
  awning(u: number, y: number, w: number, out: number, tex: TextureRef): this {
    const s = this.c.size, n = Math.max(1, Math.round(out / s));
    for (let i = 0; i < n; i++) this.box(u - w / 2, u + w / 2, y - (i + 1) * s * 0.75, y - i * s * 0.75 + s * 0.4, i * s, (i + 1) * s, tex);
    return this.box(u - w / 2, u + w / 2, y - n * s * 0.75 - s, y - n * s * 0.75 + s * 0.5, (n - 1) * s, n * s, tex);
  }
  /** Flat column from `y0` to `y1` with foot and head. */
  pilaster(u: number, y0: number, y1: number, w: number, out: number, tex: TextureRef): this {
    return this.box(u - w / 2, u + w / 2, y0, y1, 0, out, tex).box(u - w * 0.7, u + w * 0.7, y0, y0 + 0.5, 0, out + 0.2, tex).box(u - w * 0.7, u + w * 0.7, y1 - 0.5, y1, 0, out + 0.2, tex);
  }
  /** Rail with balusters, `d` = how far it stands from the wall line (negative = inwards). */
  balustrade(u: number, w: number, y: number, h: number, every: number, tex: TextureRef, d = 0, thick = 0.4): this {
    const s = this.c.size, n = Math.max(1, Math.round(w / every)), a = u - w / 2;
    this.box(a, a + w, y, y + s, d - thick, d, tex).box(a, a + w, y + h - s, y + h, d - thick, d, tex);
    for (let i = 0; i <= n; i++) { const p = Math.min(a + w - 0.25, Math.max(a + 0.25, a + (w * i) / n)); this.box(p - 0.25, p + 0.25, y, y + h + s, d - thick, d + (thick > 0.3 ? s : 0), tex); }
    for (let p = a + s * 2; p < a + w - s; p += s * 2) this.box(p, p + s, y + s, y + h - s, d - thick / 2 - s / 2, d - thick / 2 + s / 2, tex);
    return this;
  }
  /** Triangle on top of a wall. */
  pediment(u: number, w: number, y: number, h: number, tex: TextureRef, trim: TextureRef, deep = 1): this {
    const s = this.c.size, n = Math.round(h / s), out = s;
    for (let j = 0; j < n; j++) { const half = (w / 2) * (1 - (j + 0.5) / n), edge = Math.max(s * 2, (w / 2 / n) * 1.5); this.box(u - half, u + half, y + j * s, y + (j + 1) * s, -deep, 0, tex).box(u - half - s, u - half + edge, y + j * s, y + (j + 1) * s, -deep, out, trim).box(u + half - edge, u + half + s, y + j * s, y + (j + 1) * s, -deep, out, trim); }
    return this.box(u - w / 2 - s, u + w / 2 + s, y - s, y + s, -deep, out * 2, trim);
  }
}
/** Centres of `n` equal bays in a wall of width `w`. */
export const bays = (w: number, n: number): number[] => Array.from({ length: n }, (_, i) => -w / 2 + (w * (i + 0.5)) / n);
