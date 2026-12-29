import { Rng } from '../core/rng.js';
import { smoothLine } from './polyline.js';
import type { Vec2 } from '../core/types.js';
import type { TerrainField } from './fields.js';
import type { RiverInput } from './edits.js';

/** Binary min-heap of [priority, item]. */
export class Heap {
  private readonly keys: number[] = []; private readonly items: number[] = [];
  get size(): number { return this.keys.length; }
  push(key: number, item: number): void {
    const { keys, items } = this;
    let c = keys.length; keys.push(key); items.push(item);
    while (c > 0) { const p = (c - 1) >> 1; if (keys[p]! <= key) break; keys[c] = keys[p]!; items[c] = items[p]!; c = p; }
    keys[c] = key; items[c] = item;
  }
  pop(): number {
    const { keys, items } = this, top = items[0]!, key = keys.pop()!, item = items.pop()!, n = keys.length;
    if (!n) return top;
    let c = 0;
    for (;;) {
      let m = c * 2 + 1;
      if (m >= n) break;
      if (m + 1 < n && keys[m + 1]! < keys[m]!) m++;
      if (keys[m]! >= key) break;
      keys[c] = keys[m]!; items[c] = items[m]!; c = m;
    }
    keys[c] = key; items[c] = item;
    return top;
  }
}
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/**
 * Natural rivers: a priority flood from the water and the map border gives every cell a way down (pits are filled),
 * then rivers start on high ground far from the water and follow it.
 */
export function traceRivers(field: TerrainField, size: Vec2, seed: number, count: number): RiverInput[] {
  const cell = Math.max(4, Math.max(size[0], size[1]) / 160), nx = Math.max(4, Math.ceil(size[0] / cell)), nz = Math.max(4, Math.ceil(size[1] / cell)), N = nx * nz, sea = field.waterLevel ?? -Infinity;
  const X = (i: number): number => ((i % nx) + 0.5) * cell - size[0] / 2, Z = (i: number): number => (Math.floor(i / nx) + 0.5) * cell - size[1] / 2;
  const h = new Float32Array(N), parent = new Int32Array(N).fill(-1), fill = new Float32Array(N), done = new Uint8Array(N), steps = new Float32Array(N), heap = new Heap(), rng = new Rng(seed).fork('rivers');
  for (let i = 0; i < N; i++) h[i] = field.height(X(i), Z(i));
  for (let i = 0; i < N; i++) {
    const cx = i % nx, cz = Math.floor(i / nx), border = cx === 0 || cz === 0 || cx === nx - 1 || cz === nz - 1;
    if (h[i]! < sea || border) { done[i] = 1; fill[i] = h[i]! + (border && h[i]! >= sea ? 3 : 0); heap.push(fill[i]!, i); }
  }
  while (heap.size) {
    const i = heap.pop(), cx = i % nx, cz = Math.floor(i / nx);
    for (const [dx, dz] of D8) {
      const x = cx + dx, z = cz + dz, j = z * nx + x;
      if (x < 0 || z < 0 || x >= nx || z >= nz || done[j]) continue;
      done[j] = 1; parent[j] = i; steps[j] = steps[i]! + (dx && dz ? 1.41 : 1); fill[j] = Math.max(h[j]!, fill[i]! + 0.002);
      heap.push(fill[j]! + rng.next() * 0.4, j);   // noise makes flat stretches meander
    }
  }
  const candidates = [...h.keys()].filter((i) => h[i]! > sea + 4 && steps[i]! * cell > 45).map((i) => ({ i, score: Math.min(h[i]! - (field.waterLevel ?? 0), 14) * 1.5 - Math.max(0, h[i]! - 20 - (field.waterLevel ?? 0)) * 3 + Math.min(steps[i]! * cell, 220) * 0.3 + rng.next() * 14 })).sort((a, b) => b.score - a.score);
  const rivers: RiverInput[] = [], sources: number[] = [], used = new Uint8Array(N), spacing = Math.max(size[0], size[1]) / (count + 1.5);
  for (const { i: start } of candidates) {
    if (rivers.length >= count) break;
    if (used[start] || sources.some((s) => Math.hypot(X(s) - X(start), Z(s) - Z(start)) < spacing)) continue;
    let pts: Vec2[] = [], i = start, joined = false, low = Infinity;
    for (; i >= 0; i = parent[i]!) {
      // a river that would need a deep gorge to cross a ridge starts after the ridge instead
      if (h[i]! > low + 5) { pts = []; low = Infinity; }
      low = Math.min(low, h[i]!);
      pts.push([X(i), Z(i)]); if (h[i]! < sea) break; if (used[i]) { joined = true; break; }
    }
    if (pts.length * cell < 40) continue;
    const a = pts[pts.length - 2]!, b = pts[pts.length - 1]!;
    if (!joined) pts.push([b[0] + (b[0] - a[0]) * 1.5, b[1] + (b[1] - a[1]) * 1.5]);
    for (let k = start; k >= 0 && !used[k]; k = parent[k]!) used[k] = 1;
    sources.push(start);
    const line = smoothLine(pts.filter((_, k) => k % 2 === 0 || k === pts.length - 1), 3), width = Math.min(9, 4 + pts.length * cell * 0.018);
    rivers.push({ type: 'river', points: line, width, depth: 1.5, widths: Array.from({ length: 12 }, (_, k) => 2 + (width - 2) * Math.sqrt(k / 11)) });
  }
  return rivers;
}
