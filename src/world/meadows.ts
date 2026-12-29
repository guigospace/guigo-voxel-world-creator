import { clamp } from '../core/math.js';
import { hasGenerator } from '../core/registry.js';
import type { ComposeContext, SceneNode } from '../core/types.js';
import { LandNoise } from '../terrain/noise.js';
import type { AvoidIndex } from './avoid.js';
import { floraOf, type Meadow } from './flora.js';

const TILE = 8;
/** More fields than this only cost time. */
const MOST = 320;

/**
 * Meadows as square pieces of `grass-field` that share the fullness at their corners, so the grass runs through them without
 * a seam: bare, short, then tall. Above `most` pieces the grass is kept where it is fullest.
 */
export function meadows(p: { width: number; depth: number; biome: string; density: number; meadows: number; variety: number }, ctx: ComposeContext, avoid: AvoidIndex, most: number): SceneNode[] {
  const amount = p.meadows * Math.min(1.5, p.density);
  if (amount <= 0 || !hasGenerator('grass-field')) return [];
  const g = ctx.ground, noise = new LandNoise(Math.floor(ctx.rng.fork('meadows').range(1, 1e6))), nx = Math.floor(p.width / TILE), nz = Math.floor(p.depth / TILE), x0 = -Math.floor(nx / 2) * TILE, z0 = -Math.floor(nz / 2) * TILE;
  const kind = (x: number, z: number): Meadow | undefined => floraOf(p.biome === 'auto' ? (g?.biome(x, z) ?? 'plains') : p.biome).meadow;
  // fullness at the corners of the grid
  const full: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * TILE, z = z0 + j * TILE, m = kind(x, z);
    if (!m || (g && (!g.inBounds(x, z) || g.isWater(x, z))) || !avoid.clear(x, z, 1.5)) { full.push(0); continue; }
    const level = 0.5 + noise.fbm(x, z, 34, 3) * 0.95 + (clamp(m.cover * amount, 0, 1) - 0.5) * 1.1, steep = g ? clamp((1.2 - g.slope(x, z)) * 2, 0, 1) : 1;
    full.push(clamp(level, 0, 1) * steep * (avoid.clear(x, z, 4) ? 1 : 0.55));
  }
  // areas to keep free that reach into a piece between its corners
  const at = (k: number, u: number, v: number): number => (full[k]! * (1 - u) + full[k + 1]! * u) * (1 - v) + (full[k + nx + 1]! * (1 - u) + full[k + nx + 2]! * u) * v;
  for (let pass = 0, again = true; again && pass < 5; pass++) {
    again = false;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) for (let a = 0.5; a < TILE; a++) for (let b = 0.5; b < TILE; b++) {
      const k = j * (nx + 1) + i, u = b / TILE, v = a / TILE;
      if (at(k, u, v) < 0.22 || avoid.clear(x0 + i * TILE + b, z0 + j * TILE + a, 0.8)) continue;
      // the fullest corner next to it gives way; its neighbours share it, so no seam appears
      let worst = k, weight = -1;
      for (const [c, w] of [[k, (1 - u) * (1 - v)], [k + 1, u * (1 - v)], [k + nx + 1, (1 - u) * v], [k + nx + 2, u * v]] as const) if (w * full[c]! > weight) { weight = w * full[c]!; worst = c; }
      full[worst] = 0;
      again = true;
    }
  }
  const tiles: { i: number; j: number; corners: number[]; sum: number }[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * (nx + 1) + i, corners = [full[k]!, full[k + 1]!, full[k + nx + 1]!, full[k + nx + 2]!].map((v) => Math.round(v * 20) / 20);
    if (Math.max(...corners) > 0.4) tiles.push({ i, j, corners, sum: corners.reduce((a, b) => a + b, 0) });
  }
  most = Math.min(MOST, most);
  if (tiles.length > most) { tiles.sort((a, b) => b.sum - a.sum || a.j - b.j || a.i - b.i); tiles.length = most; }
  return tiles.map(({ i, j, corners }, n) => {
    const x = x0 + (i + 0.5) * TILE, z = z0 + (j + 0.5) * TILE, m = kind(x, z) ?? { style: 'lush', height: 0.9 };
    return { id: `meadow-${n + 1}`, asset: 'grass-field', params: { width: TILE, depth: TILE, style: m.style, height: m.height, corners, seed: (n % p.variety) + 1 }, position: [x, 0, z], snap: true, tags: ['meadow'] };
  });
}
