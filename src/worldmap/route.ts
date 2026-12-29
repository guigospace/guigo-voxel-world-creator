import type { Vec3 } from '../core/types.js';
import type { WorldMapData } from './map.js';

export interface MapRoute {
  /** Site ids from start to end, both included. */
  sites: string[];
  roads: string[];
  /** Continuous line on the surface, ready to move a token along it. */
  points: Vec3[];
  /** Metres on the map. */
  length: number;
}
export interface RouteOptions {
  /** Allow ship routes (default true). */
  sea?: boolean;
  /** Travel cost per metre of each kind; default road 1, trail 1.3, sea 0.9. */
  cost?: Partial<Record<'road' | 'trail' | 'sea', number>>;
  /** Sites that cannot be crossed (enemy, locked); the start and the end are always allowed. */
  avoid?: readonly string[];
}

/** Cheapest way between two sites (Dijkstra), or null when they are not linked. */
export function findRoute(map: WorldMapData, a: string, b: string, options: RouteOptions = {}): MapRoute | null {
  for (const id of [a, b]) if (!map.sites.some((s) => s.id === id)) throw new Error(`Site "${id}" does not exist on this map`);
  const cost = { road: 1, trail: 1.3, sea: 0.9, ...options.cost }, best = new Map([[a, 0]]), via = new Map<string, { road: number; from: string }>(), done = new Set<string>();
  for (;;) {
    let k: string | null = null;
    for (const [id, d] of best) if (!done.has(id) && (k === null || d < best.get(k)!)) k = id;
    if (k === null) return null;
    if (k === b) break;
    done.add(k);
    if (k !== a && options.avoid?.includes(k)) continue;
    map.roads.forEach((r, road) => {
      if ((r.from !== k && r.to !== k) || (r.kind === 'sea' && options.sea === false)) return;
      const o = r.from === k ? r.to : r.from, d = best.get(k!)! + r.length * cost[r.kind];
      if (d < (best.get(o) ?? Infinity)) { best.set(o, d); via.set(o, { road, from: k! }); }
    });
  }
  const sites = [b], roads: string[] = [], legs: Vec3[][] = [];
  let length = 0;
  for (let at = b; at !== a;) {
    const step = via.get(at)!, r = map.roads[step.road]!;
    legs.unshift(r.to === at ? r.points : [...r.points].reverse());
    roads.unshift(r.id); length += r.length; at = step.from; sites.unshift(at);
  }
  return { sites, roads, points: legs.flatMap((l, i) => (i ? l.slice(1) : l)), length: Math.round(length * 100) / 100 };
}
