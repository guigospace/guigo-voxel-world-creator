import type { BufferGeometry } from 'three';
import { rotate2, type Transform } from '../core/math.js';
import type { Vec3 } from '../core/types.js';

export interface RasterItem { geometry: BufferGeometry; transform: Transform; alpha?: number }
export interface Camera {
  /** Degrees around Y: 0 looks at the front (+Z side), 45 shows front and right side. */
  azimuth: number;
  /** Degrees above the horizon. */
  elevation: number;
  target: Vec3;
  /** Visible height in metres (orthographic). */
  span: number;
}
export interface RasterOptions { width: number; height: number; camera: Camera; cutY?: number; background?: Vec3; shadows?: boolean }

interface View { right: Vec3; up: Vec3; dir: Vec3 }
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** `dir` points from the target to the camera. */
export function viewBasis(azimuth: number, elevation: number): View {
  const a = (azimuth * Math.PI) / 180, e = (elevation * Math.PI) / 180;
  return { right: [Math.cos(a), 0, -Math.sin(a)], up: [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)], dir: [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)] };
}
const toByte = (v: number): number => Math.round(255 * Math.pow(Math.min(1, Math.max(0, v)), 1 / 2.2));

/** Orthographic software renderer with sun, sky light and shadows. */
export function rasterize(items: readonly RasterItem[], o: RasterOptions): Uint8Array {
  const { width: W, height: H, camera } = o, cut = o.cutY ?? Infinity;
  const view = viewBasis(camera.azimuth, camera.elevation), scale = H / camera.span;
  const sun = viewBasis(camera.azimuth - 55, 50), S = o.shadows === false ? 0 : 1400;
  const depth = new Float32Array(W * H).fill(-Infinity), shadow = new Float32Array(S * S).fill(-Infinity);
  const color = new Float32Array(W * H * 3), pos = new Float32Array(S ? W * H * 3 : 0), sunK = new Float32Array(W * H), water: RasterItem[] = [];
  const tc: Vec3 = [dot(camera.target, view.right), dot(camera.target, view.up), 0];
  // the shadow map covers a region around the visible area
  const reach = camera.span * Math.max(1, W / H) * 1.25, sc = S / reach, st: Vec3 = [dot(camera.target, sun.right), dot(camera.target, sun.up), 0];

  const draw = (item: RasterItem, toSun: boolean, blendAlpha: number): void => {
    const g = item.geometry, P = g.getAttribute('position'), N = g.getAttribute('normal'), C = g.getAttribute('color'), I = g.getIndex();
    if (!P || !I) return;
    const pa = P.array as Float32Array, na = N.array as Float32Array, ca = C.array as Float32Array, ia = I.array, t = item.transform;
    const V = toSun ? sun : view, k = toSun ? sc : scale, cx = toSun ? st[0] : tc[0], cy = toSun ? st[1] : tc[1], w = toSun ? S : W, h = toSun ? S : H, Z = toSun ? shadow : depth;
    const n = pa.length / 3, sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), world = new Float32Array(n * 3);
    const [c0, s0] = rotate2(1, 0, t.rotation), [c1, s1] = rotate2(0, 1, t.rotation);
    for (let i = 0; i < n; i++) {
      const lx = pa[i * 3]! * t.scale, lz = pa[i * 3 + 2]! * t.scale;
      const x = lx * c0 + lz * c1 + t.position[0], y = pa[i * 3 + 1]! * t.scale + t.position[1], z = lx * s0 + lz * s1 + t.position[2];
      world[i * 3] = x; world[i * 3 + 1] = y; world[i * 3 + 2] = z;
      sx[i] = (x * V.right[0] + y * V.right[1] + z * V.right[2] - cx) * k + w / 2;
      sy[i] = h / 2 - (x * V.up[0] + y * V.up[1] + z * V.up[2] - cy) * k;
      sz[i] = x * V.dir[0] + y * V.dir[1] + z * V.dir[2];
    }
    const glowStart = g.groups[1]?.start ?? Infinity;
    for (let f = 0; f < ia.length; f += 3) {
      const a = ia[f]!, b = ia[f + 1]!, c = ia[f + 2]!;
      const nx = na[a * 3]! * c0 + na[a * 3 + 2]! * c1, ny = na[a * 3 + 1]!, nz = na[a * 3]! * s0 + na[a * 3 + 2]! * s1;
      const open = cut !== Infinity;
      if (!open && nx * V.dir[0] + ny * V.dir[1] + nz * V.dir[2] <= 0) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(sx[a]!, sx[b]!, sx[c]!) - 0.5)), x1 = Math.min(w - 1, Math.floor(Math.max(sx[a]!, sx[b]!, sx[c]!) - 0.5));
      const y0 = Math.max(0, Math.ceil(Math.min(sy[a]!, sy[b]!, sy[c]!) - 0.5)), y1 = Math.min(h - 1, Math.floor(Math.max(sy[a]!, sy[b]!, sy[c]!) - 0.5));
      if (x0 > x1 || y0 > y1) continue;
      const area = (sx[b]! - sx[a]!) * (sy[c]! - sy[a]!) - (sx[c]! - sx[a]!) * (sy[b]! - sy[a]!);
      if (Math.abs(area) < 1e-9) continue;
      const glow = f >= glowStart, direct = glow ? 0 : Math.max(0, nx * sun.dir[0] + ny * sun.dir[1] + nz * sun.dir[2]);
      const ambient = glow ? 1.15 : 0.3 + 0.16 * (ny * 0.5 + 0.5) + 0.04 * Math.abs(nx);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const u = ((sx[c]! - px) * (sy[a]! - py) - (sx[a]! - px) * (sy[c]! - py)) / area, v = ((sx[a]! - px) * (sy[b]! - py) - (sx[b]! - px) * (sy[a]! - py)) / area, q = 1 - u - v;
        if (u < -1e-6 || v < -1e-6 || q < -1e-6) continue;
        const z = q * sz[a]! + u * sz[b]! + v * sz[c]!, i = y * w + x;
        if (z <= Z[i]!) continue;
        const wy = q * world[a * 3 + 1]! + u * world[b * 3 + 1]! + v * world[c * 3 + 1]!;
        if (wy > cut) continue;
        if (blendAlpha < 1) {
          for (let e = 0; e < 3; e++) color[i * 3 + e] = color[i * 3 + e]! * (1 - blendAlpha) + ca[a * 3 + e]! * (ambient + direct) * blendAlpha;
          continue;
        }
        Z[i] = z;
        if (toSun) continue;
        for (let e = 0; e < 3; e++) color[i * 3 + e] = ca[a * 3 + e]! * ambient;
        sunK[i] = direct / ambient;
        if (S) { pos[i * 3] = q * world[a * 3]! + u * world[b * 3]! + v * world[c * 3]! + nx * 0.03; pos[i * 3 + 1] = wy + ny * 0.03; pos[i * 3 + 2] = q * world[a * 3 + 2]! + u * world[b * 3 + 2]! + v * world[c * 3 + 2]! + nz * 0.03; }
      }
    }
  };
  for (const it of items) { if (it.alpha !== undefined && it.alpha < 1) { water.push(it); continue; } if (S) draw(it, true, 1); draw(it, false, 1); }
  const bias = reach / Math.max(1, S) * 1.6;
  for (let i = 0; i < W * H; i++) {
    if (depth[i] === -Infinity || !sunK[i]) continue;
    let lit = 1;
    if (S) {
      const p: Vec3 = [pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!], x = Math.floor((dot(p, sun.right) - st[0]) * sc + S / 2), y = Math.floor(S / 2 - (dot(p, sun.up) - st[1]) * sc);
      if (x >= 0 && y >= 0 && x < S && y < S && shadow[y * S + x]! > dot(p, sun.dir) + bias) lit = 0;
    }
    const k = 1 + sunK[i]! * lit;
    color[i * 3]! *= k; color[i * 3 + 1]! *= k; color[i * 3 + 2]! *= k;
  }
  for (const it of water) draw(it, false, it.alpha!);
  const bg = o.background ?? [0.62, 0.74, 0.86], out = new Uint8Array(W * H * 3);
  for (let i = 0; i < W * H; i++) for (let e = 0; e < 3; e++) out[i * 3 + e] = depth[i] === -Infinity && !color[i * 3 + e] ? toByte(Math.pow(bg[e]!, 2.2)) : toByte(color[i * 3 + e]!);
  return out;
}
