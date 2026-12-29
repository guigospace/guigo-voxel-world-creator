import { Rng } from '../../core/rng.js';
import { disc, distanceTo, percentile } from './grid.js';
import { biomeIndex } from './climate.js';
import { miniScale, POI_TYPES, SITE_RULES } from './site-rules.js';
import { CELL, KIND_LAND, KIND_SEA, MAP_BIOMES, type MapField, type MapOptions, type SiteType } from './types.js';

/** A site before it has a name, a kingdom and a height. Position in cells. */
export interface Placement { id: string; type: SiteType; i: number; j: number; radius: number; rotation: number; name?: string; fixed?: boolean }

interface Ground { wet: Float32Array; rangeNear: Float32Array; rangeDeep: Float32Array; high: Float32Array; points: number[]; coast: number[] }

/** Degrees from the coast cell towards open water, in steps of 45, or null when there is no room for a quay. */
export function seaward(f: MapField, i: number, j: number, reach: number): number | null {
  let best: number | null = null, most = reach * 1.6;
  for (let q = 0; q < 8; q++) {
    const a = (q * Math.PI) / 4, dx = Math.sin(a), dz = Math.cos(a);
    let water = 0;
    for (let s = 1; s <= reach; s++) for (const w of [-2, 0, 2]) {
      const x = Math.round(i + dx * s + dz * w), z = Math.round(j + dz * s - dx * w);
      if (x >= 0 && z >= 0 && x < f.n && z < f.n && f.kind[z * f.n + x] === KIND_SEA) water++;
    }
    if (water > most) { most = water; best = q * 45; }
  }
  return best;
}

function survey(f: MapField, rng: Rng): Ground {
  const { n } = f, land = [...f.kind.keys()].filter((k) => f.kind[k] === KIND_LAND), points: number[] = [], taken = new Uint8Array(n * n);
  // blue-noise candidates: at least two cells apart
  for (const k of rng.shuffle(land)) {
    const i = k % n, j = Math.floor(k / n);
    if (i < 3 || j < 3 || i > n - 4 || j > n - 4 || taken[k]) continue;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (Math.abs(a) + Math.abs(b) <= 3) taken[k + b * n + a] = 1;
    points.push(k);
  }
  return {
    wet: distanceTo((k) => f.kind[k] !== KIND_LAND, n), rangeNear: distanceTo((k) => f.range[k] === 1, n), rangeDeep: distanceTo((k) => f.range[k] !== 1, n),
    high: percentile(Float32Array.from(f.height), land), points, coast: rng.shuffle(land.filter((k) => f.shore[k]! <= 1)),
  };
}

/** Best free place for a type, or null. */
function choose(f: MapField, g: Ground, type: SiteType, placed: readonly Placement[], rng: Rng, scale: number, near?: Placement): { i: number; j: number; rotation: number } | null {
  const rule = SITE_RULES[type], r = (rule.radius * scale) / CELL, { n } = f;
  let best: { i: number; j: number; rotation: number } | null = null, top = -Infinity;
  for (const k of rule.coast ? g.coast : g.points) {
    const i = k % n, j = Math.floor(k / n), biome = MAP_BIOMES[f.biome[k]!]!, weight = rule.biomes[biome] ?? 0;
    if (rule.never && !weight) continue;
    if (!rule.coast && g.wet[k]! < r + 0.5) continue;
    // next to the mountains, not in the middle of them
    if (g.rangeDeep[k]! > (rule.range ? 2 : 0) && !rule.scenery) continue;
    let gap = Infinity;
    for (const p of placed) gap = Math.min(gap, Math.hypot(p.i - i, p.j - j) - r - p.radius / CELL);
    if (gap < 1.5) continue;
    let rotation = 0;
    if (rule.coast) { const s = seaward(f, i, j, Math.ceil(r * 1.3)); if (s === null) continue; rotation = s; }
    const score = weight + rng.next() * 0.5 + Math.min(gap / n, 0.3) * 4 * rule.apart
      + (rule.water ?? 0) * Math.max(0, 1 - (g.wet[k]! - r) / 8) + (rule.range ?? 0) * Math.max(0, 1 - Math.max(0, g.rangeNear[k]! - r) / 10) + (rule.high ?? 0) * g.high[k]!
      - (near ? (Math.hypot(near.i - i, near.j - j) / n) * 20 : 0);
    if (score > top) { top = score; best = { i, j, rotation }; }
  }
  return best;
}

const fraction = (v: number, n: number): number => Math.min(n - 1, Math.max(0, v * n - 0.5));
/** Nearest cell of open sea, for ships and monsters. */
function nearestSea(f: MapField, i: number, j: number): { i: number; j: number } {
  let best = { i, j }, d = Infinity;
  for (let k = 0; k < f.n * f.n; k++) {
    if (f.kind[k] !== KIND_SEA || f.shore[k]! < 3) continue;
    const e = Math.hypot((k % f.n) - i, Math.floor(k / f.n) - j);
    if (e < d) { d = e; best = { i: k % f.n, j: Math.floor(k / f.n) }; }
  }
  return best;
}

/** Ground that must exist under the landmarks. */
export function forcedGround(o: MapOptions): { i: number; j: number; radius: number }[] {
  const n = Math.round(o.size / CELL), scale = miniScale(o.size);
  return o.landmarks.flatMap((l) => {
    const type = l.type ?? typeOfId(l.id), rule = SITE_RULES[type];
    if (l.u === undefined || l.v === undefined || rule.sea) return [];
    return [{ i: fraction(l.u, n), j: fraction(l.v, n), radius: rule.coast ? 1.5 : (rule.radius * scale) / CELL + 1 }];
  });
}
/** "city-2" -> "city". */
export function typeOfId(id?: string): SiteType {
  const t = (id ?? '').replace(/-\d+$/, '');
  return t in SITE_RULES ? (t as SiteType) : 'marker';
}

/** Places the generated sites; the landmarks come later, see `applyLandmarks`. */
export function placeSites(f: MapField, o: MapOptions): Placement[] {
  const rng = new Rng(o.seed).fork('sites'), g = survey(f, rng.fork('survey')), scale = miniScale(o.size), out: Placement[] = [], used = new Map<SiteType, number>();
  const add = (type: SiteType): boolean => {
    const id = `${type}-${(used.get(type) ?? 0) + 1}`, at = choose(f, g, type, out, rng.fork(id), scale);
    if (at) { out.push({ id, type, ...at, radius: SITE_RULES[type].radius * scale }); used.set(type, (used.get(type) ?? 0) + 1); }
    return at !== null;
  };
  for (let c = 0; c < o.cities; c++) add('city');
  for (let c = 0; c < o.fortresses; c++) add(c % 2 ? 'fortress' : 'castle');
  for (let c = 0; c < o.towns; c++) add('town');
  let left = o.pois;
  for (let round = 0; round < 4 && left > 0; round++) for (const type of POI_TYPES) if (left > 0 && !(round && type === 'volcano') && add(type)) left--;
  for (let c = 0; c < o.villages; c++) add('village');
  return out;
}

/** True when the ground under a generated site is gone after the sculpting. */
function flooded(f: MapField, p: Placement): boolean {
  let water = 0;
  if (SITE_RULES[p.type].coast) return f.kind[p.j * f.n + p.i] !== KIND_LAND || seaward(f, p.i, p.j, 5) === null;
  disc(f.n, p.i, p.j, p.radius / CELL - 1, (k) => { if (f.kind[k] === KIND_SEA) water++; });
  return water > 0;
}

/**
 * Adds or overrides sites and moves only the generated ones that are in the way or under water. That way adding or moving
 * one landmark leaves the rest of the map where it was.
 */
export function applyLandmarks(f: MapField, o: MapOptions, out: Placement[]): void {
  if (!o.landmarks.length && !o.terrainEdits.length) return;
  const rng = new Rng(o.seed).fork('landmarks'), g = survey(f, rng.fork('survey')), scale = miniScale(o.size);
  const nextId = (type: SiteType): string => { let c = 1; while (out.some((s) => s.id === `${type}-${c}`)) c++; return `${type}-${c}`; };
  for (const l of o.landmarks) {
    let p = l.id ? out.find((s) => s.id === l.id) : undefined;
    const type = l.type ?? p?.type ?? typeOfId(l.id), rule = SITE_RULES[type];
    if (!p) {
      const id = l.id ?? nextId(type), at = l.u === undefined || l.v === undefined ? choose(f, g, type, out, rng.fork(id), scale) : { i: 0, j: 0, rotation: 0 };
      if (!at) continue;
      p = { id, type, ...at, radius: 0 };
      out.push(p);
    }
    p.type = type; p.radius = rule.radius * scale; p.fixed = true;
    if (l.name) p.name = l.name;
    if (l.u !== undefined && l.v !== undefined) { p.i = fraction(l.u, f.n); p.j = fraction(l.v, f.n); p.rotation = 0; }
    if (rule.sea && f.kind[Math.round(p.j) * f.n + Math.round(p.i)] !== KIND_SEA) Object.assign(p, nearestSea(f, p.i, p.j));
    if (rule.coast) p.rotation = seaward(f, Math.round(p.i), Math.round(p.j), 5) ?? p.rotation;
  }
  for (const p of out.filter((s) => !s.fixed)) {
    const others = out.filter((s) => s !== p), hit = others.some((s) => s.fixed && Math.hypot(s.i - p.i, s.j - p.j) * CELL < s.radius + p.radius + 0.4);
    if (!hit && !flooded(f, p)) continue;
    const at = choose(f, g, p.type, others, rng.fork(`move-${p.id}`), scale, p);
    if (at) Object.assign(p, at); else out.splice(out.indexOf(p), 1);
  }
}
export const biomeAt = (f: MapField, i: number, j: number) => MAP_BIOMES[f.biome[Math.round(j) * f.n + Math.round(i)]!] ?? MAP_BIOMES[biomeIndex('plains')]!;
