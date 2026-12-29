/** Small raster helpers over n x n arrays. */

/** Smooths with a 1-2-1 kernel on both axes. */
export function blur(a: Float32Array, n: number, passes = 1): Float32Array {
  let src = a;
  for (let p = 0; p < passes; p++) {
    const t = new Float32Array(n * n), o = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i;
      t[k] = (src[j * n + Math.max(0, i - 1)]! + 2 * src[k]! + src[j * n + Math.min(n - 1, i + 1)]!) / 4;
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i;
      o[k] = (t[Math.max(0, j - 1) * n + i]! + 2 * t[k]! + t[Math.min(n - 1, j + 1) * n + i]!) / 4;
    }
    src = o;
  }
  return src;
}

/** 4-connected groups of the cells where `mask` equals `value`. */
export function components(mask: Uint8Array, n: number, value: number): number[][] {
  const seen = new Uint8Array(n * n), out: number[][] = [];
  for (let s = 0; s < n * n; s++) {
    if (seen[s] || mask[s] !== value) continue;
    const group = [s]; seen[s] = 1;
    for (let q = 0; q < group.length; q++) {
      const k = group[q]!, i = k % n;
      for (const m of [i > 0 ? k - 1 : -1, i < n - 1 ? k + 1 : -1, k - n, k + n])
        if (m >= 0 && m < n * n && !seen[m] && mask[m] === value) { seen[m] = 1; group.push(m); }
    }
    out.push(group);
  }
  return out;
}

/** Distance in cells to the nearest cell where `target` is non-zero (chamfer). */
export function distanceTo(target: (k: number) => boolean, n: number): Float32Array {
  const d = new Float32Array(n * n), D = Math.SQRT2;
  for (let k = 0; k < n * n; k++) d[k] = target(k) ? 0 : 1e6;
  const relax = (k: number, i: number, j: number, di: number, dj: number, w: number): void => {
    const a = i + di, b = j + dj;
    if (a >= 0 && b >= 0 && a < n && b < n) d[k] = Math.min(d[k]!, d[b * n + a]! + w);
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; relax(k, i, j, -1, 0, 1); relax(k, i, j, 0, -1, 1); relax(k, i, j, -1, -1, D); relax(k, i, j, 1, -1, D); }
  for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const k = j * n + i; relax(k, i, j, 1, 0, 1); relax(k, i, j, 0, 1, 1); relax(k, i, j, 1, 1, D); relax(k, i, j, -1, 1, D); }
  return d;
}

/** Most common value in a window, only among cells of the mask. Removes speckles from the biomes. */
export function majority(values: Uint8Array, mask: (k: number) => boolean, n: number, radius: number, kinds: number): Uint8Array {
  const out = values.slice(), count = new Uint16Array(kinds);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (!mask(j * n + i)) continue;
    count.fill(0);
    for (let b = Math.max(0, j - radius); b <= Math.min(n - 1, j + radius); b++) for (let a = Math.max(0, i - radius); a <= Math.min(n - 1, i + radius); a++)
      if (mask(b * n + a)) count[values[b * n + a]!]!++;
    let best = values[j * n + i]!;
    for (let v = 0; v < kinds; v++) if (count[v]! > count[best]!) best = v;
    out[j * n + i] = best;
  }
  return out;
}

/** Rank of each masked cell in [0, 1): makes thresholds mean "this share of the land" whatever the noise does. */
export function percentile(values: Float32Array, cells: readonly number[]): Float32Array {
  const out = new Float32Array(values.length), order = [...cells].sort((a, b) => values[a]! - values[b]! || a - b);
  order.forEach((k, r) => { out[k] = r / order.length; });
  return out;
}

/** Visits the cells whose centre is within `radius` cells of (ci, cj). */
export function disc(n: number, ci: number, cj: number, radius: number, visit: (k: number, distance: number) => void): void {
  for (let j = Math.max(0, Math.floor(cj - radius)); j <= Math.min(n - 1, Math.ceil(cj + radius)); j++)
    for (let i = Math.max(0, Math.floor(ci - radius)); i <= Math.min(n - 1, Math.ceil(ci + radius)); i++) {
      const d = Math.hypot(i - ci, j - cj);
      if (d <= radius) visit(j * n + i, d);
    }
}

/** Binary heap of cell indexes ordered by priority. */
export class MinHeap {
  private readonly items: number[] = [];
  private readonly keys: number[] = [];
  get size(): number { return this.items.length; }
  push(item: number, key: number): void {
    let i = this.items.length;
    this.items.push(item); this.keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.keys[p]! <= key) break;
      this.items[i] = this.items[p]!; this.keys[i] = this.keys[p]!; i = p;
    }
    this.items[i] = item; this.keys[i] = key;
  }
  pop(): number {
    const top = this.items[0]!, item = this.items.pop()!, key = this.keys.pop()!, size = this.items.length;
    if (size) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= size) break;
        if (c + 1 < size && this.keys[c + 1]! < this.keys[c]!) c++;
        if (this.keys[c]! >= key) break;
        this.items[i] = this.items[c]!; this.keys[i] = this.keys[c]!; i = c;
      }
      this.items[i] = item; this.keys[i] = key;
    }
    return top;
  }
}
