import { Group, Mesh } from 'three';
import { buildTerrainChunk, listTerrainChunks, terrainChunkSize, type Terrain } from '../terrain/index.js';
import type { TerrainSampler, TextureRef } from '../core/types.js';
import { surfaceMaterials } from './surface.js';
import { createWaterMaterial, type WaterMaterial } from './water.js';

interface Chunk { signature: number; objects: Mesh[] }

/** Terrain as one mesh per chunk. A new sampler only rebuilds the chunks whose columns changed. */
export class TerrainLayer {
  readonly group = new Group();
  private readonly chunks = new Map<string, Chunk>();
  private water: WaterMaterial | null = null;
  private spec = '';
  private voxelSize = 0;
  constructor(private readonly castShadow: boolean) { this.group.name = 'terrain'; }

  /** Rebuild as steps, so the caller can yield between chunks. `near` = the first chunks to appear. */
  *rebuild(terrain: TerrainSampler | null, near = { x: 0, z: 0 }): Generator<void> {
    const spec = terrain ? JSON.stringify(terrain.spec) : '';
    if (spec === this.spec) return;
    this.spec = '';   // unfinished until the last step
    const size = terrain?.spec.voxelSize ?? 0.5;
    if (!terrain || size !== this.voxelSize) this.clear();
    if (terrain) {
      this.voxelSize = size;
      const list = listTerrainChunks(terrain, { ...near, radius: Infinity }), keep = new Set<string>();
      for (const { cx, cz } of list) {
        const key = `${cx},${cz}`, signature = chunkSignature(terrain, cx, cz, size), old = this.chunks.get(key);
        keep.add(key);
        if (old?.signature === signature) continue;
        const objects = buildTerrainChunk(terrain, cx, cz).map((m) => {
          const water = m.kind === 'water', mesh = new Mesh(m.geometry, water ? this.waterMaterial(m.voxelSize) : surfaceMaterials(m.voxelSize));
          mesh.name = `terrain/${m.kind}-${key}`; mesh.position.set(...m.position); mesh.userData.terrain = m.kind;
          mesh.receiveShadow = true; mesh.castShadow = this.castShadow && !water;
          return mesh;
        });
        if (old) this.drop(old);
        this.chunks.set(key, { signature, objects }); this.group.add(...objects);
        yield;
      }
      for (const [key, c] of this.chunks) if (!keep.has(key)) { this.drop(c); this.chunks.delete(key); }
    }
    this.spec = spec;
  }
  /** Forces every chunk to be built again (custom textures changed). */
  invalidate(): void { this.spec = ''; for (const c of this.chunks.values()) c.signature = -1; }
  setTime(t: number): void { this.water?.setTime(t); }
  dispose(): void { this.clear(); this.water?.material.dispose(); this.water = null; this.spec = ''; }

  private waterMaterial(size: number): MeshMaterial { return (this.water ??= createWaterMaterial(size)).material; }
  private drop(c: Chunk): void { for (const m of c.objects) { m.removeFromParent(); m.geometry.dispose(); } }
  private clear(): void {
    for (const c of this.chunks.values()) this.drop(c);
    this.chunks.clear(); this.water?.material.dispose(); this.water = null;
  }
}
type MeshMaterial = WaterMaterial['material'];

/** Hash of everything visible in a chunk, one column of border included. */
function chunkSignature(t: TerrainSampler, cx: number, cz: number, s: number): number {
  const n = Math.round(terrainChunkSize(s) / s), x0 = cx * n, z0 = cz * n, terrain = t as Partial<Terrain> & TerrainSampler, ids = new Map<TextureRef | string, number>();
  let h = 2166136261;
  const add = (v: number): void => { h = Math.imul(h ^ v, 16777619); h ^= h >>> 13; };
  const id = (v: TextureRef): number => {
    let k = ids.get(v);
    if (k === undefined) { const text = JSON.stringify(v); k = 7; for (let i = 0; i < text.length; i++) k = (Math.imul(k, 31) + text.charCodeAt(i)) | 0; ids.set(v, k); }
    return k;
  };
  for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) {
    const x = (x0 + i + 0.5) * s, z = (z0 + j + 0.5) * s, water = terrain.waterSurface ? terrain.waterSurface(x, z) : t.isWater(x, z) ? t.waterLevel : null;
    add(Math.round(t.height(x, z) / s)); add(water === null ? -99999 : Math.round(water / s)); add(id(t.texture(x, z))); add(id(t.biome(x, z)));
  }
  add(Math.round(t.spec.size[0] * 100)); add(Math.round(t.spec.size[1] * 100));
  // tunnels are not visible in the height, and the bottom depends on the deepest column of the map
  const tunnels = (t.spec.edits ?? []).filter((e) => e.type === 'tunnel' || e.type === 'hollow' || e.type === 'cave');
  if (tunnels.length) add(id(JSON.stringify(tunnels)));
  if (terrain.columns) add(terrain.columns.bottom);
  return h >>> 0;
}
