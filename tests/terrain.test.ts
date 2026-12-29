import { describe, expect, it, vi } from 'vitest';
import type { TerrainEdit, TerrainSpec } from '../src/core/types.js';
import { buildTerrainChunk, buildTerrainMeshes, createTerrain, listTerrainChunks, listTerrainPresets, terrainChunkAt, type Terrain, type TerrainMesh } from '../src/terrain/index.js';

vi.setConfig({ testTimeout: 60_000 });
const make = (preset: string, edits: TerrainEdit[] = [], extra: Partial<TerrainSpec> = {}): Terrain => createTerrain({ preset, seed: 5, size: [64, 64], edits, ...extra });
/** Total face area per normal direction, in m2. */
function areas(meshes: TerrainMesh[], kind = 'ground'): Record<string, number> {
  const out: Record<string, number> = {};
  for (const m of meshes) if (m.kind === kind) {
    const p = m.geometry.getAttribute('position').array, n = m.geometry.getAttribute('normal').array, idx = m.geometry.getIndex()!.array;
    for (let i = 0; i < idx.length; i += 6) {
      const a = idx[i]! * 3, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (let k = 0; k < 6; k++) for (let e = 0; e < 3; e++) { const v = p[idx[i + k]! * 3 + e]!; lo[e] = Math.min(lo[e]!, v); hi[e] = Math.max(hi[e]!, v); }
      const s = [0, 1, 2].map((e) => hi[e]! - lo[e]!).filter((v) => v > 0), key = `${n[a]},${n[a + 1]},${n[a + 2]}`;
      out[key] = (out[key] ?? 0) + s[0]! * s[1]!;
    }
  }
  return out;
}

describe('presets', () => {
  it('offers the documented presets', () => {
    const ids = listTerrainPresets().map((p) => p.id);
    for (const id of ['flat', 'plains', 'hills', 'mountains', 'desert', 'snowlands', 'swamp', 'island', 'archipelago', 'coast', 'canyon', 'volcano', 'mixed']) expect(ids).toContain(id);
    expect(() => make('nope')).toThrow(/Available/);
  });
  it.each(listTerrainPresets().map((p) => p.id))('%s is deterministic, whatever the order of the queries', (id) => {
    const a = make(id), b = make(id), pts = Array.from({ length: 150 }, (_, i) => [((i * 37) % 64) - 32, ((i * 53) % 64) - 32] as const);
    const read = (t: Terrain, [x, z]: readonly [number, number]): unknown[] => [t.height(x, z), t.biome(x, z), t.texture(x, z), t.isWater(x, z)];
    const forward = pts.map((p) => read(a, p)), backward = pts.slice().reverse().map((p) => read(b, p)).reverse();
    expect(forward).toEqual(backward);
    expect(forward.every(([h]) => Number.isFinite(h as number))).toBe(true);
    expect(a.warnings).toEqual([]);
  });
  it('flat is exactly level, dry and grass', () => {
    const t = make('flat');
    for (let i = -30; i < 30; i += 7) { expect(t.height(i, -i)).toBe(0); expect(t.isWater(i, i)).toBe(false); expect(t.texture(i, 0)).toBe('grass'); }
    expect(t.waterLevel).toBeNull();
    expect(make('flat', [], { params: { texture: 'snow' } }).texture(0, 0)).toBe('snow');
  });
  it('reports bad params', () => { expect(make('hills', [], { params: { relieff: 2 } }).warnings[0]).toMatch(/relieff/); });
});

describe('edits', () => {
  it('apply in order; flatten without height uses the centre at that moment', () => {
    const area = { shape: 'circle', x: 0, z: 0, radius: 6 } as const;
    expect(make('flat', [{ type: 'raise', area, amount: 4 }, { type: 'flatten', area: { ...area, radius: 12 } }]).height(10, 0)).toBe(4);
    expect(make('flat', [{ type: 'flatten', area: { ...area, radius: 12 } }, { type: 'raise', area, amount: 4 }]).height(10, 0)).toBe(0);
  });
  it('path climbs gradually and paints', () => {
    const t = make('flat', [{ type: 'raise', area: { shape: 'rect', x: 16, z: 0, width: 32, depth: 64 }, amount: 3 }, { type: 'path', points: [[-20, 0], [20, 0]], width: 4, texture: 'dirt_path' }]);
    let steepest = 0;
    for (let x = -19; x < 19; x += 0.5) { expect(t.texture(x, 0)).toBe('dirt_path'); steepest = Math.max(steepest, Math.abs(t.height(x + 0.5, 0) - t.height(x, 0))); }
    expect(steepest).toBeLessThanOrEqual(0.5);
    expect(t.height(-19, 0)).toBe(0); expect(t.height(19, 0)).toBe(3);
  });
  it('path does not fill deep water', () => {
    const t = make('flat', [{ type: 'river', points: [[0, -32], [0, 32]], width: 8, depth: 3 }, { type: 'path', points: [[-20, 0], [20, 0]], width: 4, texture: 'dirt_path' }]);
    expect(t.isWater(0, 0)).toBe(true); expect(t.texture(-10, 0)).toBe('dirt_path');
  });
  it('river is wet along its course and never climbs', () => {
    const points: [number, number][] = [[-30, -10], [0, 5], [30, -5]], t = make('hills', [{ type: 'river', points, width: 6 }], { params: { rivers: 0 } }), s: number[] = [];
    for (let i = 0; i <= 40; i++) { const k = i / 20, a = points[Math.min(1, Math.floor(k))]!, b = points[Math.min(1, Math.floor(k)) + 1]!, f = k - Math.min(1, Math.floor(k)); const w = t.waterSurface(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); expect(w).not.toBeNull(); s.push(w!); }
    const dir = Math.sign(s[s.length - 1]! - s[0]!) || 1;
    for (let i = 1; i < s.length; i++) expect((s[i]! - s[i - 1]!) * dir).toBeGreaterThanOrEqual(0);
  });
  it('tunnel is hollow, keeps the hill above and opens on both sides', () => {
    const t = make('flat', [{ type: 'raise', area: { shape: 'circle', x: 0, z: 0, radius: 8 }, amount: 10, falloff: 6 }, { type: 'tunnel', points: [[-25, 2, 0], [25, 2, 0]], radius: 2 }]);
    expect(t.height(0, 0)).toBe(10); expect(t.isSolid(0, 2, 0)).toBe(false); expect(t.isSolid(0, 6, 0)).toBe(true); expect(t.floorBelow(0, 2, 0)).toBe(0);
    for (let x = -24; x <= 24; x++) expect(t.isSolid(x, 1.5, 0)).toBe(false);
    const down = areas(buildTerrainMeshes(t))['0,-1,0']!;
    expect(down).toBeGreaterThan(64 * 64 + 40);   // underside of the world plus the ceiling
  });
});

describe('mesh', () => {
  const edits: TerrainEdit[] = [{ type: 'tunnel', points: [[-40, 4, 3], [0, 3, 0], [6, -4, 30]], radius: 3 }];
  it.each([['hills', edits], ['volcano', []], ['mountains', edits]] as const)('%s is closed: no gaps or hidden walls between chunks', (preset, e) => {
    const t = make(preset, [...e]), a = areas(buildTerrainMeshes(t));
    // in a closed surface opposite projections are equal
    expect(a['1,0,0']).toBeCloseTo(a['-1,0,0']!, 3); expect(a['0,0,1']).toBeCloseTo(a['0,0,-1']!, 3); expect(a['0,1,0']).toBeCloseTo(a['0,-1,0']!, 3);
  });
  it('follows the engine layout and the voxel grid', () => {
    const t = make('hills'), list = buildTerrainMeshes(t);
    expect(list.some((m) => m.kind === 'ground')).toBe(true);
    for (const m of list) {
      expect(m.geometry.userData.size).toBe(0.5); expect(m.geometry.groups[0]).toMatchObject({ start: 0, materialIndex: 0 }); expect(m.geometry.boundingSphere).not.toBeNull();
      const p = m.geometry.getAttribute('position').array;
      for (let i = 0; i < p.length; i += 97) expect((p[i]! / 0.5) % 1).toBeCloseTo(0, 6);
    }
  });
  it('lava uses the glow group; water only where there is water', () => {
    expect(buildTerrainMeshes(make('volcano')).some((m) => m.geometry.groups.length === 2)).toBe(true);
    expect(buildTerrainMeshes(make('flat')).every((m) => m.kind === 'ground')).toBe(true);
    expect(buildTerrainMeshes(make('island')).some((m) => m.kind === 'water')).toBe(true);
  });
  it('streams chunks equal to the full mesh', () => {
    const t = make('hills'), near = listTerrainChunks(t, { x: 10, z: 10, radius: 5 });
    expect(near[0]).toEqual(terrainChunkAt(10, 10)); expect(near.length).toBeLessThanOrEqual(listTerrainChunks(t).length);
    expect(buildTerrainChunk(t, 99, 99)).toEqual([]);
    const lone = buildTerrainChunk(make('hills'), 0, 0)[0]!, all = listTerrainChunks(t).map((c) => ({ c, m: buildTerrainChunk(t, c.cx, c.cz)[0]! })).find(({ c }) => c.cx === 0 && c.cz === 0)!;
    expect(lone.geometry.getAttribute('position').array).toEqual(all.m.geometry.getAttribute('position').array);
  });
});
