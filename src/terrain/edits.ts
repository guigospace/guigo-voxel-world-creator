import { distanceToShape, lerp, rotate2, shapeCenter, smoothstep } from '../core/math.js';
import { hash2 } from '../core/rng.js';
import type { Shape2D, TerrainEdit, TextureRef, Vec2 } from '../core/types.js';
import { PolylineIndex, resample, smoothProfile } from './polyline.js';

/** Ground column being edited. `water` = surface of a river here (NaN = none); `paint` = texture index (-1 = natural). */
export interface Column { h: number; water: number; paint: number }
export interface PreparedEdit { x0: number; z0: number; x1: number; z1: number; apply(x: number, z: number, c: Column): void }
/** What an edit may ask about the ground as left by the previous edits. */
export interface EditContext {
  voxelSize: number;
  waterLevel: number | null;
  probe(x: number, z: number): Column;
  texture(ref: TextureRef): number;
}

/** Water deeper than this is never filled by a road. */
export const FORD_DEPTH = 1;
const MAX_SHOULDER = 10;

export function shapeBounds(s: Shape2D, pad: number): [number, number, number, number] {
  if (s.shape === 'circle') return [s.x - s.radius - pad, s.z - s.radius - pad, s.x + s.radius + pad, s.z + s.radius + pad];
  const pts: Vec2[] = s.shape === 'polygon' ? s.points : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const [x, z] = rotate2((a! * s.width) / 2, (b! * s.depth) / 2, s.rotation ?? 0); return [s.x + x, s.z + z]; });
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  return [Math.min(...xs) - pad, Math.min(...zs) - pad, Math.max(...xs) + pad, Math.max(...zs) + pad];
}

function prepareArea(e: Extract<TerrainEdit, { type: 'flatten' | 'raise' | 'paint' }>, ctx: EditContext): PreparedEdit {
  if (e.type === 'flatten' && (e.falloff === 'auto' || e.keep)) return prepareLevel(e, ctx);
  const falloff = Math.max(0, Number(e.falloff ?? 0)), [x0, z0, x1, z1] = shapeBounds(e.area, falloff);
  const weight = (x: number, z: number): number => { const d = distanceToShape(e.area, x, z); return d <= 0 ? 1 : falloff ? 1 - smoothstep(0, falloff, d) : 0; };
  if (e.type === 'raise') return { x0, z0, x1, z1, apply(x, z, c) { c.h += e.amount * weight(x, z); } };
  if (e.type === 'paint') {
    const tex = ctx.texture(e.texture);
    // the soft border is dithered
    return { x0, z0, x1, z1, apply(x, z, c) { const k = weight(x, z); if (k >= 1 || (k > 0 && hash2(Math.floor(x * 4), Math.floor(z * 4), 31) < k)) c.paint = tex; } };
  }
  const s = ctx.voxelSize, target = e.height ?? Math.round(ctx.probe(...shapeCenter(e.area)).h / s) * s;
  return { x0, z0, x1, z1, apply(x, z, c) { const k = weight(x, z); if (k) c.h = lerp(c.h, target, k); } };
}

/** Metres of soft border per metre of height difference: the steepest point of the blend stays near 35 degrees. */
const EASE = 2.2;
const MAX_BORDER = 34;
const borderOf = (difference: number, least: number): number => Math.min(MAX_BORDER, Math.max(least, Math.abs(difference) * EASE));

/** `flatten` with an automatic border and/or part of the natural relief kept. */
/** Metres from a river within which levelled ground comes back to its natural height. */
const SHORE = 16;
/** Distance to the nearest water already there (up to SHORE), or null when there is none in these bounds. */
function shoreDistance(ctx: EditContext, x0: number, z0: number, x1: number, z1: number): ((x: number, z: number) => number) | null {
  const step = 1.5, ax = x0 - SHORE, az = z0 - SHORE, nx = Math.ceil((x1 - x0 + SHORE * 2) / step) + 1, nz = Math.ceil((z1 - z0 + SHORE * 2) / step) + 1, dist = new Float32Array(nx * nz).fill(SHORE * 2);
  let wet = false;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const p = ctx.probe(ax + i * step, az + j * step); if (p.water > p.h) { dist[j * nx + i] = 0; wet = true; } }
  if (!wet) return null;
  // two sweeps carry the distance across the grid
  const pull = (k: number, i: number, j: number, cost: number): void => { if (i >= 0 && j >= 0 && i < nx && j < nz) dist[k] = Math.min(dist[k]!, dist[j * nx + i]! + cost); }, side = step, diagonal = step * Math.SQRT2;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; pull(k, i - 1, j, side); pull(k, i, j - 1, side); pull(k, i - 1, j - 1, diagonal); pull(k, i + 1, j - 1, diagonal); }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; pull(k, i + 1, j, side); pull(k, i, j + 1, side); pull(k, i + 1, j + 1, diagonal); pull(k, i - 1, j + 1, diagonal); }
  return (x, z) => {
    const u = Math.min(nx - 1.001, Math.max(0, (x - ax) / step)), v = Math.min(nz - 1.001, Math.max(0, (z - az) / step)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * nx + i;
    // the first step beside the water stays as it is
    return Math.max(0, (dist[k]! * (1 - f) + dist[k + 1]! * f) * (1 - g) + (dist[k + nx]! * (1 - f) + dist[k + nx + 1]! * f) * g - step);
  };
}
function prepareLevel(e: Extract<TerrainEdit, { type: 'flatten' }>, ctx: EditContext): PreparedEdit {
  const s = ctx.voxelSize, auto = e.falloff === 'auto', fixed = auto ? 4 : Math.max(0, Number(e.falloff ?? 0)), change = 1 - Math.min(1, Math.max(0, e.keep ?? 0));
  const target = e.height ?? Math.round(ctx.probe(...shapeCenter(e.area)).h / s) * s, sea = ctx.waterLevel;
  let reach = fixed;
  if (auto) {
    // only as far as the ground really needs
    const [a, b, c, d] = shapeBounds(e.area, MAX_BORDER), step = Math.max(2, Math.min(c - a, d - b) / 24);
    for (let x = a; x <= c; x += step) for (let z = b; z <= d; z += step) {
      const need = borderOf((target - ctx.probe(x, z).h) * change, fixed);
      if (need > reach && distanceToShape(e.area, x, z) < need) reach = need;
    }
    reach = Math.min(MAX_BORDER, reach + step);
  }
  const [x0, z0, x1, z1] = shapeBounds(e.area, reach), shore = auto ? shoreDistance(ctx, x0, z0, x1, z1) : null;
  return { x0, z0, x1, z1, apply(x, z, c) {
    const move = (target - c.h) * change, d = distanceToShape(e.area, x, z);
    if (!move) return;
    let k = d <= 0 ? 1 : 0;
    if (d > 0) { const w = auto ? borderOf(move, fixed) : fixed; if (d >= w) return; k = 1 - smoothstep(0, w, d); }
    if (auto) {
      // rivers keep their banks and the ground near the sea comes down to it by itself
      if (c.water > c.h) return;
      if (shore) k *= smoothstep(0, Math.min(SHORE, 2.2 * Math.abs(move)), shore(x, z));
      if (move > 0 && sea !== null) k *= smoothstep(-0.5, 2.5, c.h - sea);
    }
    c.h += move * k;
  } };
}

/** Pads under buildings. Where several borders meet, each one counts by its nearness, so a pad never bends its neighbour. */
function preparePads(e: Extract<TerrainEdit, { type: 'pads' }>, ctx: EditContext): PreparedEdit | null {
  const s = ctx.voxelSize, BIN = 12, LEAST = 1.5, bins = new Map<number, number[]>(), key = (x: number, z: number): number => Math.floor(x / BIN) * 100_003 + Math.floor(z / BIN);
  const snap = (h: number): number => Math.round(h / s) * s, dry = ctx.waterLevel === null ? -Infinity : ctx.waterLevel + s, bounds = [Infinity, Infinity, -Infinity, -Infinity];
  const pads = e.pads.map((p) => {
    const area: Shape2D = { shape: 'rect', x: p.x, z: p.z, width: p.width, depth: p.depth, rotation: p.rotation ?? 0 }, at = (lx: number, lz: number): number => { const [x, z] = rotate2(lx, lz, p.rotation ?? 0); return ctx.probe(p.x + x, p.z + z).h; };
    // mostly the height of the door, so the street and the threshold meet
    const height = p.height ?? Math.max(snap(at(0, p.depth / 2) * 0.7 + at(0, 0) * 0.3), dry);
    let most = 0;
    for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0, 0.5]) most = Math.max(most, Math.abs(height - at(a * p.width, b * p.depth)));
    return { area, height, reach: borderOf(most * 1.5 + s, LEAST) };
  });
  pads.forEach((p, i) => {
    const [x0, z0, x1, z1] = shapeBounds(p.area, p.reach);
    bounds[0] = Math.min(bounds[0]!, x0); bounds[1] = Math.min(bounds[1]!, z0); bounds[2] = Math.max(bounds[2]!, x1); bounds[3] = Math.max(bounds[3]!, z1);
    for (let x = Math.floor(x0 / BIN) * BIN; x <= x1; x += BIN) for (let z = Math.floor(z0 / BIN) * BIN; z <= z1; z += BIN) { const k = key(x, z), l = bins.get(k); if (l) l.push(i); else bins.set(k, [i]); }
  });
  if (!pads.length) return null;
  return { x0: bounds[0]!, z0: bounds[1]!, x1: bounds[2]!, z1: bounds[3]!, apply(x, z, c) {
    const near = bins.get(key(x, z));
    if (!near || !Number.isNaN(c.water) && c.water > c.h) return;
    let sum = 0, weights = 0;
    for (const i of near) {
      const p = pads[i]!, d = distanceToShape(p.area, x, z), move = p.height - c.h;
      if (d <= 0) { c.h = p.height; return; }
      const w = Math.min(p.reach, borderOf(move, LEAST));
      if (d >= w) continue;
      const k = 1 - smoothstep(0, w, d), weight = k / (d * d);
      sum += move * k * weight; weights += weight;
    }
    if (weights) c.h += sum / weights;
  } };
}

const SOFT = /dirt|mud|sand|gravel|grass|snow|ash|moss/;
function preparePath(e: Extract<TerrainEdit, { type: 'path' }>, ctx: EditContext): PreparedEdit {
  const s = ctx.voxelSize, half = e.width / 2, tex = ctx.texture(e.texture), line = resample(e.points, Math.max(s, 1)), soft = e.width >= 2 && SOFT.test(typeof e.texture === 'string' ? e.texture : e.texture.id) ? 0.35 : 0;
  const deep = new Uint8Array(line.length);
  let heights = line.map(([x, z], i) => {
    const c = ctx.probe(x, z), surface = c.water > c.h ? c.water : ctx.waterLevel !== null && ctx.waterLevel > c.h ? ctx.waterLevel : null;
    if (surface === null) return c.h;
    if (surface - c.h > FORD_DEPTH) deep[i] = 1;
    return surface + s;
  });
  if (e.smooth !== false) heights = smoothProfile(smoothProfile(heights, 5), 3);
  const index = new PolylineIndex(line, half + soft + (e.smooth === false ? 0 : MAX_SHOULDER));
  return {
    x0: index.x0, z0: index.z0, x1: index.x1, z1: index.z1,
    apply(x, z, c) {
      const n = index.nearest(x, z);
      if (!n) return;
      const i = n.segment, j = Math.min(i + 1, line.length - 1), d = n.distance - half;
      if (deep[i] || deep[j]) return;
      const surface = c.water > c.h ? c.water : ctx.waterLevel ?? -Infinity;
      if (surface - c.h > FORD_DEPTH) return;
      const inside = d <= (soft ? (hash2(Math.floor(x / s), Math.floor(z / s), 13) - 0.5) * 2 * soft : 0);
      if (inside) c.paint = tex;
      if (e.smooth === false) return;
      const h = lerp(heights[i]!, heights[j]!, n.t);
      if (d <= 0) { c.h = h; return; }
      // cuttings and embankments at about 45 degrees; a slope that would run further than MAX_SHOULDER stays a cliff
      const wet = surface > c.h;
      if (c.h > h + d) { if (c.h - h < MAX_SHOULDER * 1.6) c.h = h + d; } else if (c.h < h - d && !(wet && d > 1)) { if (h - c.h < MAX_SHOULDER * 1.6) c.h = h - d; }
    },
  };
}

/** River with an optional width per point (natural rivers grow downstream). */
export type RiverInput = Extract<TerrainEdit, { type: 'river' }> & { widths?: number[] };
export function prepareRiver(e: RiverInput, ctx: EditContext): PreparedEdit & { lowest: number } {
  const s = ctx.voxelSize, depth = Math.max(s, e.depth ?? 2), step = 1.5, line = resample(e.points, step), maxHalf = Math.max(e.width, ...(e.widths ?? [])) / 2;
  const half = line.map((_, i) => (e.widths ? e.widths[Math.round((i / Math.max(1, line.length - 1)) * (e.widths.length - 1))]! : e.width) / 2);
  // ground at the lowest point of the cross-section, so the water never stands above its banks
  const ground = line.map(([x, z], i) => {
    const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!, dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1, r = half[i]! + 0.5;
    let low = Infinity;
    for (const k of [-1, 0, 1]) { const c = ctx.probe(x - (dz / len) * r * k, z + (dx / len) * r * k); low = Math.min(low, Number.isNaN(c.water) ? c.h : Math.max(c.h, c.water + s)); }
    return low;
  });
  const sea = ctx.waterLevel, n = line.length, first = e.points[0]!, last = e.points[e.points.length - 1]!, closed = e.points.length > 2 && Math.hypot(first[0] - last[0], first[1] - last[1]) < e.width;
  const surface = new Array<number>(n);
  const settle = (h: number): number => { const w = Math.floor((h - s) / s + 1e-6) * s; return sea !== null && w <= sea + 0.6 ? sea : w; };
  if (closed) surface.fill(settle(Math.min(...ground)));
  else {
    // the water runs from the higher end to the lower one and never climbs
    const down = ground[0]! >= ground[n - 1]!, at = (k: number): number => (down ? k : n - 1 - k);
    let low = Infinity;
    for (let k = 0; k < n; k++) { low = Math.min(low, ground[at(k)]!); surface[at(k)] = settle(low); }
  }
  const index = new PolylineIndex(line, maxHalf + MAX_SHOULDER), bed = ctx.texture('river_bed');
  return {
    lowest: Math.min(...surface), x0: index.x0, z0: index.z0, x1: index.x1, z1: index.z1,
    apply(x, z, c) {
      const hit = index.nearest(x, z);
      if (!hit) return;
      const i = hit.segment, j = Math.min(i + 1, n - 1), r = lerp(half[i]!, half[j]!, hit.t), w = Math.min(surface[i]!, surface[j]!), wet = sea !== null && c.h < sea;
      if (hit.distance <= r) {
        const k = hit.distance / r;
        c.h = Math.min(c.h, w - Math.max(s, depth * (1 - k * k * 0.75)));
        c.water = Number.isNaN(c.water) ? w : Math.min(c.water, w); c.paint = bed;
        return;
      }
      if (c.water > c.h) return;   // already inside another reach of the river
      const d = hit.distance - r;
      if (c.h > w + s + d * 0.9 && c.h - w < MAX_SHOULDER * 2.2) c.h = w + s + d * 0.9;
      else if (d < 1.5 && c.h < w + s && !(wet && w === sea)) c.h = w + s;
    },
  };
}

/** Prepares an edit against the ground left by the previous ones. Tunnels and hollows are handled apart (they carve the finished ground). */
export function prepareEdit(e: TerrainEdit, ctx: EditContext): PreparedEdit | null {
  switch (e.type) {
    case 'tunnel': case 'hollow': case 'cave': return null;
    case 'path': return e.points.length ? preparePath(e, ctx) : null;
    case 'pads': return preparePads(e, ctx);
    case 'river': return e.points.length ? prepareRiver(e, ctx) : null;
    default: return prepareArea(e, ctx);
  }
}
