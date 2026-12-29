import { Noise2, type Rng } from '../../core/rng.js';
import { majority } from './grid.js';
import { isLinked } from './roads.js';
import { SITE_RULES } from './site-rules.js';
import type { Placement } from './sites.js';
import { KIND_LAND, type MapField, type MapRoad, type SiteType } from './types.js';

/** Banner colours; the index is the kingdom id. */
export const KINGDOM_COLORS = ['#C8402F', '#2F62B8', '#E0A526', '#7A3FA0', '#2E8C6A', '#D9762B'] as const;
const RANK: Partial<Record<SiteType, number>> = { city: 0, castle: 1, town: 2, fortress: 3 };

/** Capital indexes (into `sites`): the largest settlements, far from each other. */
export function pickCapitals(sites: readonly Placement[], count: number): number[] {
  const pool = sites.map((_, i) => i).filter((i) => RANK[sites[i]!.type] !== undefined), out: number[] = [];
  while (out.length < count && out.length < pool.length) {
    let best = -1, top = -Infinity;
    for (const i of pool) {
      if (out.includes(i)) continue;
      const s = sites[i]!, away = out.length ? Math.min(...out.map((c) => Math.hypot(sites[c]!.i - s.i, sites[c]!.j - s.j))) : 40;
      const score = Math.min(away, 40) - RANK[s.type]! * 9;
      if (score > top) { top = score; best = i; }
    }
    out.push(best);
  }
  return out;
}

/** Kingdom of every site by travel distance to the capitals, or null. */
export function assignSites(sites: readonly Placement[], roads: readonly MapRoad[], capitals: readonly number[]): (number | null)[] {
  const index = new Map(sites.map((s, i) => [s.id, i])), d = sites.map(() => Infinity), owner: (number | null)[] = sites.map(() => null), done = new Set<number>();
  capitals.forEach((c, k) => { d[c] = 0; owner[c] = k; });
  for (;;) {
    let k = -1;
    for (let i = 0; i < sites.length; i++) if (!done.has(i) && d[i]! < Infinity && (k < 0 || d[i]! < d[k]!)) k = i;
    if (k < 0) return owner;
    done.add(k);
    for (const r of roads) {
      const a = index.get(r.from)!, b = index.get(r.to)!;
      if (a !== k && b !== k) continue;
      const o = a === k ? b : a, t = d[k]! + r.length * (r.kind === 'sea' ? 1.5 : 1);
      if (t < d[o]!) { d[o] = t; owner[o] = owner[k]!; }
    }
  }
}

/** Fills `field.owner`: each land cell follows its nearest site, with wavy borders. */
export function paintTerritory(f: MapField, sites: readonly Placement[], owner: readonly (number | null)[], rng: Rng): void {
  const wave = new Noise2(rng.childSeed()), { n } = f, anchors = sites.map((s, i) => ({ s, o: owner[i] })).filter((a) => a.o !== null && isLinked(a.s.type));
  if (!anchors.length) return;
  const raw = new Uint8Array(n * n);
  for (let k = 0; k < n * n; k++) {
    const i = k % n, j = Math.floor(k / n), wi = i + (wave.fbm(i * 0.07, j * 0.07, 2) - 0.5) * 12, wj = j + (wave.fbm(i * 0.07 + 50, j * 0.07, 2) - 0.5) * 12;
    let best = Infinity;
    for (const { s, o } of anchors) { const d = Math.hypot(s.i - wi, s.j - wj) - SITE_RULES[s.type].radius * 2; if (d < best) { best = d; raw[k] = o!; } }
  }
  const smooth = majority(raw, () => true, n, 2, 8);
  for (let k = 0; k < n * n; k++) if (f.kind[k] === KIND_LAND) f.owner[k] = smooth[k]!;
}
