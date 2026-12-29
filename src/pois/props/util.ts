import type { BlueprintBuilder } from './prop-builder.js';
import type { Rng } from '../../core/rng.js';
import type { TextureRef, Vec2, Vec3 } from '../../core/types.js';

/** Things that fill crates, barrels, carts and stalls. */
export const GOODS = ['apples', 'vegetables', 'bread', 'fish', 'cloth', 'pottery', 'potions', 'ore', 'gold', 'grain'] as const;
export type Goods = (typeof GOODS)[number];
const GOODS_COLORS: Record<Goods, readonly TextureRef[]> = {
  apples: ['#B8322A', '#C94A2F', '#A3281F', '#8FAE3A'], vegetables: ['#D9772B', '#5E9A3A', '#7FB04A', '#8A4E8F', '#C9B23A'],
  bread: ['#C58B45', '#D39B55', '#B47A38'], fish: ['#8FA3B0', '#A9BBC6', '#7A919F'], cloth: ['cloth_red', 'cloth_blue', 'cloth_yellow', 'cloth_green', 'cloth_purple'],
  pottery: ['#B5673A', '#C98A5A', '#8E4A2A', '#5D7F95'], potions: ['#D0405A', '#4FA8D8', '#5FBF6A', '#A05FE0'], ore: ['iron_ore', 'coal_ore', 'stone'],
  gold: ['gold', '#F4CC5A'], grain: ['wheat', 'hay'],
};

/** Covers a rectangle ([x0, z0] to [x1, z1], voxels) with goods standing on height `y`. `mound` raises the middle. */
export function pile(b: BlueprintBuilder, rng: Rng, kind: Goods, from: Vec2, to: Vec2, y: number, mound = 0): void {
  const tex = GOODS_COLORS[kind], [x0, z0] = from, [x1, z1] = to, cx = (x0 + x1 - 1) / 2, cz = (z0 + z1 - 1) / 2;
  if (kind === 'grain') { b.ellipsoid([cx, y - 1, cz], [(x1 - x0) / 2, 2.5 + mound, (z1 - z0) / 2], 'wheat'); return; }
  if (mound) b.ellipsoid([cx, y - 1, cz], [Math.max(1, (x1 - x0) / 2 - 1), mound + 0.5, Math.max(1, (z1 - z0) / 2 - 1)], tex[0]!);
  const sx = kind === 'bread' ? 5 : kind === 'fish' ? 3 : kind === 'cloth' ? 5 : 4, sz = kind === 'fish' ? 8 : kind === 'cloth' ? 9 : 4;
  const nx = Math.max(1, Math.floor((x1 - x0) / sx)), nz = Math.max(1, Math.floor((z1 - z0) / sz));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const x = Math.round(x0 + ((i + 0.5) * (x1 - x0)) / nx - 0.5), z = Math.round(z0 + ((k + 0.5) * (z1 - z0)) / nz - 0.5);
    const e = Math.min(1, Math.hypot((x - cx) / Math.max(1, (x1 - x0) / 2), (z - cz) / Math.max(1, (z1 - z0) / 2)));
    const h = y + Math.round(mound * Math.sqrt(1 - e * e)), t = rng.pick(tex);
    if (kind === 'fish') { b.ellipsoid([x, h, z], [1.2, 1.2, 3], t).box([x, h, z - 4], [x + 1, h + 1, z - 2], t); }
    else if (kind === 'cloth') b.cylinder([x, h + 1, z - 3], 7, 1.6, t, { axis: 'z' });
    else if (kind === 'potions') b.box([x - 1, h, z - 1], [x + 2, h + 2, z + 2], t, { glow: true }).box([x, h + 2, z], [x + 1, h + 4, z + 1], '#CFE3E8');
    else if (kind === 'pottery') b.cylinder([x, h, z], 3, 1.2, t, { radiusTop: 1.6 }).box([x, h + 3, z], [x + 1, h + 5, z + 1], t);
    else if (kind === 'bread') b.ellipsoid([x, h, z], [2.2, 1.6, 1.5], t);
    else b.ellipsoid([x, h + 0.4, z], [1.6, 1.6, 1.6], t);
  }
}

/** Spoked wheel. `axis` x = upright, rolling along z; y = lying on the ground; z = upright, rolling along x. */
export function wheel(b: BlueprintBuilder, c: Vec3, r: number, axis: 'x' | 'y' | 'z', tex: TextureRef = 'dark_oak_beam', thick = 1): void {
  b.cylinder(c, thick, r, tex, { axis, hollow: r > 8 ? 2 : 1.2 });
  const at = (u: number, w: number): Vec3 => (axis === 'x' ? [c[0], c[1] + w, c[2] + u] : axis === 'y' ? [c[0] + u, c[1], c[2] + w] : [c[0] + u, c[1] + w, c[2]]);
  const k = Math.round((r - 1) * 0.7);
  for (const [u, w] of [[r - 1, 0], [0, r - 1], [k, k], [k, -k]] as const) b.line(at(u, w), at(-u, -w), 0.4, 0.4, 'oak_beam');
  b.cylinder(c, thick, Math.max(1, r * 0.22), 'iron', { axis });
}

/** Rectangle [u0, w0]..[u1, w1] turned by `degrees` around `pivot`, as polygon points for `extrude`. */
export function tilted(u0: number, w0: number, u1: number, w1: number, degrees: number, pivot: Vec2 = [0, 0]): Vec2[] {
  const a = (degrees * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return ([[u0, w0], [u1, w0], [u1, w1], [u0, w1]] as Vec2[]).map(([u, w]) => {
    const du = u - pivot[0], dw = w - pivot[1];
    return [round2(pivot[0] + du * c - dw * s), round2(pivot[1] + du * s + dw * c)];
  });
}
export const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Loose stones on the ground around the origin. */
export function rubble(b: BlueprintBuilder, rng: Rng, count: number, spreadX: number, spreadZ: number, size: number, tex: TextureRef): void {
  for (let i = 0; i < count; i++) {
    const s = Math.max(1, Math.round(size * rng.range(0.5, 1.2))), x = Math.round(rng.range(-spreadX, spreadX - s)), z = Math.round(rng.range(-spreadZ, spreadZ - s));
    b.box([x, 0, z], [x + s, Math.max(1, Math.round(s * rng.range(0.4, 0.9))), z + Math.max(1, Math.round(s * rng.range(0.6, 1)))], tex);
  }
}

/** Layered flame, always unlit: `h` is the total height. */
export function flame(b: BlueprintBuilder, c: Vec3, r: number, h: number): void {
  const g = { glow: true };
  b.cylinder(c, Math.max(2, Math.round(h * 0.6)), r, '#E8501C', { radiusTop: r * 0.45, ...g });
  b.cylinder([c[0], c[1] + Math.round(h * 0.25), c[2]], Math.max(2, Math.round(h * 0.55)), r * 0.7, '#FF8A24', { radiusTop: 0.6, ...g });
  b.cylinder([c[0], c[1] + Math.round(h * 0.5), c[2]], Math.max(1, Math.round(h * 0.5)), r * 0.4, '#FFD05A', { radiusTop: 0.4, ...g });
}

/** Half ring (barrel vault) as polygon points for `extrude`: outer radius `r`, `thick` voxels thick, springing at height `y`. */
export function vault(cx: number, y: number, r: number, thick: number, rise = r): Vec2[] {
  const out: Vec2[] = [], inner: Vec2[] = [], n = 12;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * i) / n, c = Math.cos(a), s = Math.sin(a);
    out.push([round2(cx + c * r), round2(y + s * rise)]);
    inner.unshift([round2(cx + c * (r - thick)), round2(y + s * (rise - thick))]);
  }
  return [...out, ...inner];
}
