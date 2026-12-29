import { clamp } from '../../core/math.js';
import { Noise2, Rng } from '../../core/rng.js';
import type { MapFormat } from './types.js';

/** Rounded-square distance from the map centre: 1 at the middle of each side. */
export const rimDistance = (a: number, b: number): number => Math.pow(a ** 4 + b ** 4, 0.25);

interface Blob { a: number; b: number; r: number }

function blobs(format: MapFormat, rng: Rng): Blob[] {
  const out: Blob[] = [];
  if (format === 'continents') {
    const count = rng.int(2, 4), start = rng.range(0, Math.PI * 2);
    for (let k = 0; k < count; k++) {
      const t = start + (k * Math.PI * 2) / count + rng.range(-0.22, 0.22), R = count === 2 ? 0.45 : rng.range(0.5, 0.56);
      out.push({ a: Math.cos(t) * R, b: Math.sin(t) * R, r: count === 2 ? rng.range(0.62, 0.72) : rng.range(0.5, 0.62) });
    }
  } else if (format === 'archipelago') {
    for (let tries = 0; tries < 400 && out.length < 11; tries++) {
      const c = { a: rng.range(-0.72, 0.72), b: rng.range(-0.72, 0.72), r: out.length < 3 ? rng.range(0.27, 0.34) : rng.range(0.13, 0.23) };
      if (out.every((o) => Math.hypot(o.a - c.a, o.b - c.b) > (o.r + c.r) * 1.02)) out.push(c);
    }
  }
  return out;
}

/** Continuous land value: positive on land, negative at sea, near 0 on the coast. Coordinates in 0..1. */
export function landFunction(format: MapFormat, seed: number): (u: number, v: number) => number {
  const rng = new Rng(seed).fork('land'), warp = new Noise2(rng.childSeed()), detail = new Noise2(rng.childSeed());
  const shapes = blobs(format, rng), t = rng.range(0, Math.PI * 2), R = rng.range(0, 0.16);
  const lake = { a: Math.cos(t) * R, b: Math.sin(t) * R, r: rng.range(0.25, 0.32) };
  return (u, v) => {
    const a = u * 2 - 1, b = v * 2 - 1, rim = (0.86 - rimDistance(a, b)) * 3;
    const wx = warp.fbm(u * 3.1, v * 3.1, 3) - 0.5, wz = warp.fbm(u * 3.1 + 40, v * 3.1 - 30, 3) - 0.5, n = detail.fbm(u * 7, v * 7, 3) - 0.5;
    let land: number;
    if (format === 'pangea') land = 0.8 - Math.hypot(a + wx * 0.75, (b + wz * 0.75) * 1.08) + n * 0.35;
    else if (format === 'lake') {
      const hole = Math.hypot(a - lake.a + wx * 0.45, b - lake.b + wz * 0.45) - lake.r + n * 0.12;
      land = Math.min(0.78 - rimDistance(a + wx * 0.35, b + wz * 0.35) + n * 0.25, hole);
    } else {
      const bend = format === 'continents' ? 0.5 : 0.3;
      let first = Infinity, second = Infinity;
      land = -1;
      for (const s of shapes) {
        const d = Math.hypot(a - s.a + wx * bend, b - s.b + wz * bend);
        land = Math.max(land, s.r - d);
        if (d < first) { second = first; first = d; } else second = Math.min(second, d);
      }
      // a strait always separates two continents
      if (format === 'continents') land = Math.min(land, (second - first) * 0.75 - 0.1);
      land += n * (format === 'continents' ? 0.26 : 0.16);
    }
    return clamp(Math.min(land, rim), -1, 1);
  };
}
