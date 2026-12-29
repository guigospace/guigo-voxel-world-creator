import { Noise2, Rng } from '../../core/rng.js';
import { MinHeap } from './grid.js';
import { KIND_LAND, KIND_RIVER, KIND_SEA } from './types.js';

/**
 * Carves rivers from the high ground to the sea. A flood that grows from the sea over the lowest cells first gives every
 * land cell a way down, so a river can never get stuck.
 */
export function carveRivers(n: number, seed: number, kind: Uint8Array, height: Int16Array, elevation: Float32Array, shore: Float32Array, count: number): void {
  const rng = new Rng(seed).fork('rivers'), wiggle = new Noise2(rng.childSeed()), next = new Int32Array(n * n).fill(-1), done = new Uint8Array(n * n), heap = new MinHeap();
  for (let k = 0; k < n * n; k++) if (kind[k] === KIND_SEA) { done[k] = 1; heap.push(k, -1); }
  while (heap.size) {
    const k = heap.pop(), i = k % n;
    for (const m of [i > 0 ? k - 1 : -1, i < n - 1 ? k + 1 : -1, k - n, k + n]) {
      if (m < 0 || m >= n * n || done[m]) continue;
      done[m] = 1; next[m] = k;
      heap.push(m, elevation[m]! + wiggle.fbm((m % n) * 0.16, Math.floor(m / n) * 0.16, 2) * 5);
    }
  }
  const sources: number[] = [], spacing = n * 0.17;
  const high = [...elevation.keys()].filter((k) => kind[k] === KIND_LAND && shore[k]! >= Math.min(9, n * 0.075));
  const rank = new Map(high.map((k) => [k, elevation[k]! + rng.next() * 3]));
  high.sort((a, b) => rank.get(b)! - rank.get(a)! || a - b);
  for (const k of high) {
    if (sources.length >= count) break;
    if (sources.every((s) => Math.hypot((s % n) - (k % n), Math.floor(s / n) - Math.floor(k / n)) > spacing)) sources.push(k);
  }
  for (const source of sources) {
    const path: number[] = [];
    for (let k = source; k >= 0 && kind[k] === KIND_LAND; k = next[k]!) path.push(k);
    if (path.length < 8) continue;
    // the water surface only goes down; it joins another river at that river's level
    const end = path.length ? next[path[path.length - 1]!]! : -1, floor = end >= 0 && kind[end] === KIND_RIVER ? height[end]! : 0;
    let level = 1e9;
    path.forEach((k, step) => {
      level = Math.max(floor, Math.min(level, height[k]! - 1));
      const wide = step > path.length * 0.55 && path.length > 26, i = k % n;
      const down = next[k]!, side = Math.abs(down - k) === 1 ? k + n : i < n - 1 ? k + 1 : k - 1;
      for (const c of wide && side < n * n && kind[side] === KIND_LAND ? [k, side] : [k]) { kind[c] = KIND_RIVER; height[c] = level; }
    });
  }
  // banks stay just above the water and open into a gentle valley
  for (let pass = 0; pass < 3; pass++) {
    const before = height.slice();
    for (let k = 0; k < n * n; k++) {
      if (kind[k] !== KIND_LAND) continue;
      const i = k % n;
      let river = -1, lowest = 1e9;
      for (const m of [i > 0 ? k - 1 : -1, i < n - 1 ? k + 1 : -1, k - n, k + n]) {
        if (m < 0 || m >= n * n) continue;
        if (kind[m] === KIND_RIVER) river = Math.max(river, before[m]!);
        else if (kind[m] === KIND_LAND) lowest = Math.min(lowest, before[m]!);
      }
      if (river >= 0) height[k] = Math.min(Math.max(height[k]!, river + 1), river + 2);
      else if (pass > 0 && lowest < 1e9) height[k] = Math.min(height[k]!, lowest + 2);
    }
  }
}
