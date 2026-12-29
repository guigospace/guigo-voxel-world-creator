import type { Vec3 } from '../../core/types.js';
import { ring, shaded, v3 } from '../shape.js';
import { along, at, type TreeKit } from './kit.js';

/** Curved ringed trunk with arching fronds and coconuts. */
export function palm(k: TreeKit): void {
  const { h, rng, reach } = k, r = h * 0.024, a0 = rng.next() * Math.PI * 2, lean = reach * rng.range(0.15, 0.32);
  const pts = [0, 0.25, 0.5, 0.75, 1].map((t) => v3(Math.cos(a0) * lean * (t ** 1.8 - 0.3), h * 0.84 * t, Math.sin(a0) * lean * (t ** 1.8 - 0.3)));
  k.trunk(pts, r * 1.25, r * 0.8);
  const top = at(pts, -1), n = rng.int(9, 11);
  for (const [i, a] of ring(rng, n, 0.35).entries()) {
    const upper = i % 2 === 0, len = (reach - Math.hypot(top[0], top[2])) * rng.range(0.84, 0.97), rise = h * (upper ? 0.15 : 0.06), drop = h * (upper ? 0.05 : 0.17);
    frond(k, top, a, len, rise, drop, shaded(k.leaves, upper ? 1.08 : 0.9));
  }
  k.b.part('coconuts');
  for (const a of ring(rng, 4)) k.b.ellipsoid(v3(top[0] + Math.cos(a) * (r + 1.5), top[1] - 2, top[2] + Math.sin(a) * (r + 1.5)), [1.6, 1.8, 1.6], '#6B4A2B');
}
/** Arched midrib with leaflets drooping on both sides. */
function frond(k: TreeKit, from: Vec3, a: number, len: number, rise: number, drop: number, tex: ReturnType<typeof shaded>): void {
  const steps = 7, spine: Vec3[] = [], c = Math.cos(a), s = Math.sin(a), half = k.h * 0.055;
  for (let i = 0; i <= steps; i++) { const t = i / steps; spine.push(v3(from[0] + c * len * t, from[1] + rise * Math.sin(t * Math.PI * 0.75) * 1.3 - drop * t * t * 1.4, from[2] + s * len * t)); }
  k.b.part('fronds').curve(spine, 1, 0.5, shaded(tex, 0.8));
  const side = (dir: number): void => {
    for (let i = 0; i < steps; i++) {
      const w = half * Math.sin(((i + 0.8) / (steps + 0.6)) * Math.PI) + 1, p = spine[i]!, q = spine[i + 1]!;
      for (let m = 0; m < 2; m++) {
        const f = m / 2, x = p[0] + (q[0] - p[0]) * f, y = p[1] + (q[1] - p[1]) * f, z = p[2] + (q[2] - p[2]) * f;
        k.b.line(v3(x, y, z), v3(x - s * dir * w + c * w * 0.6, y - w * 0.55, z + c * dir * w + s * w * 0.6), 0.7, 0.5, tex, { mode: 'fill' });
      }
    }
  };
  side(1); side(-1);
}

/** Emergent rainforest giant: buttress roots, bare trunk, umbrella crown, lianas. */
export function jungle(k: TreeKit): void {
  const { h, rng, reach } = k, r = h * 0.034;
  const trunk = k.trunk(k.wobbly(h * 0.74, h * 0.03, h * 0.006, 5), r, r * 0.7), top = at(trunk, -1);
  k.b.part('roots');
  for (const a of ring(rng, 6)) for (let i = 0; i < 4; i++) {
    const d = h * (0.05 + i * 0.022), up = h * (0.17 - i * 0.04);
    k.b.line(v3(0, up, 0), v3(Math.cos(a) * d * 1.25, 0, Math.sin(a) * d * 1.25), 0.9, 0.8, k.bark);
  }
  const tips: Vec3[] = [];
  for (const a of ring(rng, 6)) {
    const tip = k.limb(along(trunk, rng.range(0.82, 1)), a, reach * rng.range(0.55, 0.7), h * rng.range(0.07, 0.15), r * 0.5, 0.9);
    tips.push(tip);
    k.blob(tip, h * rng.range(0.12, 0.15), h * rng.range(0.055, 0.075), { shade: rng.range(0.88, 0.98) });
  }
  k.blob(v3(top[0], h * 0.87, top[2]), h * 0.2, h * 0.08);
  k.blob(v3(top[0] + rng.range(-3, 3), h * 0.94, top[2]), h * 0.12, h * 0.05, { shade: 1.06 });
  // a lower tuft half way up breaks the bare trunk
  const low = along(trunk, rng.range(0.5, 0.62));
  k.blob(k.limb(low, rng.next() * 6.28, h * 0.12, h * 0.05, r * 0.3), h * 0.065, h * 0.045, { shade: 0.9 });
  k.b.part('vines');
  for (const tip of tips) for (let i = 0; i < 2; i++) {
    const x = tip[0] * rng.range(0.6, 1), z = tip[2] * rng.range(0.6, 1), c = v3(x, tip[1], z), len = Math.round(h * rng.range(0.15, 0.5));
    k.b.box([c[0], Math.max(2, c[1] - len), c[2]], [c[0] + 1, c[1], c[2] + 1], shaded(k.leaves, 0.8), { mode: 'fill' });
  }
}

/** Savanna tree: leaning forked trunk under wide flat parasols. */
export function acacia(k: TreeKit): void {
  const { h, rng, reach } = k, r = h * 0.036, n = rng.int(3, 4);
  const trunk = k.trunk(k.wobbly(h * 0.36, h * 0.09, h * 0.01, 3), r, r * 0.8), fork = at(trunk, -1);
  k.roots(4, h * 0.1, r * 0.6, h * 0.03);
  for (const [i, a] of ring(rng, n, 0.4).entries()) {
    const y = h * (0.88 - (i % 3) * 0.1), tip = k.limb(fork, a, reach * rng.range(0.42, 0.52), y - fork[1], r * 0.65, 1);
    for (const da of [-0.5, 0.5]) k.limb(along([fork, tip], 0.6), a + da, reach * 0.3, (y - fork[1]) * 0.4, 1.1, 0.6);
    k.blob(tip, reach * rng.range(0.42, 0.5), h * 0.052, { noise: 0.4, shade: 1.03 - 0.05 * (i % 3) });
    k.blob(v3(tip[0] * 0.9, tip[1] + h * 0.045, tip[2] * 0.9), reach * 0.27, h * 0.04, { noise: 0.4 });
  }
}

/** Swollen trunk with a sparse crown of stubby branches. */
export function baobab(k: TreeKit): void {
  const { h, rng, reach } = k, r = h * 0.12;
  k.b.part('trunk').cylinder([0, 0, 0], Math.round(h * 0.62), Math.round(r * 1.15), k.bark, { radiusTop: Math.round(r * 0.72) });
  k.b.ellipsoid(v3(0, h * 0.24, 0), [Math.round(r * 1.2), Math.round(h * 0.42), Math.round(r * 1.2)], k.bark, { noise: 0.15, noiseSeed: rng.int(1, 999) });
  k.roots(8, h * 0.24, r * 0.3, h * 0.07);
  const top = v3(0, h * 0.6, 0);
  for (const a of ring(rng, 8)) {
    const start = v3(Math.cos(a) * r * 0.45, top[1], Math.sin(a) * r * 0.45), elbow = k.limb(start, a, reach * rng.range(0.3, 0.42), h * rng.range(0.06, 0.16), r * 0.27, 1.4, -h * 0.02);
    for (const da of [-0.55, 0.45]) {
      const tip = k.limb(elbow, a + da, reach * rng.range(0.18, 0.32), h * rng.range(0.06, 0.13), 1.3, 0.6);
      k.blob(tip, h * rng.range(0.065, 0.09), h * 0.042, { noise: 0.6, shade: rng.range(0.92, 1.05) });
    }
  }
  k.blob(v3(0, h * 0.9, 0), h * 0.1, h * 0.05, { noise: 0.6 });
  k.limb(top, 0, 0, h * 0.28, r * 0.25);
}
