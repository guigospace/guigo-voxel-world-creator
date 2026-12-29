import { Noise2, type Rng } from '../../../core/rng.js';
import type { Vec2 } from '../../../core/types.js';
import { distanceToLine, insidePolygon, lineLength, pointAlong, roundPoint } from '../geometry.js';
import type { NetworkInput, NetworkOutput, Square, Street, StreetKind } from '../types.js';

const STEP = 7;

/** Grown village: one winding road from the gate, a green beside it, and curved lanes that leave the road and each other. */
export function organicNetwork(input: NetworkInput, rng: Rng): NetworkOutput {
  const { width: W, depth: D, boundary, widths, blockSize, squareSize, gates } = input;
  const start = gates[0] ?? { x: 0, z: D / 2 }, exit = gates.find((g, i) => i > 0 && g.z < 0);
  const noise = new Noise2(rng.childSeed()), sway = Math.min(W * 0.1, 16), endX = exit ? exit.x : rng.range(-0.12, 0.12) * W, endZ = exit ? exit.z : -D / 2;
  const n = Math.max(4, Math.round((start.z - endZ) / STEP)), road: Vec2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, ease = Math.sin(t * Math.PI);
    road.push(roundPoint([start.x + (endX - start.x) * t + (noise.fbm(t * 2.6 + 3, 5.5, 2) - 0.5) * 2 * sway * 1.6 * ease, start.z + (endZ - start.z) * t]));
  }
  const inside = road.filter((p, i) => i === 0 || insidePolygon(boundary, p) || (exit && i === n));
  const main: Street = { id: 'main-street', kind: 'main', points: inside, width: widths.main }, streets: Street[] = [main];

  // the green touches the road at about half way
  const length = lineLength(inside), at = pointAlong(inside, length * rng.range(0.44, 0.54)), side = rng.pick([-1, 1]);
  const off = squareSize / 2 + widths.main / 2 + 0.2, nrm: Vec2 = [at.direction[1] * side, -at.direction[0] * side];
  const center = roundPoint([at.point[0] + nrm[0] * off, at.point[1] + nrm[1] * off]), rotation = ((Math.atan2(-nrm[0], -nrm[1]) * 180) / Math.PI + 360) % 360;
  const h = squareSize / 2, local = (u: number, v: number): Vec2 => roundPoint([center[0] + nrm[0] * v + at.direction[0] * u, center[1] + nrm[1] * v + at.direction[1] * u]);
  const square: Square = { id: 'square', center, shape: 'square', size: squareSize, rotation, polygon: [local(-h, -h), local(h, -h), local(h, h), local(-h, h)], ringed: false };

  /** One attempt at a lane: it bends slowly and stops before the border, the green or another street. */
  const attempt = (from: Street, along: number, dir: 1 | -1, reach: number): Vec2[] => {
    const o = pointAlong(from.points, along), base = Math.atan2(o.direction[0], o.direction[1]) + dir * (Math.PI / 2 + rng.range(-0.45, 0.45)), bend = rng.range(-0.06, 0.06);
    const pts: Vec2[] = [roundPoint(o.point)]; let a = base, p = o.point;
    for (let len = 0; len < reach; len += STEP) {
      a += bend + rng.range(-0.05, 0.05);
      p = [p[0] + Math.sin(a) * STEP, p[1] + Math.cos(a) * STEP];
      const ahead: Vec2 = [p[0] + Math.sin(a) * 5, p[1] + Math.cos(a) * 5];
      if (!insidePolygon(boundary, ahead)) break;
      if (Math.hypot(p[0] - center[0], p[1] - center[1]) < squareSize * 0.7 + 12) break;
      if (streets.some((s) => distanceToLine(s.points, p[0], p[1]) < (s === from ? Math.min((len + STEP) * 0.7, blockSize * 0.55) : Math.min(blockSize * 0.68, 15 + len * 0.6)))) break;
      pts.push(roundPoint(p));
    }
    return pts;
  };
  /** Keeps the longest of a few attempts. */
  const grow = (from: Street, along: number, dir: 1 | -1, reach: number, kind: StreetKind): void => {
    const pts = Array.from({ length: 5 }, () => attempt(from, along, dir, reach)).sort((a, b) => b.length - a.length)[0]!;
    if (pts.length > 3) streets.push({ id: `${kind}-${streets.length}`, kind, points: pts, width: widths[kind] });
  };
  // both sides are tried all along the road; `grow` refuses what would be too close
  const every = blockSize * 0.3;
  let dir: 1 | -1 = rng.chance(0.5) ? 1 : -1;
  for (let s = blockSize * 0.6; s < length - blockSize * 0.4; s += every * rng.range(0.7, 1.2)) {
    for (const d of [dir, -dir] as (1 | -1)[]) grow(main, s, d, W * rng.range(0.34, 0.5), 'street');
    dir = -dir as 1 | -1;
  }
  for (let i = 1; i < streets.length && i < 30; i++) {
    const parent = streets[i]!, len = lineLength(parent.points);
    for (let s = blockSize * 0.75; s < len; s += every) { grow(parent, s, dir, blockSize * rng.range(0.7, 1.5), 'lane'); dir = -dir as 1 | -1; }
  }
  return { streets, squares: [square], blocks: [] };
}
