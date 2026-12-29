import type { Rng } from '../../../core/rng.js';
import type { Vec2 } from '../../../core/types.js';
import { centroid, dist, insetPolygon, insidePolygon, polygonArea, roundPoint, superellipsePoint } from '../geometry.js';
import type { NetworkInput, NetworkOutput, Street } from '../types.js';

/** Concentric rings around a round square, joined by avenues. New avenues start where the rings get wide. */
export function radialNetwork(input: NetworkInput, rng: Rng): NetworkOutput {
  const { width: W, depth: D, boundary, widths, blockSize, squareSize, gates } = input;
  const R0 = squareSize / 2, half = Math.min(W, D) / 2, spacing = blockSize * 0.98;
  const rings = Math.max(1, Math.round((half - R0 - spacing * 0.45) / spacing)), step = (half - R0 - spacing * 0.42) / rings;
  const spokes = Math.max(4, Math.min(8, Math.round((Math.PI * 2 * (R0 + step)) / (blockSize * 1.25))));
  // avenues: one per gate (0 is +Z), and more between them where the gap is wide
  const turn = Math.PI * 2, doors = [...new Set([0, ...gates.map((g) => (Math.atan2(g.x, g.z) + turn) % turn)])].sort((a, b) => a - b);
  const jitter = doors.flatMap((a, i) => {
    const gap = (doors[i + 1] ?? turn) - a, parts = Math.max(1, Math.round(gap / (turn / spokes)));
    return Array.from({ length: parts }, (_, k) => a + (gap * (k + (k ? rng.range(-0.08, 0.08) : 0))) / parts);
  });
  const onRing = (k: number, angle: number): Vec2 => {
    if (k === 0) return roundPoint([Math.sin(angle) * R0, Math.cos(angle) * R0]);
    const t = k / rings, grow = R0 + step * k, e = 2 + t * 0.8;
    return superellipsePoint(2 * grow * (1 + (W / Math.min(W, D) - 1) * t), 2 * grow * (1 + (D / Math.min(W, D) - 1) * t), e, angle);
  };
  // spokes per ring: doubled once the arc between two of them passes 1.7 blocks
  const angles: number[][] = [jitter];
  for (let k = 1; k <= rings; k++) {
    const prev = angles[k - 1]!, arc = dist(onRing(k, prev[0]!), onRing(k, prev[1]!));
    angles.push(arc < blockSize * 1.4 ? prev : prev.flatMap((a, i) => [a, (a + (prev[i + 1] ?? Math.PI * 2 + prev[0]!)) / 2]));
  }
  const streets: Street[] = [], edgePoint = (angle: number): Vec2 => {
    const far = Math.hypot(W, D), dir: Vec2 = [Math.sin(angle), Math.cos(angle)]; let lo = 0, hi = far;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (insidePolygon(boundary, [dir[0] * m, dir[1] * m])) lo = m; else hi = m; }
    return roundPoint([dir[0] * lo, dir[1] * lo]);
  };
  const isGate = (a: number): boolean => gates.some((g) => { const d = Math.abs(((Math.atan2(g.x, g.z) - a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI); return d < 0.02; });
  jitter.forEach((a, i) => {
    const pts = Array.from({ length: rings + 1 }, (_, k) => onRing(k, a)), gate = isGate(a), end = edgePoint(a);
    if (gate && dist(pts[rings]!, end) > 1) pts.push(end);
    streets.push({ id: i ? `avenue-${i}` : 'main-avenue', kind: i === 0 || gate ? 'main' : 'street', width: widths[i === 0 || gate ? 'main' : 'street'], points: pts });
  });
  let extra = 0;
  for (let k = 1; k <= rings; k++) {
    const fresh = angles[k]!.filter((a) => !angles[k - 1]!.includes(a));
    for (const a of fresh) if (k < rings) streets.push({ id: `lane-${++extra}`, kind: 'lane', width: widths.lane, points: Array.from({ length: rings - k + 1 }, (_, i) => onRing(k + i, a)) });
    const kind = k === rings && rings > 1 ? 'lane' : 'street', pts = angles[k]!.map((a) => onRing(k, a));
    streets.push({ id: `ring-${k}`, kind, width: widths[kind], points: [...pts, pts[0]!] });
  }
  const blocks: NetworkOutput['blocks'] = [], add = (raw: Vec2[], margin: number): void => {
    const polygon = insetPolygon(raw, margin), area = polygon.length ? polygonArea(polygon) : 0;
    if (area > 60) blocks.push({ id: `block-${blocks.length + 1}`, polygon, center: centroid(polygon), area });
  };
  for (let k = 1; k <= rings + 1; k++) {
    const inner = angles[k - 1]!, outer = angles[Math.min(k, rings)]!;
    inner.forEach((a, i) => {
      const b = inner[i + 1] ?? inner[0]! + Math.PI * 2, mid = k <= rings ? outer.filter((q) => q > a + 1e-6 && q < b - 1e-6) : [];
      if (k <= rings) add([onRing(k - 1, a), ...[a, ...mid, b].map((q) => onRing(k, q)), onRing(k - 1, b)], widths.street / 2);
      else add([onRing(rings, a), edgePoint(a), ...boundary.filter((p) => { const t = (Math.atan2(p[0], p[1]) + Math.PI * 2) % (Math.PI * 2); return t > a + 0.01 && t < b - 0.01; }).sort((p, q) => ((Math.atan2(p[0], p[1]) + Math.PI * 2) % (Math.PI * 2)) - ((Math.atan2(q[0], q[1]) + Math.PI * 2) % (Math.PI * 2))), edgePoint(b), onRing(rings, b)], widths.lane / 2);
    });
  }
  const polygon = Array.from({ length: 16 }, (_, i) => roundPoint([Math.sin((i / 16) * Math.PI * 2) * R0, Math.cos((i / 16) * Math.PI * 2) * R0]));
  return { streets, squares: [{ id: 'square', center: [0, 0], shape: 'round', size: squareSize, rotation: 0, polygon, ringed: false }], blocks };
}
