import { Rng } from '../../core/rng.js';
import type { SceneNode } from '../../core/types.js';
import { disc } from '../field/grid.js';
import { rimDistance } from '../field/land.js';
import { CELL, KIND_SEA } from '../field/types.js';
import type { WorldMapData } from '../map.js';
import { placeNode } from './scenery.js';

/** Things that only make the table prettier: compass, sea serpent, ships and clouds. */
export function decorations(map: WorldMapData, rng: Rng): SceneNode[] {
  const { field: f, scale } = map, { n } = f, out: SceneNode[] = [], busy = new Uint8Array(n * n), taken: { i: number; j: number; r: number }[] = [];
  for (let k = 0; k < n * n; k++) if (f.road[k]) busy[k] = 1;
  for (const s of map.sites) if (f.kind[Math.floor(s.v * n) * n + Math.floor(s.u * n)] === KIND_SEA || s.type === 'port') disc(n, s.u * n - 0.5, s.v * n - 0.5, (s.radius / CELL) * 1.6, (k) => { busy[k] = 1; });
  /** Open water with room for a radius in metres; `want` scores the candidates. */
  const spot = (radius: number, want: (a: number, b: number, k: number) => number, onRoute = false): { i: number; j: number } | null => {
    const r = (radius * scale) / CELL;
    let best: { i: number; j: number } | null = null, top = -Infinity;
    for (let j = 1; j < n; j += 2) for (let i = 1; i < n; i += 2) {
      const k = j * n + i, a = ((i + 0.5) / n) * 2 - 1, b = ((j + 0.5) / n) * 2 - 1;
      if (f.kind[k] !== KIND_SEA || f.shore[k]! < r + 1 || rimDistance(a, b) + r / (n / 2) > (map.options.base === 'island' ? 0.93 : 0.985)) continue;
      if (Math.max(Math.abs(a), Math.abs(b)) + (r + 0.5) / (n / 2) > 0.985 || taken.some((t) => Math.hypot(t.i - i, t.j - j) < t.r + r + 2)) continue;
      let clear = true;
      if (!onRoute) disc(n, i, j, r, (m) => { if (busy[m]) clear = false; });
      const score = clear ? want(a, b, k) : -Infinity;
      if (score > top) { top = score; best = { i, j }; }
    }
    if (best) taken.push({ ...best, r });
    return best;
  };
  const corner = (a: number, b: number): number => Math.abs(a) + Math.abs(b);
  for (const width of [8, 6, 4.5]) {
    const at = spot(width / 2, (a, b) => corner(a, b) + (a > 0 ? 0.2 : 0) + (b > 0 ? 0.35 : 0));
    if (at) { out.push(placeNode(map, 'compass', 'map-compass', { seed: 1, width }, at.i, at.j, 0, 0, ['decor'])); break; }
  }
  const den = spot(2.6, (a, b, k) => Math.min(f.shore[k]!, 14) * 0.05 + rng.next() * 0.5 - (b > 0.4 ? 0 : 0.2));
  if (den) out.push(placeNode(map, 'sea-serpent', 'map-monster', { seed: 1 }, den.i, den.j, 0, rng.chance(0.5) ? 0 : 180, ['decor']));
  const routes = map.roads.filter((r) => r.kind === 'sea');
  for (let s = 0; s < 3; s++) {
    const at = spot(1.7, (_a, _b, k) => (f.road[k] ? 1 : 0) + rng.next(), routes.length > 0);
    if (at) out.push(placeNode(map, `ship-${s + 1}`, 'map-ship', { seed: 1, color: map.regions[s % Math.max(1, map.regions.length)]?.color ?? '#C8402F' }, at.i, at.j, 0, rng.int(0, 7) * 45, ['decor']));
  }
  // clouds stay near the edges, where they do not hide the land
  const start = rng.range(0, Math.PI * 2);
  for (let c = 0; c < 4; c++) {
    const a = start + (c * Math.PI) / 2 + rng.range(-0.3, 0.3), q = rng.range(0.66, 0.8), width = rng.pick([4, 5, 6]);
    out.push(placeNode(map, `cloud-${c + 1}`, 'map-cloud', { seed: rng.int(1, 3), width }, (Math.sin(a) * q * 0.5 + 0.5) * n, (Math.cos(a) * q * 0.5 + 0.5) * n, Math.round((rng.range(8, 10) * scale) / CELL), rng.pick([0, 0, 180]), ['decor', 'cloud']));
  }
  return out;
}
