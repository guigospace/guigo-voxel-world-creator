import type { Vec3 } from '../../core/types.js';
import { dec, ring, shaded, v3 } from '../shape.js';
import { along, at, type TreeKit } from './kit.js';

/** Conifer: tiers of drooping boughs around a straight trunk. */
export function pine(k: TreeKit): void {
  const { h, rng, reach } = k, r = h * 0.026, y0 = h * 0.13, top = h * 0.9;
  k.trunk([v3(0, 0, 0), v3(0, h * 0.45, 0), v3(0, h * 0.75, 0)], r, 0.5);
  k.roots(5, h * 0.09, r * 0.6, h * 0.025);
  let y = y0;
  while (y < top) {
    const t = (y - y0) / (top - y0), rad = (reach - 1) * (1 - 0.86 * t) * rng.range(0.88, 1), ch = Math.round(rad * 0.75 + 4);
    // inner cone closes the tier, boughs give the ragged star outline
    k.b.part('needles').cylinder(v3(0, y, 0), ch, dec(rad * 0.68), shaded(k.leaves, 0.84), { radiusTop: 0.8, mode: 'fill' });
    const n = Math.max(6, Math.round(rad * 0.62));
    for (const [i, a] of ring(rng, n, 0.6).entries()) {
      const l = rad * rng.range(0.84, 1), at3 = (d: number, up: number): Vec3 => v3(Math.cos(a) * d, y + up, Math.sin(a) * d), rise = ch * 0.34, thick = dec(Math.max(1, rad * 0.12));
      const bough = (up: number): Vec3[] => [at3(0, ch * 0.72 + up), at3(l * 0.55, rise + up), at3(l, rise - rad * 0.24 + up)];
      k.b.part('needles').curve(bough(0), thick, 0.7, shaded(k.leaves, rng.pick([0.94, 1.04, 1.16])), { mode: 'fill' });
      if (k.snowy && i % 4 !== 3) k.b.part('snow').curve(bough(1), dec(thick * 0.85), 0.6, 'snow', { mode: 'fill' });
    }
    y += Math.max(4, rad * 0.42);
  }
  k.b.part('needles').cylinder(v3(0, h * 0.86, 0), Math.round(h * 0.14), dec(Math.max(1.5, reach * 0.13)), k.snowy ? 'snow' : k.leaves, { radiusTop: 0.5 });
}

/** Dense flame-shaped column (Mediterranean avenues, graveyards). */
export function cypress(k: TreeKit): void {
  const { h, rng, reach } = k, r = h * 0.022, w = reach * 0.76;
  k.trunk([v3(0, 0, 0), v3(0, h * 0.4, 0)], r, r);
  k.roots(4, h * 0.05, r * 0.6, 2);
  const steps = 7;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1), wide = w * Math.sin(Math.PI * (0.2 + 0.74 * t)) ** 0.8;
    k.blob(v3(rng.range(-0.1, 0.1) * w, h * (0.17 + 0.74 * t), rng.range(-0.1, 0.1) * w), wide, h * 0.105, { shade: 0.9 + 0.14 * t, noise: 0.35 });
  }
}

/** Bare, broken, crooked: swamps, haunted woods, battlefields. */
export function dead(k: TreeKit): void {
  const { h, rng, reach } = k, r = h * 0.042;
  const trunk = k.trunk(k.wobbly(h * 0.68, h * 0.12, h * 0.025, 5), r, r * 0.45);
  k.roots(6, h * 0.19, r * 0.6, h * 0.05);
  const branch = (from: Vec3, a: number, len: number, radius: number, depth: number): void => {
    const tip = k.limb(from, a, len * rng.range(0.6, 0.85), len * rng.range(0.4, 0.85), radius, Math.max(0.5, radius * 0.45));
    if (depth) for (const da of [-1, 1]) if (rng.chance(0.88)) branch(along([from, tip], rng.range(0.55, 1)), a + da * rng.range(0.4, 0.95), len * rng.range(0.5, 0.68), Math.max(0.6, radius * 0.5), depth - 1);
  };
  const n = rng.int(5, 6);
  for (const [i, a] of ring(rng, n, 0.8).entries()) branch(along(trunk, 0.42 + (0.58 * i) / (n - 1)), a, Math.min(reach, h * (0.42 - 0.03 * i)), r * 0.45, 2);
  // snapped top: a few splinters
  const top = at(trunk, -1);
  k.b.part('splinters');
  for (const a of ring(rng, 3)) k.b.line(top, v3(top[0] + Math.cos(a) * r * 0.5, top[1] + h * rng.range(0.04, 0.1), top[2] + Math.sin(a) * r * 0.5), 0.8, 0.5, shaded(k.bark, 1.12));
  // knot hole facing the front
  const hole = along(trunk, 0.4);
  k.b.part('hollow').ellipsoid(v3(hole[0], hole[1], hole[2] + r), [dec(r * 0.45), dec(r * 0.8), dec(r * 0.6)], '#241C16', { mode: 'paint' });
}
