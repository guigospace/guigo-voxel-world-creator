import { ring, v3 } from '../shape.js';
import { along, at, type TreeKit } from './kit.js';

/** Broad dome on a short thick trunk that opens into heavy limbs. */
export function oak(k: TreeKit): void {
  const { h, rng, reach } = k, r = h * 0.05;
  const trunk = k.trunk(k.wobbly(h * 0.5, h * 0.04, h * 0.012), r, r * 0.7);
  k.roots(rng.int(5, 7), h * 0.17, r * 0.65, h * 0.05);
  const n = rng.int(5, 6);
  for (const a of ring(rng, n)) {
    const from = along(trunk, rng.range(0.55, 0.95)), tip = k.limb(from, a, reach * rng.range(0.5, 0.68), h * rng.range(0.08, 0.24), r * 0.5, 0.9);
    k.blob(tip, h * rng.range(0.15, 0.2), h * rng.range(0.1, 0.135), { shade: rng.range(0.86, 0.96) });
  }
  const top = at(trunk, -1);
  for (const a of ring(rng, 3)) k.blob(v3(top[0] + Math.cos(a) * h * 0.13, h * rng.range(0.72, 0.8), top[2] + Math.sin(a) * h * 0.13), h * rng.range(0.17, 0.2), h * 0.125);
  k.blob(v3(top[0], h * 0.87, top[2]), h * 0.15, h * 0.105, { shade: 1.05 });
}

/** Slender white trunks and an airy, tall crown made of small leaf tufts. */
export function birch(k: TreeKit): void {
  const { h, rng, reach } = k, stems = rng.weighted([[1, 3], [2, 2], [3, 1]]);
  const angles = ring(rng, stems, 0.3);
  for (let s = 0; s < stems; s++) {
    const spread = stems > 1 ? h * 0.09 : 0, tall = h * (s ? rng.range(0.72, 0.86) : 0.97), a = angles[s]!, r = h * 0.021;
    const x = Math.cos(a) * spread * 0.35, z = Math.sin(a) * spread * 0.35;
    const pts = [0, 0.33, 0.66, 1].map((t) => v3(x + Math.cos(a) * spread * t * 1.4 + rng.range(-1, 1) * h * 0.008, (tall - h * 0.08) * t, z + Math.sin(a) * spread * t * 1.4));
    k.trunk(pts, r, 0.7, s ? `trunk-${s + 1}` : 'trunk');
    const tufts = stems > 1 ? 8 : 13;
    for (let i = 0; i < tufts; i++) {
      const t = 0.42 + (0.55 * i) / (tufts - 1), from = along(pts, t), wide = Math.sin(Math.min(1, (t - 0.3) / 0.62) * Math.PI * 0.82);
      const tip = k.limb(from, i * 2.4 + a, reach * 0.62 * wide, h * 0.05, 0.9, 0.5);
      k.blob(tip, h * (0.045 + 0.05 * wide), h * rng.range(0.04, 0.062), { shade: 0.9 + 0.18 * t, noise: 0.95 });
    }
    k.blob(v3(at(pts, -1)[0], tall - h * 0.05, at(pts, -1)[2]), h * 0.055, h * 0.075, { noise: 0.6 });
  }
  k.roots(4, h * 0.07, h * 0.014, 2);
}

/** Maple-like egg-shaped crown in several warm tones, forked trunk and fallen leaves. */
export function autumn(k: TreeKit): void {
  const { h, rng, reach } = k, r = h * 0.036, main = rng.pick(['canopy_autumn', 'canopy_red', 'canopy_gold']);
  // one dominant tone per tree, so a forest gets mixed colours
  const tones = k.leaves === 'canopy_autumn' ? [main, main, main, main, 'canopy_autumn', main === 'canopy_gold' ? 'canopy_autumn' : 'canopy_gold'] : [k.leaves];
  const trunk = k.trunk(k.wobbly(h * 0.34, h * 0.03, h * 0.01, 3), r, r * 0.85), fork = at(trunk, -1);
  k.roots(5, h * 0.12, r * 0.6, h * 0.035);
  for (const a of ring(rng, 3)) k.limb(fork, a, reach * 0.4, h * rng.range(0.3, 0.42), r * 0.65, 1);
  const layers: [number, number, number, number][] = [[0.42, 0.52, 5, 0.12], [0.58, 0.6, 5, 0.135], [0.73, 0.42, 4, 0.12]];
  for (const [y, d, n, size] of layers) for (const a of ring(rng, n)) {
    const size2 = size * rng.range(0.9, 1.15), p = v3(fork[0] + Math.cos(a) * reach * d, h * (y + rng.range(-0.03, 0.03)), fork[2] + Math.sin(a) * reach * d);
    k.limb(v3(fork[0], h * Math.max(0.33, y - 0.1), fork[2]), a, reach * d * 0.9, h * 0.08, 1, 0.6);
    k.blob(p, h * size2, h * size2 * 0.95, { tex: rng.pick(tones), shade: rng.range(0.9, 1.04) });
  }
  k.blob(v3(fork[0], h * 0.64, fork[2]), h * 0.17, h * 0.2, { tex: tones[0]!, shade: 0.88 });
  k.blob(v3(fork[0], h * 0.88, fork[2]), h * 0.1, h * 0.105, { tex: rng.pick(tones), shade: 1.05 });
  k.litter(Math.round(h * 0.9), reach * 0.9, tones);
}

/** Low twisting trunk carrying flat horizontal clouds of blossom. */
export function cherry(k: TreeKit): void {
  const { h, rng, reach } = k, r = h * 0.042, a0 = rng.next() * Math.PI * 2, s = h * 0.09;
  const trunk = k.trunk([v3(0, 0, 0), v3(Math.cos(a0) * s, h * 0.13, Math.sin(a0) * s), v3(Math.cos(a0) * s * 0.5, h * 0.27, Math.sin(a0) * s * 0.5), v3(-Math.cos(a0) * s * 0.7, h * 0.42, -Math.sin(a0) * s * 0.7)], r, r * 0.6);
  k.roots(5, h * 0.15, r * 0.6, h * 0.04);
  const n = rng.int(5, 6);
  for (const [i, a] of ring(rng, n).entries()) {
    const low = i % 2 === 0, from = along(trunk, low ? 0.62 : 0.98);
    const elbow = k.limb(from, a, reach * (low ? 0.42 : 0.3), h * (low ? 0.08 : 0.2), r * 0.45, 1.1, -h * 0.03);
    const tip = k.limb(elbow, a + rng.range(-0.6, 0.6), reach * 0.3, h * rng.range(0.05, 0.12), 1.1, 0.7);
    k.blob(v3(tip[0], tip[1] + h * 0.02, tip[2]), h * rng.range(0.17, 0.21), h * rng.range(0.07, 0.09), { shade: rng.range(0.93, 1), noise: 0.6 });
    if (!low) k.blob(v3(elbow[0], elbow[1] + h * 0.05, elbow[2]), h * 0.13, h * 0.065, { shade: 0.95, noise: 0.6 });
  }
  const top = at(trunk, -1);
  k.limb(top, a0, h * 0.06, h * 0.38, r * 0.45, 0.8);
  k.blob(v3(top[0], h * 0.8, top[2]), h * 0.23, h * 0.085, { noise: 0.6 });
  k.blob(v3(top[0] + Math.cos(a0) * h * 0.06, h * 0.91, top[2] + Math.sin(a0) * h * 0.06), h * 0.13, h * 0.07, { shade: 1.04, noise: 0.6 });
  k.litter(Math.round(h * 1.1), reach, [k.leaves]);
}

/** Domed crown with long curtains of hanging twigs. */
export function willow(k: TreeKit): void {
  const { h, rng, reach } = k, r = h * 0.055;
  const trunk = k.trunk(k.wobbly(h * 0.52, h * 0.07, h * 0.015), r, r * 0.65);
  k.roots(6, h * 0.17, r * 0.6, h * 0.05);
  const top = at(trunk, -1);
  for (const a of ring(rng, 6)) {
    const tip = k.limb(along(trunk, rng.range(0.7, 1)), a, reach * 0.52, h * rng.range(0.16, 0.26), r * 0.45, 0.9);
    k.blob(v3(tip[0], Math.min(tip[1], h * 0.74), tip[2]), h * 0.17, h * 0.12, { shade: 0.95 });
  }
  k.blob(v3(top[0], h * 0.82, top[2]), h * 0.23, h * 0.145, { shade: 1.04 });
  // curtains: flat strips hanging from the crown, longest on the outside
  k.b.part('curtains');
  const strips = Math.round((40 + h * 0.6) * k.fullness);
  for (const [i, a] of ring(rng, strips, 0.9).entries()) {
    const d = reach * (i % 3 === 0 ? rng.range(0.45, 0.65) : rng.range(0.72, 0.93)), x = Math.cos(a) * d, z = Math.sin(a) * d;
    const y1 = h * (0.72 - 0.2 * (d / reach) ** 2), y0 = h * (i % 3 === 0 ? rng.range(0.24, 0.4) : rng.range(0.07, 0.3));
    const w = rng.int(1, 3), alongX = Math.abs(Math.sin(a)) > 0.7;
    const c = v3(x, y0, z), tex = { id: typeof k.leaves === 'string' ? k.leaves : k.leaves.id, shade: rng.pick([0.86, 0.95, 1.04]) };
    k.b.box(c, v3(c[0] + (alongX ? w : 1), y1, c[2] + (alongX ? 1 : w)), tex, { mode: 'fill' });
    k.b.box(v3(c[0], c[1] - h * 0.05, c[2]), v3(c[0] + 1, c[1], c[2] + 1), tex, { mode: 'fill' });
  }
}
