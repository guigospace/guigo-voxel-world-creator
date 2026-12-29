import type { BufferGeometry } from 'three';
import { textureSampler, type TextureSampler } from '../textures/index.js';
import type { RGB, TerrainSampler, TextureRef } from '../core/types.js';
import { biomeOf, cliffTexture } from './biomes.js';
import { DRY } from './columns.js';
import { mergeRectangles, Palette, QuadBuilder } from './geometry.js';
import { createTerrain, isTerrain, type Terrain } from './sampler.js';
import type { Span } from './tunnels.js';

/** One renderable piece of terrain. Geometry follows the engine layout (position, normal, color; groups 0 lit, 1 glow). */
export interface TerrainMesh { kind: 'ground' | 'water'; geometry: BufferGeometry; position: [number, number, number]; voxelSize: number }

/** Columns per side of a terrain chunk. */
export const CHUNK_COLUMNS = 64;
/** Side of a chunk in metres. */
export const terrainChunkSize = (voxelSize = 0.5): number => CHUNK_COLUMNS * voxelSize;
/** Chunk indices that contain a point in metres. */
export const terrainChunkAt = (x: number, z: number, voxelSize = 0.5): { cx: number; cz: number } => ({ cx: Math.floor(x / terrainChunkSize(voxelSize)), cz: Math.floor(z / terrainChunkSize(voxelSize)) });
/** Column range of the map, `to` exclusive. */
const extent = (t: Terrain): { x: number; z: number } => ({ x: Math.ceil(t.spec.size[0] / t.voxelSize / 2 - 1e-6), z: Math.ceil(t.spec.size[1] / t.voxelSize / 2 - 1e-6) });
/** Every chunk of the map; with `near`, only those within `radius` metres of the point, closest first. */
export function listTerrainChunks(terrain: TerrainSampler, near?: { x: number; z: number; radius: number }): { cx: number; cz: number }[] {
  const t = isTerrain(terrain) ? terrain : createTerrain(terrain.spec), e = extent(t), S = terrainChunkSize(t.voxelSize), out: { cx: number; cz: number; d: number }[] = [];
  for (let cx = Math.floor(-e.x / CHUNK_COLUMNS); cx * CHUNK_COLUMNS < e.x; cx++) for (let cz = Math.floor(-e.z / CHUNK_COLUMNS); cz * CHUNK_COLUMNS < e.z; cz++) {
    const d = near ? Math.hypot(Math.max(cx * S - near.x, 0, near.x - (cx + 1) * S), Math.max(cz * S - near.z, 0, near.z - (cz + 1) * S)) : 0;
    if (!near || d <= near.radius) out.push({ cx, cz, d });
  }
  return out.sort((a, b) => a.d - b.d).map(({ cx, cz }) => ({ cx, cz }));
}

/** Water is drawn this fraction of a voxel below its level, so shores stay readable. */
/** Share of a voxel that the drawn water stays under its level. */
export const WATER_SINK = 0.2;
const W = CHUNK_COLUMNS + 2;
interface Run { a: number; from: number; to: number }

/**
 * Meshes of one chunk (ground, plus water when there is any), or an empty list outside the map. Faces towards neighbouring
 * chunks are decided from the neighbour's columns, so chunks can be built in any order and fit without gaps or hidden walls.
 */
export function buildTerrainChunk(terrain: TerrainSampler, cx: number, cz: number): TerrainMesh[] {
  const t = isTerrain(terrain) ? terrain : createTerrain(terrain.spec), g = t.columns, s = t.voxelSize, e = extent(t), bottom = g.bottom;
  const x0 = Math.max(cx * CHUNK_COLUMNS, -e.x), x1 = Math.min((cx + 1) * CHUNK_COLUMNS, e.x), z0 = Math.max(cz * CHUNK_COLUMNS, -e.z), z1 = Math.min((cz + 1) * CHUNK_COLUMNS, e.z), nx = x1 - x0, nz = z1 - z0;
  if (nx <= 0 || nz <= 0) return [];

  // local copy of the columns with a border of one; outside the map there is no ground
  const top = new Int32Array(W * W).fill(-1e6), water = new Int32Array(W * W).fill(DRY), tex = new Uint16Array(W * W), bio = new Uint8Array(W * W), spans = new Map<number, Span[]>();
  let wet = false;
  for (let j = -1; j <= nz; j++) for (let i = -1; i <= nx; i++) {
    const ix = x0 + i, iz = z0 + j;
    if (ix < -e.x || ix >= e.x || iz < -e.z || iz >= e.z) continue;
    const b = g.blockAt(ix, iz), n = g.index(ix, iz), k = (j + 1) * W + i + 1;
    top[k] = b.top[n]!; water[k] = b.water[n]!; tex[k] = b.texture[n]!; bio[k] = b.biome[n]!;
    if (b.water[n] !== DRY) wet = true;
    const sp = b.spans?.get(n);
    if (sp) spans.set(k, sp);
  }
  const samplers = new Map<TextureRef, TextureSampler>(), palette = new Palette(), quads = new QuadBuilder(s);
  const paint = (ref: TextureRef, x: number, y: number, z: number): number => {
    let q = samplers.get(ref);
    if (!q) { q = textureSampler(ref); samplers.set(ref, q); }
    return palette.id(q.sample(x, y, z), q.glow);
  };
  // wall patterns (bricks, cobble...) seen from above need the top mapping, or they turn into diagonal stripes
  const flat = g.textures.map((ref): TextureRef => { const use = typeof ref === 'string' ? { id: ref } : ref; return !use.mapping || use.mapping === 'auto' ? { ...use, mapping: 'top' } : ref; });
  const biomeAt = (k: number): ReturnType<typeof biomeOf> => biomeOf(g.biomes[bio[k]!]!);
  const put = (q: QuadBuilder, axis: 0 | 1 | 2, sign: 1 | -1, plane: number, a: number, b: number, da: number, db: number, color: number): void => { const c = palette.colors[color]!; q.quad(axis, sign, plane, a, b, da, db, c.c, c.glow); };

  // ground seen from above. Mask axes: a = z, b = x (engine order for the y axis); equal key = same height and colour
  const mask = new Int32Array(nz * nx), level = new Int32Array(nz * nx), flush = (q: QuadBuilder, sign: 1 | -1): void => mergeRectangles(mask, nz, nx, (key, a, b, da, db) => put(q, 1, sign, level[b * nz + a]!, z0 + a, x0 + b, da, db, key >> 11));
  const cell = (i: number, j: number, y: number, color: number): void => { const m = i * nz + j; level[m] = y; mask[m] = ((color << 11) | (y & 2047)) + 1; };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const k = (j + 1) * W + i + 1, y = top[k]!; cell(i, j, y, paint(flat[tex[k]!]!, x0 + i, y - 1, z0 + j)); }
  flush(quads, 1);
  // floors and ceilings of tunnels, one layer at a time
  for (let layer = 0; ; layer++) {
    let any = false;
    for (const sign of [1, -1] as const) {
      for (const [k, list] of spans) {
        const i = (k % W) - 1, j = Math.floor(k / W) - 1, p = list[layer];
        if (!p || i < 0 || j < 0 || i >= nx || j >= nz) continue;
        any = true;
        const y = sign > 0 ? p.from : p.to, v = sign > 0 ? y - 1 : y, rock = sign > 0 ? (p.floor ?? p.texture) : p.texture;
        cell(i, j, y, paint(rock >= 0 ? (sign > 0 ? flat : g.textures)[rock]! : cliffTexture(biomeAt(k), '', 99, v, x0 + i, z0 + j, s), x0 + i, v, z0 + j));
      }
      flush(quads, sign);
    }
    if (!any) break;
  }

  // vertical faces: solid here, empty in the neighbour
  const hollow = (k: number, y: number): Span | undefined => spans.get(k)?.find((p) => y >= p.from && y < p.to);
  const groundRuns = (k: number, n: number, a: number, out: Run[]): void => {
    const h = top[k]!, nh = top[n]!, base = Math.min(bottom, h - 2);
    if (!spans.has(k) && !spans.has(n)) { if (nh < h) out.push({ a, from: Math.max(nh, base), to: h }); return; }
    let from: number | null = null;
    for (let y = Math.min(base, h); y <= h; y++) {
      const show = y < h && !hollow(k, y) && (y >= nh || !!hollow(n, y));
      if (show && from === null) from = y;
      else if (!show && from !== null) { out.push({ a, from, to: y }); from = null; }
    }
  };
  const groundColor = (k: number, n: number, x: number, y: number, z: number): number => {
    const p = hollow(n, y);
    return paint(p && p.texture >= 0 ? g.textures[p.texture]! : cliffTexture(biomeAt(k), g.textures[tex[k]!]!, p ? 99 : top[k]! - 1 - y, y, x, z, s), x, y, z);
  };
  const sides = (q: QuadBuilder, runsOf: typeof groundRuns, colorOf: typeof groundColor): void => {
    const runs: Run[] = [];
    let grid = new Int32Array(0);
    for (const axis of [0, 2] as const) for (const sign of [1, -1] as const) {
      const slices = axis === 0 ? nx : nz, len = axis === 0 ? nz : nx, step = axis === 0 ? sign : sign * W;
      for (let i = 0; i < slices; i++) {
        const at = (a: number): number => (axis === 0 ? (a + 1) * W + i + 1 : (i + 1) * W + a + 1);
        runs.length = 0;
        for (let a = 0; a < len; a++) { const k = at(a); runsOf(k, k + step, a, runs); }
        if (!runs.length) continue;
        let lo = Infinity, hi = -Infinity;
        for (const r of runs) { if (r.from < lo) lo = r.from; if (r.to > hi) hi = r.to; }
        const H = hi - lo;
        if (grid.length < H * len) grid = new Int32Array(H * len);
        // engine axis order: x faces use (y, z), z faces use (x, y)
        for (const r of runs) {
          const k = at(r.a), x = axis === 0 ? x0 + i : x0 + r.a, z = axis === 0 ? z0 + r.a : z0 + i;
          for (let y = r.from; y < r.to; y++) grid[axis === 0 ? r.a * H + y - lo : (y - lo) * len + r.a] = colorOf(k, k + step, x, y, z) + 1;
        }
        const plane = (axis === 0 ? x0 : z0) + i + (sign > 0 ? 1 : 0);
        if (axis === 0) mergeRectangles(grid, H, len, (c, a, b, da, db) => put(q, 0, sign, plane, lo + a, z0 + b, da, db, c));
        else mergeRectangles(grid, len, H, (c, a, b, da, db) => put(q, 2, sign, plane, x0 + a, lo + b, da, db, c));
      }
    }
  };
  sides(quads, groundRuns, groundColor);
  const under = palette.id(textureSampler('dark_stone').sample(0, 0, 0), false);
  put(quads, 1, -1, bottom, z0, x0, nz, nx, under);
  const out: TerrainMesh[] = [{ kind: 'ground', geometry: quads.build(), position: [0, 0, 0], voxelSize: s }];
  if (!wet) return out;

  // water: darker with depth; walls only between different levels and at the edge of the map
  const sea = new QuadBuilder(s), wave = textureSampler('water');
  const waterColor = (x: number, y: number, z: number, depth: number): number => { const c = wave.sample(x, y, z), f = depth * s < 0.8 ? 1.22 : depth * s < 2 ? 1.02 : depth * s < 4.5 ? 0.86 : 0.72; return palette.id([c[0] * f, c[1] * f, c[2] * f] as RGB, false); };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const k = (j + 1) * W + i + 1, y = water[k]!; if (y !== DRY) cell(i, j, y, waterColor(x0 + i, y - 1, z0 + j, y - top[k]!)); }
  flush(sea, 1);
  sides(sea, (k, n, a, runs) => {
    const y = water[k]!;
    if (y === DRY) return;
    const from = Math.max(top[k]!, top[n]!, water[n]!);
    if (from < y) runs.push({ a, from, to: y });
  }, (k, _n, x, y, z) => waterColor(x, y, z, (water[k]! - y) * 1.5));
  if (!sea.empty) out.push({ kind: 'water', geometry: sea.build(), position: [0, -WATER_SINK * s, 0], voxelSize: s });
  return out;
}

/** Meshes of the whole map. For large worlds stream `buildTerrainChunk` with `listTerrainChunks(terrain, near)` instead. */
export function buildTerrainMeshes(terrain: TerrainSampler): TerrainMesh[] {
  const t = isTerrain(terrain) ? terrain : createTerrain(terrain.spec);
  return listTerrainChunks(t).flatMap(({ cx, cz }) => buildTerrainChunk(t, cx, cz));
}
