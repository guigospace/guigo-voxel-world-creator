import type { Vec2 } from '../../core/types.js';
import type { Blocked } from './allocator.js';
import { dist, distanceToLine, lineLength, mix } from './geometry.js';
import type { Street, StreetNetwork } from './types.js';

/** Stretch of a street over water, to be covered by a bridge. */
export interface Crossing { street: string; from: Vec2; to: Vec2; width: number }
const MAX_BRIDGE = 26;

/** Cuts streets at blocked land. Main and normal streets keep short crossings (bridges); what loses its connection disappears. */
export function pruneStreets(net: StreetNetwork, blocked: Blocked | null): { network: StreetNetwork; crossings: Crossing[] } {
  if (!blocked) return { network: net, crossings: [] };
  const pieces: Street[] = [], crossings: Crossing[] = [];
  for (const s of net.streets) {
    const pts: { p: Vec2; wet: boolean; keep: boolean }[] = [];
    s.points.forEach((p, i) => {
      if (i) { const a = s.points[i - 1]!, n = Math.max(1, Math.ceil(dist(a, p) / 2)); for (let k = 1; k < n; k++) { const q = mix(a, p, k / n); pts.push({ p: q, wet: blocked(q[0], q[1]), keep: false }); } }
      pts.push({ p, wet: blocked(p[0], p[1]), keep: true });
    });
    let run: Vec2[] = [], part = 0;
    const flush = (): void => { if (run.length > 1 && lineLength(run) > 6) pieces.push({ ...s, id: part++ ? `${s.id}-part-${part}` : s.id, points: run }); run = []; };
    for (let i = 0; i < pts.length; i++) {
      const q = pts[i]!;
      if (!q.wet) { if (q.keep || !run.length || i === pts.length - 1 || pts[i + 1]!.wet) run.push(q.p); continue; }
      let j = i; while (j < pts.length && pts[j]!.wet) j++;
      const from = pts[i - 1]?.p, to = pts[j]?.p;
      if (from && to && s.kind !== 'lane' && dist(from, to) <= MAX_BRIDGE) { crossings.push({ street: s.id, from, to, width: s.width }); run.push(to); }
      else flush();
      i = j - (from && to && s.kind !== 'lane' && dist(from, to) <= MAX_BRIDGE ? 0 : 1);
    }
    flush();
  }
  // the largest connected part stays; what cannot be reached from it disappears
  const touch = (a: Street, b: Street): boolean => a.points.some((p) => distanceToLine(b.points, p[0], p[1]) < b.width) || b.points.some((p) => distanceToLine(a.points, p[0], p[1]) < a.width)
    || net.squares.some((q) => [a, b].every((s) => distanceToLine(s.points, q.center[0], q.center[1]) < q.size / 2 + s.width)) || crossSegments(a, b);
  const parts: Street[][] = [], left = new Set(pieces);
  while (left.size) {
    const part: Street[] = [left.values().next().value!]; left.delete(part[0]!);
    for (let i = 0; i < part.length; i++) for (const s of [...left]) if (touch(part[i]!, s)) { part.push(s); left.delete(s); }
    parts.push(part);
  }
  const weight = (part: Street[]): number => part.reduce((n, s) => n + lineLength(s.points), 0) + (part.some((s) => s.kind === 'main') ? 20 : 0);
  const reached = new Set(parts.sort((a, b) => weight(b) - weight(a))[0] ?? []);
  const streets = pieces.filter((s) => reached.has(s)), ids = new Set(streets.map((s) => s.id.replace(/-part-\d+$/, '')));
  return { network: { ...net, streets }, crossings: crossings.filter((c) => ids.has(c.street) && streets.some((s) => distanceToLine(s.points, (c.from[0] + c.to[0]) / 2, (c.from[1] + c.to[1]) / 2) < 1)) };
}
function crossSegments(a: Street, b: Street): boolean {
  const turn = (p: Vec2, q: Vec2, r: Vec2): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  for (let i = 1; i < a.points.length; i++) for (let j = 1; j < b.points.length; j++) {
    const p = a.points[i - 1]!, q = a.points[i]!, r = b.points[j - 1]!, s = b.points[j]!;
    if (turn(p, q, r) * turn(p, q, s) <= 0 && turn(r, s, p) * turn(r, s, q) <= 0) return true;
  }
  return false;
}
