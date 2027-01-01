/** The country around a map: the same landform going on in ever larger blocks, with its own woods, bushes, rocks and grass. Pure geometry; `render/backdrop.ts` draws it. */
import type { BufferGeometry } from 'three';
import { compileGrid, lightBlueprint } from '../core/compile.js';
import { clamp, lerp, smoothstep } from '../core/math.js';
import { getGenerator, hasGenerator, resolveGeneratorParams } from '../core/registry.js';
import { Rng } from '../core/rng.js';
import type { BackdropSpec, JsonValue, RGB, TextureRef, Vec3 } from '../core/types.js';
import { BIOMES, biomeOf, cliffTexture, surfaceTexture } from '../terrain/biomes.js';
import { QuadList } from '../terrain/quad-list.js';
import type { Terrain } from '../terrain/index.js';
import { WATER_SINK } from '../terrain/mesher.js';
import { LandNoise } from '../terrain/noise.js';
import { textureSampler } from '../textures/registry.js';
import { floraOf, type FloraLayer } from './flora.js';

/** Many copies of one simplified model. `rotation` in degrees; `tone` multiplies the colour. */
export interface BackdropInstances { asset: string; voxelSize: number; geometry: BufferGeometry; items: { position: Vec3; rotation: number; scale: number; tone: number }[] }
/** Metres, in the space of the terrain. `land` and `water` have one geometry per side of the map. */
export interface BackdropData { land: BufferGeometry[]; water: BufferGeometry[]; instances: BackdropInstances[] }

/** Block size in metres and where the band ends: at least so many metres, or this share of the distance (up to `WIDE` metres of it: further away small blocks are wasted). */
const BANDS = [[0.5, 14, 0.03], [1, 40, 0.09], [2, 110, 0.26], [4, 230, 0.55], [8, 0, 1]] as const;
const BLEND = 45, WIDE = 600;
/** Under this much water the ground is one plain colour, so open sea costs next to nothing. */
const DEEP = 4.5;

const means = new Map<string, RGB>();
/** Mean colour of a texture: from far away that is most of what one sees. */
function mean(ref: TextureRef): RGB {
  const key = typeof ref === 'string' ? ref : JSON.stringify(ref);
  let c = means.get(key);
  if (!c) { const s = textureSampler(ref); c = [0, 0, 0]; for (let i = 0; i < 64; i++) { const v = s.sample(i * 3, 0, (i * 7) % 31); for (let k = 0; k < 3; k++) c[k]! += v[k]! / 64; } means.set(key, c); }
  return c;
}

class Land {
  private readonly voxel: number;
  private readonly noise: LandNoise;
  private readonly patches: LandNoise;
  readonly hx: number; readonly hz: number; readonly sea: number | null;
  constructor(private readonly t: Terrain, private readonly hills: number, private readonly distance: number) {
    this.voxel = t.voxelSize; this.hx = t.spec.size[0] / 2; this.hz = t.spec.size[1] / 2; this.sea = t.columns.field.waterLevel;
    this.noise = new LandNoise((t.spec.seed | 0) + 9001); this.patches = new LandNoise((t.spec.seed | 0) + 4021);
  }
  /** Distance outside the map. */
  out(x: number, z: number): number { return Math.hypot(Math.max(0, Math.abs(x) - this.hx), Math.max(0, Math.abs(z) - this.hz)); }
  private edge(x: number, z: number): [number, number] { const m = this.t.voxelSize / 2; return [clamp(x, m - this.hx, this.hx - m), clamp(z, m - this.hz, this.hz - m)]; }
  height(x: number, z: number): number {
    const { field } = this.t.columns, d = this.out(x, z), [bx, bz] = this.edge(x, z);
    let h = field.height(x, z);
    // leaves the map exactly at its height, edits and rivers included
    if (d < BLEND) h += (this.t.height(bx, bz) - field.height(bx, bz)) * (1 - smoothstep(0, BLEND, d));
    const rise = smoothstep(0.08, 0.75, d / this.distance) * this.hills;
    if (rise) h += rise * (0.35 + 0.9 * (this.noise.fbm(x, z, 130, 3) * 0.5 + 0.5)) * (this.sea === null ? 1 : smoothstep(-0.5, 4, h - this.sea));
    return h;
  }
  /** Water over a point, or null: the sea, or a river that has just left the map. */
  water(x: number, z: number, h: number): number | null {
    if (this.sea !== null && h < this.sea) return this.sea;
    if (this.out(x, z) > BLEND * 0.6) return null;
    const w = this.t.waterSurface(...this.edge(x, z));
    return w !== null && w > h ? w : null;
  }
  /** Texture of the ground, chosen by the same rules as inside the map. */
  surface(x: number, z: number, h: number, slope: number): TextureRef {
    const { field } = this.t.columns, id = field.biome(x, z, h);
    return field.surface?.(x, z, h, slope) ?? surfaceTexture(biomeOf(id), { x, z, height: h, slope, aboveWater: this.sea === null ? null : h - this.sea, snowLine: field.snowLine, patch: BIOMES[id]?.patch ? this.patches.fbm(x, z, 26, 3) : 0 });
  }
  /** Colour of one block: the very voxel of the texture close to the map, calmer further away. */
  color(ref: TextureRef, x: number, y: number, z: number, cell: number): RGB {
    const s = this.voxel, v = textureSampler(ref).sample(Math.floor(x / s), Math.floor(y / s), Math.floor(z / s)), m = mean(ref), k = cell <= 1 ? 1 : cell <= 2 ? 0.75 : 0.5;
    return [lerp(m[0], v[0]!, k), lerp(m[1], v[1]!, k), lerp(m[2], v[2]!, k)];
  }
  /** What shows on the side of a block, `depth` metres below its top. */
  cliff(ref: TextureRef, x: number, y: number, z: number, h: number): TextureRef {
    const s = this.voxel;
    return cliffTexture(biomeOf(this.biome(x, z, h)), ref, Math.floor((h - y) / s), Math.floor(y / s), Math.floor(x / s), Math.floor(z / s), s);
  }
  biome(x: number, z: number, h: number): string { return this.t.columns.field.biome(x, z, h); }
}

/** One side of one band as terraced blocks. */
function strip(land: Land, ground: QuadList, water: QuadList, x0: number, x1: number, z0: number, z1: number, cell: number): void {
  const nx = Math.max(1, Math.round((x1 - x0) / cell)), nz = Math.max(1, Math.round((z1 - z0) / cell)), dx = (x1 - x0) / nx, dz = (z1 - z0) / nz, step = Math.max(cell / 4, 0.25), W = nx + 2;
  const h = new Float64Array(W * (nz + 2)), at = (i: number, j: number): number => h[(j + 1) * W + i + 1]!;
  for (let j = -1; j <= nz; j++) for (let i = -1; i <= nx; i++) h[(j + 1) * W + i + 1] = Math.round(land.height(x0 + (i + 0.5) * dx, z0 + (j + 0.5) * dz) / step) * step;
  // flat neighbours of one colour join along X
  type Run = { from: number; to: number; y: number; ref: TextureRef | null; shade: number };
  const end = (list: QuadList, r: Run | null, Z0: number, Z1: number): null => { if (r) list.add([r.from, r.y, Z0, r.from, r.y, Z1, r.to, r.y, Z1, r.to, r.y, Z0], [0, 1, 0], mean(r.ref ?? 'water'), r.shade); return null; };
  const extend = (list: QuadList, r: Run | null, next: Run, Z0: number, Z1: number): Run => { if (r && r.y === next.y && r.ref === next.ref && r.shade === next.shade) { r.to = next.to; return r; } end(list, r, Z0, Z1); return next; };
  let bedRun: Run | null = null, seaRun: Run | null = null;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const X0 = x0 + i * dx, X1 = X0 + dx, Z0 = z0 + j * dz, Z1 = Z0 + dz, x = X0 + dx / 2, z = Z0 + dz / 2, y = at(i, j), last = i === nx - 1;
    const slope = Math.max(Math.abs(at(i + 1, j) - at(i - 1, j)) / (2 * dx), Math.abs(at(i, j + 1) - at(i, j - 1)) / (2 * dz)), ref = land.surface(x, z, y, slope), w = land.water(x, z, y);
    if (w !== null && w - y >= DEEP) bedRun = extend(ground, bedRun, { from: X0, to: X1, y, ref, shade: 1 }, Z0, Z1);
    else { bedRun = end(ground, bedRun, Z0, Z1); ground.add([X0, y, Z0, X0, y, Z1, X1, y, Z1, X1, y, Z0], [0, 1, 0], land.color(ref, x, y - 0.01, z, cell)); }
    seaRun = w === null ? end(water, seaRun, Z0, Z1) : extend(water, seaRun, { from: X0, to: X1, y: w, ref: null, shade: depthShade(w - y) }, Z0, Z1);
    if (last) { bedRun = end(ground, bedRun, Z0, Z1); seaRun = end(water, seaRun, Z0, Z1); }
    // sides reach a little lower where another band begins, so no gap shows
    const side = (n: number, edge: boolean): number => (edge ? Math.min(n, y) - cell : n);
    const wall = (low: number, put: (a: number, b: number, c: RGB) => void): void => {
      // tall sides show their layers of earth and rock
      const rows = Math.min(6, Math.max(1, Math.round((y - low) / Math.max(step, 0.5))));
      for (let k = 0; k < rows; k++) { const top = lerp(y, low, k / rows), foot = lerp(y, low, (k + 1) / rows), m = Math.max(foot, top - step / 2) - 0.01; put(foot, top, land.color(k === 0 && cell >= 1 ? ref : land.cliff(ref, x, m, z, y), x, m, z, cell)); }
    };
    const e = side(at(i + 1, j), i === nx - 1), f = side(at(i - 1, j), i === 0), g = side(at(i, j + 1), j === nz - 1), b = side(at(i, j - 1), j === 0);
    if (e < y) wall(e, (a, t, c) => ground.add([X1, a, Z1, X1, a, Z0, X1, t, Z0, X1, t, Z1], [1, 0, 0], c));
    if (f < y) wall(f, (a, t, c) => ground.add([X0, a, Z0, X0, a, Z1, X0, t, Z1, X0, t, Z0], [-1, 0, 0], c));
    if (g < y) wall(g, (a, t, c) => ground.add([X0, a, Z1, X1, a, Z1, X1, t, Z1, X0, t, Z1], [0, 0, 1], c));
    if (b < y) wall(b, (a, t, c) => ground.add([X1, a, Z0, X0, a, Z0, X0, t, Z0, X1, t, Z0], [0, 0, -1], c));
  }
}
/** Same darkening with depth as the water of the map. */
const depthShade = (d: number): number => (d < 0.8 ? 1.22 : d < 2 ? 1.02 : d < 4.5 ? 0.86 : 0.72);

/** How things of one kind are scattered. */
interface Scatter { name: string; gap: number; reach: number; limit: number; amount: number; layer(biome: string): FloraLayer | undefined; small: boolean }
/** Largest voxel in metres by distance from the map. */
const COARSE = [[8, 0.3], [45, 0.6], [110, 0.8], [190, 1.3], [Infinity, 1.7]] as const;

/** Plants and rocks of the biome, from the real models in larger voxels. */
function plant(land: Land, seed: number, s: Scatter, out: BackdropInstances[]): void {
  if (s.amount <= 0) return;
  const rng = new Rng(seed).fork(`backdrop-${s.name}`), groves = new LandNoise(seed + 77), lists = new Map<string, { asset: string; params: Record<string, JsonValue>; coarse: number; items: BackdropInstances['items'] }>();
  const few = s.name === 'mid', spots: [number, number, number][] = [], X = land.hx + s.reach, Z = land.hz + s.reach;
  for (let x = -X; x < X; x += s.gap) for (let z = -Z; z < Z; z += s.gap) {
    const px = x + rng.range(0, s.gap), pz = z + rng.range(0, s.gap), d = land.out(px, pz);
    if (d > (s.small ? 0.8 : 2.5) && d < s.reach) spots.push([px, pz, d]);
  }
  // woods thin out with the distance when there would be too many
  const share = Math.min(1, (s.limit * 2.2) / Math.max(1, spots.length));
  let placed = 0;
  for (const [x, z, d] of spots) {
    if (placed >= s.limit) break;
    if (!rng.chance(clamp(share * lerp(1.7, 0.65, d / s.reach), 0, 1))) continue;
    const h = land.height(x, z), layer = s.layer(land.biome(x, z, h));
    if (!layer || land.water(x, z, h) !== null || (land.sea !== null && h < land.sea + 0.8)) continue;
    const clump = smoothstep(0.45, 0.6, groves.fbm(x, z, 38, 3) * 0.5 + 0.5);
    if (!rng.chance(Math.min(1, s.amount * layer.cover * lerp(1, clump * 1.7, layer.clump)))) continue;
    const low = Math.min(h, land.height(x + 0.6, z), land.height(x - 0.6, z), land.height(x, z + 0.6), land.height(x, z - 0.6));
    if (s.small && h - low > 0.6) continue;
    const known = layer.items.filter((i) => hasGenerator(i.asset));
    if (!known.length) continue;
    const item = rng.weighted(known.map((i) => [i, i.weight] as const)), level = COARSE.findIndex(([end]) => d < end), v = rng.int(0, Math.min(level >= 3 ? 0 : level === 2 || few ? 1 : 2, (item.variants?.length ?? 1) - 1));
    // a mesh per side of the map, so what is behind the camera is not drawn; not worth it for the few and the far
    const sector = few || level > 2 ? 0 : Math.abs(x) / land.hx > Math.abs(z) / land.hz ? (x > 0 ? 1 : 2) : z > 0 ? 3 : 4, key = `${item.asset}/${item.id}/${v}/${level}/${sector}`;
    let l = lists.get(key);
    if (!l) lists.set(key, l = { asset: item.asset, params: item.variants?.[v] ?? {}, coarse: COARSE[level]![1], items: [] });
    l.items.push({ position: [x, low - (s.small ? 0.05 : 0.25), z], rotation: rng.int(0, 3) * 90, scale: rng.range(0.85, 1.2), tone: rng.range(0.88, 1.12) });
    placed++;
  }
  const shapes = new Map<string, { geometry: BufferGeometry; size: number } | null>();
  for (const { asset, params, coarse, items } of lists.values()) {
    const key = `${asset}${JSON.stringify(params)}${coarse}`;
    let shape = shapes.get(key);
    if (shape === undefined) { shape = simplified(asset, params, coarse, seed); shapes.set(key, shape); }
    if (shape) out.push({ asset, voxelSize: shape.size, geometry: shape.geometry, items });
  }
}
function simplified(asset: string, params: Record<string, JsonValue>, coarse: number, seed: number): { geometry: BufferGeometry; size: number } | null {
  const def = getGenerator(asset);
  if (def.kind !== 'model') return null;
  const r = resolveGeneratorParams(def, params), full = def.build(r.values, { seed: r.seed, rng: new Rng(seed) }), bp = lightBlueprint(full);
  let f = 1;
  while (bp.voxelSize * f * 2 <= coarse + 1e-9) f *= 2;
  const grid = compileGrid(bp, { seed: r.seed });
  return { geometry: (f > 1 ? grid.reduce(f, bp === full ? 0.2 : 0.06) : grid).geometry(bp.voxelSize * f), size: bp.voxelSize * f };
}

/** `buildBackdrop` in slices, for pages that must keep responding. */
export function* backdropSteps(terrain: Terrain, spec: BackdropSpec = {}): Generator<void, BackdropData> {
  const distance = clamp(spec.distance ?? 420, 20, 2000), land = new Land(terrain, spec.hills ?? 34, distance), { hx, hz } = land, seed = terrain.spec.seed | 0, trees = spec.trees ?? 1, cover = spec.undergrowth ?? 1;
  const sides = Array.from({ length: 4 }, () => ({ ground: new QuadList(), water: new QuadList() }));
  let a = 0;
  for (const [cell, least, share] of BANDS) {
    const b = Math.min(share === 1 ? Infinity : distance, Math.max(a + cell, Math.round(Math.max(share === 1 ? distance : Math.min(least, distance * 0.6), Math.min(distance, WIDE) * share) / 8) * 8)), X = hx + b, Z = hz + b, x = hx + a, z = hz + a;
    if (b <= a) continue;
    const put = (s: number, x0: number, x1: number, z0: number, z1: number): void => strip(land, sides[s]!.ground, sides[s]!.water, x0, x1, z0, z1, cell);
    put(0, x, X, -Z, Z); yield; put(1, -X, -x, -Z, Z); yield; put(2, -x, x, z, Z); yield; put(3, -x, x, -Z, -z); yield;
    a = b;
  }
  const instances: BackdropInstances[] = [];
  plant(land, seed, { name: 'trees', gap: 6.2, reach: Math.min(distance, 330), limit: 5000, amount: trees, small: false, layer: (b) => floraOf(b).trees }, instances); yield;
  plant(land, seed + 1, { name: 'mid', gap: 5.5, reach: Math.min(distance, 90), limit: 1500, amount: cover, small: false, layer: (b) => floraOf(b).mid }, instances); yield;
  plant(land, seed + 2, { name: 'grass', gap: 1.5, reach: Math.min(distance, 34), limit: 5000, amount: cover, small: true, layer: grassOf }, instances);
  const geometries = (k: 'ground' | 'water'): BufferGeometry[] => sides.flatMap((s) => (s[k].empty ? [] : [s[k].geometry(k === 'water' ? -WATER_SINK * terrain.voxelSize : 0)]));
  return { land: geometries('ground'), water: geometries('water'), instances };
}
/** Clumps of the grass that grows in the meadows of the biome. */
function grassOf(biome: string): FloraLayer | undefined {
  const m = floraOf(biome).meadow;
  if (!m) return undefined;
  const clump = (k: number): Record<string, JsonValue> => ({ width: 1.8, depth: 1.8, style: m.style, height: Math.round(m.height * k * 100) / 100 });
  return { cover: Math.min(1, m.cover * 1.5), clump: 0.85, items: [{ asset: 'grass-field', weight: 1, variants: [clump(0.9), clump(0.6), clump(0.4)] }] };
}
/** Everything around a terrain, ready to draw or export. It is scenery: no collision, and nothing in it can be picked. */
export function buildBackdrop(terrain: Terrain, spec: BackdropSpec = {}): BackdropData {
  const steps = backdropSteps(terrain, spec);
  for (;;) { const r = steps.next(); if (r.done) return r.value; }
}
/** Changes only when the scenery would: edits in the middle of the map do not count, edits at its border do. */
export function backdropKey(terrain: Terrain, spec: BackdropSpec): string {
  const { preset, seed, size: [w, d], params, voxelSize } = terrain.spec, edge: number[] = [], m = terrain.voxelSize / 2;
  const add = (x: number, z: number): void => { edge.push(terrain.height(x, z), terrain.waterSurface(x, z) ?? -999); };
  for (let x = -w / 2 + m; x < w / 2; x += 1) { add(x, -d / 2 + m); add(x, d / 2 - m); }
  for (let z = -d / 2 + m; z < d / 2; z += 1) { add(-w / 2 + m, z); add(w / 2 - m, z); }
  return JSON.stringify([spec, preset, seed, w, d, params, voxelSize, edge]);
}
