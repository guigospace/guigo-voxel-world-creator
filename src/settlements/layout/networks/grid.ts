import type { Rng } from '../../../core/rng.js';
import type { Vec2 } from '../../../core/types.js';
import { clipHalfPlane, insetPolygon, centroid, polygonArea, rectPolygon } from '../geometry.js';
import type { NetworkInput, NetworkOutput, Street, StreetKind } from '../types.js';

interface Line { at: number; kind: StreetKind }

/** Street positions from the middle to both edges; the outer strip keeps room for a row of lots. */
function lines(half: number, step: number, rng: Rng): Line[] {
  const out: Line[] = [{ at: 0, kind: 'main' }];
  for (const dir of [-1, 1]) {
    let at = 0;
    for (let i = 1; ; i++) {
      at += step * rng.range(0.86, 1.16);
      if (at > half - step * 0.45) break;
      out.push({ at: at * dir, kind: i % 2 ? 'lane' : 'street' });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Planned town: two avenues crossing at the square, parallel streets, some blocks joined in pairs. */
export function gridNetwork(input: NetworkInput, rng: Rng): NetworkOutput {
  const { width: W, depth: D, boundary, widths, blockSize, squareSize } = input;
  const xs = lines(W / 2, blockSize * 1.08, rng.fork('x')), zs = lines(D / 2, blockSize * 0.92, rng.fork('z'));
  const joined = new Set<string>(), pick = rng.fork('join');
  // removing one stretch of a minor street joins two blocks: fewer crossings, less monotony
  xs.forEach((l, i) => { if (l.kind !== 'main') for (let j = 0; j <= zs.length; j++) if (!joined.has(`${i - 1},${j}`) && pick.chance(0.16)) joined.add(`${i},${j}`); });

  const streets: Street[] = [];
  const clip = (a: Vec2, b: Vec2): [Vec2, Vec2] | null => {
    let line: Vec2[] = [a, b];
    for (let i = 0; i < boundary.length && line.length === 2; i++) {
      const p = boundary[i]!, q = boundary[(i + 1) % boundary.length]!, c = centroid(boundary);
      let n: Vec2 = [q[1] - p[1], -(q[0] - p[0])];
      if ((c[0] - p[0]) * n[0] + (c[1] - p[1]) * n[1] > 0) n = [-n[0], -n[1]];
      line = clipHalfPlane(line, p, n).filter((v, k, all) => k === 0 || Math.hypot(v[0] - all[0]![0], v[1] - all[0]![1]) > 0.01).slice(0, 2);
    }
    return line.length === 2 ? [line[0]!, line[1]!] : null;
  };
  const push = (id: string, kind: StreetKind, a: Vec2, b: Vec2): void => {
    const c = clip(a, b);
    if (c && Math.hypot(c[0][0] - c[1][0], c[0][1] - c[1][1]) > 8) streets.push({ id, kind, width: widths[kind], points: c });
  };
  let n = 0;
  xs.forEach((l, i) => {
    if (l.kind === 'main') return push('main-avenue', 'main', [l.at, D / 2], [l.at, -D / 2]);
    const id = `street-${++n}`; let from = -D / 2, part = 0;
    for (let j = 0; j <= zs.length; j++) {
      const end = j < zs.length ? zs[j]!.at : D / 2;
      if (!joined.has(`${i},${j}`)) continue;
      const start = j ? zs[j - 1]!.at : -D / 2;
      if (start > from) push(part++ ? `${id}-${part}` : id, l.kind, [l.at, from], [l.at, start]);
      from = end;
    }
    if (from < D / 2) push(part++ ? `${id}-${part}` : id, l.kind, [l.at, from], [l.at, D / 2]);
  });
  zs.forEach((l) => push(l.kind === 'main' ? 'cross-avenue' : `cross-street-${++n}`, l.kind, [-W / 2, l.at], [W / 2, l.at]));

  const blocks: NetworkOutput['blocks'] = [];
  for (let j = 0; j <= zs.length; j++) for (let i = 0; i <= xs.length; i++) {
    if (i && joined.has(`${i - 1},${j}`)) continue;
    let last = i;
    while (last < xs.length && joined.has(`${last},${j}`)) last++;
    const l = xs[i - 1], r = xs[last], t = zs[j - 1], b = zs[j];
    const x0 = l ? l.at + widths[l.kind] / 2 : -W / 2, x1 = r ? r.at - widths[r.kind] / 2 : W / 2;
    const z0 = t ? t.at + widths[t.kind] / 2 : -D / 2, z1 = b ? b.at - widths[b.kind] / 2 : D / 2;
    let polygon = rectPolygon(x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2);
    const c = centroid(boundary);
    for (let k = 0; k < boundary.length && polygon.length; k++) {
      const p = boundary[k]!, q = boundary[(k + 1) % boundary.length]!, len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      let m: Vec2 = [(q[1] - p[1]) / len, -(q[0] - p[0]) / len];
      if ((c[0] - p[0]) * m[0] + (c[1] - p[1]) * m[1] > 0) m = [-m[0], -m[1]];
      polygon = clipHalfPlane(polygon, p, m);
    }
    polygon = insetPolygon(polygon, 0);
    if (polygon.length >= 3 && polygonArea(polygon) > 60) blocks.push({ id: `block-${blocks.length + 1}`, polygon, center: centroid(polygon), area: polygonArea(polygon) });
  }
  const square = { id: 'square', center: [0, 0] as Vec2, shape: 'square' as const, size: squareSize, rotation: 0, polygon: rectPolygon(squareSize, squareSize), ringed: false };
  return { streets, squares: [square], blocks };
}
