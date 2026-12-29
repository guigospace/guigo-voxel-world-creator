import type { BlueprintBuilder } from '../../core/builder.js';
import { Noise2 } from '../../core/rng.js';
import { rimDistance } from '../field/land.js';
import type { MapBase } from '../field/types.js';
import { BASE_MARGIN, SEA_LEVEL } from '../options.js';
import { mergeCells } from './rects.js';

/** Cells that exist on the slab: everything for the square bases, a rounded outline for the floating island. */
export function slabMask(base: MapBase, n: number, seed: number): (i: number, j: number) => boolean {
  if (base !== 'island') return () => true;
  const edge = new Noise2(seed + 401);
  return (i, j) => rimDistance(((i + 0.5) / n) * 2 - 1, ((j + 0.5) / n) * 2 - 1) < 0.95 + (edge.fbm(i * 0.09, j * 0.09, 2) - 0.5) * 0.09;
}

/** Everything under the sea surface: wooden tray, stepped plinth or the rock of the floating island. */
export function buildBase(b: BlueprintBuilder, base: MapBase, n: number, seed: number): void {
  const h = n / 2, S = SEA_LEVEL[base], m = Math.round(BASE_MARGIN[base] / b.voxelSize);
  if (base === 'island') return floatingRock(b, n, seed, S);
  if (base === 'frame') {
    const o = h + m, inner = h + 1;
    b.part('tray').box([-o, 0, -o], [o, S - 1, o], '#3A2617', { hollow: 1 });
    b.part('frame')
      .box([-inner, S - 1, h], [inner, S + 1, inner], 'dark_oak_beam', { mirror: 'z' }).box([h, S - 1, -h], [inner, S + 1, h], 'dark_oak_beam', { mirror: 'x' })
      .box([-o, S - 1, inner], [o, S + 2, o], { id: 'oak_planks', mapping: 'top' }, { mirror: 'z' }).box([inner, S - 1, -inner], [o, S + 2, inner], { id: 'oak_planks', mapping: 'topRotated' }, { mirror: 'x' })
      .box([-o, 0, h + 1], [o, 1, o], 'dark_oak_beam', { mirror: 'z' }).box([h + 1, 0, -o], [o, 1, o], 'dark_oak_beam', { mirror: 'x' });
    b.part('corners').box([o - 4, 0, o - 4], [o, S + 3, o], 'map_gold', { mirror: 'xz' }).box([o - 3, S + 3, o - 3], [o - 1, S + 4, o - 1], 'map_gold', { mirror: 'xz' });
    return;
  }
  b.part('plinth').box([-h - m, 0, -h - m], [h + m, 2, h + m], { id: 'dark_stone', mapping: 'top' }).box([-h - 2, 2, -h - 2], [h + 2, 4, h + 2], 'castle_stone', { hollow: 2 });
  b.part('sea-block').box([-h, 4, -h], [h, 5, h], '#6B6661').box([-h, 5, -h], [h, 6, h], '#F0DDA6').box([-h, 6, -h], [h, S - 1, h], '#2A6EA6', { hollow: 1 });
}

/** Rock that hangs under the island, darker as it goes down, with a few waterfalls over the edge. */
function floatingRock(b: BlueprintBuilder, n: number, seed: number, S: number): void {
  const h = n / 2, inside = slabMask('island', n, seed), noise = new Noise2(seed + 77), depth = new Uint8Array(n * n), deepest = S - 2;
  let most = 0;
  const raw = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (!inside(i, j)) continue;
    const r = Math.min(1, Math.hypot(((i + 0.5) / n) * 2 - 1, ((j + 0.5) / n) * 2 - 1) / 1.08), spikes = noise.fbm((i / n) * 8, (j / n) * 8, 2);
    raw[j * n + i] = 0.1 + Math.pow(1 - r * r, 1.25) * (0.3 + spikes * 1.5);
    most = Math.max(most, raw[j * n + i]!);
  }
  for (let k = 0; k < n * n; k++) if (raw[k]) depth[k] = Math.max(4, Math.round(((raw[k]! / most) * deepest) / 2) * 2);
  b.part('rock');
  for (let d = 0; d < deepest; d += 2) {
    const tex = d < 2 ? 'map_soil' : d < 8 ? 'map_rock' : d < 10 ? 'map_soil' : 'map_rock_deep';
    for (const q of mergeCells(n, (k) => (depth[k]! > d ? 0 : -1))) b.box([q.x0 - h, S - 3 - d, q.z0 - h], [q.x1 - h, S - 1 - d, q.z1 - h], tex);
  }
  b.part('waterfalls');
  for (let side = 0; side < 5; side++) {
    const a = noise.value(side * 7.3, 1) * 2 + (side * Math.PI * 2) / 5, dx = Math.sin(a), dz = Math.cos(a);
    let t = h * 0.6;
    while (inside(Math.floor(h + dx * t), Math.floor(h + dz * t)) && t < h * 1.4) t += 0.5;
    const length = 7 + Math.round(noise.value(side * 3.1, 5) * 6);
    for (let w = -2; w <= 2; w++) {
      let x = Math.floor(dx * t - dz * w), z = Math.floor(dz * t + dx * w);
      const sx = Math.abs(dx) > Math.abs(dz) ? Math.sign(dx) : 0, sz = sx ? 0 : Math.sign(dz);
      for (let s = 0; s < 8 && !inside(x + h, z + h); s++) { x -= sx; z -= sz; }
      while (inside(x + h, z + h)) { x += sx; z += sz; }
      if (Math.abs(x + 0.5) < h && Math.abs(z + 0.5) < h) b.box([x, S - length + Math.abs(w) * 2, z], [x + 1, S, z + 1], w % 2 ? 'map_foam' : 'map_sea_shallow');
    }
  }
}
