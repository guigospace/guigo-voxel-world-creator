import type { BiomeId, TerrainEdit, TerrainSpec, TextureRef } from '../core/types.js';
import { BIOMES, biomeOf, surfaceTexture } from './biomes.js';
import { prepareEdit, prepareRiver, type Column, type EditContext, type PreparedEdit } from './edits.js';
import type { TerrainField } from './fields.js';
import { LandNoise } from './noise.js';
import { traceRivers } from './rivers.js';
import { TunnelSet, type Span } from './tunnels.js';

/** Columns per side of a cached block. */
export const BLOCK = 32;
const M = BLOCK + 2;
/** Value of `Block.water` in dry columns. */
export const DRY = -32768;

/** Finished columns, indexed [z * BLOCK + x]. Heights are in voxels: the ground fills up to `top` (exclusive). */
export interface Block {
  top: Int16Array;
  /** Water surface in voxels, or DRY. */
  water: Int16Array;
  texture: Uint16Array;
  biome: Uint8Array;
  /** Hollow ranges under the surface, only in columns crossed by tunnels. */
  spans: Map<number, Span[]> | null;
}

/** Heights of a block with its border, and the biomes already asked for at those heights. */
interface BaseBlock { heights: Float64Array; biomes: (BiomeId | undefined)[] }
/** Unedited heights of the last terrains, shared by samplers that differ only in edits (planning, composing and drawing the same world). */
const baseHeights = new Map<string, Map<number, BaseBlock>>();
const MAX_BASES = 3;
function baseOf(spec: TerrainSpec): Map<number, BaseBlock> {
  const key = JSON.stringify([spec.preset, spec.seed, spec.size, spec.voxelSize ?? 0.5, spec.params ?? {}]), found = baseHeights.get(key) ?? new Map<number, BaseBlock>();
  baseHeights.delete(key); baseHeights.set(key, found);
  if (baseHeights.size > MAX_BASES) baseHeights.delete(baseHeights.keys().next().value!);
  return found;
}

/** Lazy cache of ground columns: base field + edits, computed block by block. One per sampler. */
export class ColumnGrid {
  readonly voxelSize: number;
  readonly textures: TextureRef[] = [];
  readonly biomes: BiomeId[] = [];
  private readonly textureIds = new Map<string, number>();
  private readonly biomeIds = new Map<string, number>();
  private readonly blocks = new Map<number, Block>();
  private readonly patches: LandNoise;
  private prepared: PreparedEdit[] | null = null;
  private lastKey = NaN;
  private lastBlock: Block | null = null;
  private readonly base: Map<number, BaseBlock>;
  readonly tunnels: TunnelSet;
  private riverLevel: number | null = null;

  constructor(readonly spec: TerrainSpec, readonly field: TerrainField) {
    this.voxelSize = spec.voxelSize ?? 0.5;
    if (!(this.voxelSize > 0)) throw new Error('terrain.voxelSize must be greater than 0');
    this.base = baseOf(spec);
    this.patches = new LandNoise((spec.seed | 0) + 4021);
    this.tunnels = new TunnelSet((spec.edits ?? []).filter((e) => e.type === 'tunnel' || e.type === 'hollow' || e.type === 'cave'), this.voxelSize, (r) => this.texture(r));
  }
  texture(ref: TextureRef): number {
    const key = typeof ref === 'string' ? ref : JSON.stringify(ref);
    let id = this.textureIds.get(key);
    if (id === undefined) { id = this.textures.length; this.textures.push(ref); this.textureIds.set(key, id); }
    return id;
  }
  private biome(id: BiomeId): number {
    let n = this.biomeIds.get(id);
    if (n === undefined) { n = this.biomes.length; this.biomes.push(id); this.biomeIds.set(id, n); }
    return n;
  }
  /** Sea level, or the lowest river surface on a dry terrain. */
  get waterLevel(): number | null {
    if (this.field.waterLevel !== null) return Math.round(this.field.waterLevel / this.voxelSize) * this.voxelSize;
    this.prepare();
    return this.riverLevel;
  }

  private prepare(): PreparedEdit[] {
    if (this.prepared) return this.prepared;
    const list: PreparedEdit[] = this.prepared = [];
    const ctx: EditContext = {
      voxelSize: this.voxelSize, waterLevel: this.field.waterLevel, texture: (r) => this.texture(r),
      probe: (x, z) => this.probe(x, z),
    };
    const river = (e: Extract<TerrainEdit, { type: 'river' }>): void => {
      if (!e.points.length) return;
      const r = prepareRiver(e, ctx);
      list.push(r); this.riverLevel = Math.min(this.riverLevel ?? Infinity, r.lowest);
    };
    if (this.field.rivers) traceRivers(this.field, this.spec.size, this.spec.seed, this.field.rivers).forEach(river);
    for (const e of this.spec.edits ?? []) {
      if (e.type === 'river') { river(e); continue; }
      const p = prepareEdit(e, ctx);
      if (p) list.push(p);
    }
    return list;
  }

  /** Exact ground of one point (not snapped, tunnels ignored) without filling the cache: for planners that sample sparsely. */
  probe(x: number, z: number): Column {
    const c: Column = { h: this.field.height(x, z), water: NaN, paint: -1 };
    for (const e of this.prepare()) if (x >= e.x0 && x <= e.x1 && z >= e.z0 && z <= e.z1) e.apply(x, z, c);
    return c;
  }

  /** Ground as it would be with more edits on top, without building another terrain. For planners. */
  overlay(edits: readonly TerrainEdit[]): (x: number, z: number) => Column {
    const list: PreparedEdit[] = [], s = this.voxelSize;
    const probe = (x: number, z: number): Column => {
      const ix = Math.floor(x / s), iz = Math.floor(z / s), b = this.blockAt(ix, iz), k = this.index(ix, iz), c: Column = { h: b.top[k]! * s, water: b.water[k] === DRY ? NaN : b.water[k]! * s, paint: -1 };
      for (const e of list) if (x >= e.x0 && x <= e.x1 && z >= e.z0 && z <= e.z1) e.apply(x, z, c);
      return c;
    };
    const ctx: EditContext = { voxelSize: s, waterLevel: this.field.waterLevel, texture: (r) => this.texture(r), probe };
    for (const e of edits) { const p = e.type === 'river' ? (e.points.length ? prepareRiver(e, ctx) : null) : prepareEdit(e, ctx); if (p) list.push(p); }
    return probe;
  }

  private floor: number | null = null;
  /** Underside of the world in voxels: a little below the lowest ground and tunnel (sampled, so streaming stays cheap). */
  get bottom(): number {
    if (this.floor !== null) return this.floor;
    const [w, d] = this.spec.size, nx = Math.min(80, Math.ceil(w / 4)), nz = Math.min(80, Math.ceil(d / 4));
    let low = this.tunnels.lowest;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      low = Math.min(low, this.probe((i / nx - 0.5) * w, (j / nz - 0.5) * d).h);
    }
    return this.floor = Math.floor(low / this.voxelSize) - Math.max(3, Math.round((this.spec.preset === 'flat' ? 1.5 : 4) / this.voxelSize));
  }

  /** Block that contains the column (ix, iz), in voxel columns. */
  blockAt(ix: number, iz: number): Block {
    const bx = Math.floor(ix / BLOCK), bz = Math.floor(iz / BLOCK), key = (bx + 1_000_000) * 2_000_003 + bz + 1_000_000;
    if (key === this.lastKey) return this.lastBlock!;
    let b = this.blocks.get(key);
    if (!b) { b = this.build(bx, bz, key); this.blocks.set(key, b); }
    this.lastKey = key; this.lastBlock = b;
    return b;
  }
  index(ix: number, iz: number): number { return (((iz % BLOCK) + BLOCK) % BLOCK) * BLOCK + (((ix % BLOCK) + BLOCK) % BLOCK); }

  private build(bx: number, bz: number, key: number): Block {
    const s = this.voxelSize, field = this.field, edits = this.prepare(), ox = bx * BLOCK - 1, oz = bz * BLOCK - 1;
    const water = new Float64Array(M * M).fill(NaN), paint = new Int32Array(M * M).fill(-1), c: Column = { h: 0, water: NaN, paint: -1 };
    const X = (i: number): number => (ox + i + 0.5) * s, Z = (j: number): number => (oz + j + 0.5) * s;
    let base = this.base.get(key);
    if (!base) {
      base = { heights: new Float64Array(M * M), biomes: new Array<BiomeId | undefined>(M * M) };
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) base.heights[j * M + i] = field.height(X(i), Z(j));
      this.base.set(key, base);
    }
    const heights = base.heights.slice();
    for (const e of edits) {
      if (e.x0 > X(M - 1) || e.x1 < X(0) || e.z0 > Z(M - 1) || e.z1 < Z(0)) continue;
      const i0 = Math.max(0, Math.floor(e.x0 / s - 0.5) - ox), i1 = Math.min(M - 1, Math.ceil(e.x1 / s) - ox), j0 = Math.max(0, Math.floor(e.z0 / s - 0.5) - oz), j1 = Math.min(M - 1, Math.ceil(e.z1 / s) - oz);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * M + i;
        c.h = heights[k]!; c.water = water[k]!; c.paint = paint[k]!;
        e.apply(X(i), Z(j), c);
        heights[k] = c.h; water[k] = c.water; paint[k] = c.paint;
      }
    }
    const N = BLOCK * BLOCK, out: Block = { top: new Int16Array(N), water: new Int16Array(N).fill(DRY), texture: new Uint16Array(N), biome: new Uint8Array(N), spans: null };
    const sea = field.waterLevel, hasTunnels = !this.tunnels.empty && this.tunnels.touches(X(0), Z(0), X(M - 1), Z(M - 1));
    for (let j = 0; j < BLOCK; j++) for (let i = 0; i < BLOCK; i++) {
      const k = (j + 1) * M + i + 1, n = j * BLOCK + i, x = X(i + 1), z = Z(j + 1), h = heights[k]!;
      let top = Math.round(h / s);
      const level = Math.max(sea ?? -Infinity, Number.isNaN(water[k]!) ? -Infinity : water[k]!), surface = Number.isFinite(level) ? Math.round(level / s) : DRY;
      if (surface > top) out.water[n] = surface;
      const id = h === base.heights[k] ? (base.biomes[k] ??= field.biome(x, z, h)) : field.biome(x, z, h), slope = Math.max(Math.abs(heights[k + 1]! - heights[k - 1]!), Math.abs(heights[k + M]! - heights[k - M]!)) / (2 * s);
      out.biome[n] = this.biome(id);
      let tex = paint[k]!;
      if (tex < 0) tex = this.texture(field.surface?.(x, z, h, slope) ?? surfaceTexture(biomeOf(id), { x, z, height: h, slope, aboveWater: sea === null ? null : h - sea, snowLine: field.snowLine, patch: BIOMES[id]?.patch || sea !== null ? this.patches.fbm(x, z, 26, 3) : 0 }));
      if (hasTunnels) {
        const spans: Span[] = [];
        for (const span of this.tunnels.spans(x, z)) {
          if (span.from >= top) continue;
          // the tunnel meets the surface (a crust one voxel thick falls too)
          if (span.to >= top - 1) { top = span.from; if (out.water[n] !== DRY && out.water[n]! <= top) out.water[n] = DRY; if ((span.floor ?? span.texture) >= 0) tex = span.floor ?? span.texture; else tex = this.texture(biomeOf(id).soil); } else spans.push(span);
        }
        if (spans.length) (out.spans ??= new Map()).set(n, spans);
      }
      out.top[n] = top; out.texture[n] = tex;
    }
    return out;
  }
}
