import { describe, expect, it, vi } from 'vitest';
import { compileBlueprint } from '../src/core/compile.js';
import { getGenerator, resolveGeneratorParams } from '../src/core/registry.js';
import { Rng } from '../src/core/rng.js';
import type { ModelDefinition, WorldDocument } from '../src/core/types.js';
import { resolveScene } from '../src/scene/resolve.js';
import { createWorldMap, findRoute, isMapWater, MAP_CLIMATES, MAP_FORMATS, mapSummary, siteAt, worldFromSite, type WorldMapData } from '../src/worldmap/index.js';
import { delaunayEdges } from '../src/worldmap/field/triangulate.js';
import { SITE_RULES } from '../src/worldmap/field/site-rules.js';

vi.setConfig({ testTimeout: 60_000 });
const linked = (m: WorldMapData) => m.sites.filter((s) => !SITE_RULES[s.type].scenery);

describe('createWorldMap', () => {
  it.each(MAP_FORMATS.flatMap((format) => [1, 2, 3].map((seed) => [format, seed] as const)))('%s seed %i: connected graph with sites on land and apart', (format, seed) => {
    const m = createWorldMap({ format, seed }), sites = linked(m);
    expect(sites.length).toBeGreaterThan(10);
    expect(new Set(m.sites.map((s) => s.id)).size).toBe(m.sites.length);
    expect(new Set(m.sites.map((s) => s.name)).size).toBe(m.sites.length);
    for (const s of sites) expect(findRoute(m, sites[0]!.id, s.id), `${sites[0]!.id} -> ${s.id}`).not.toBeNull();
    for (const s of sites) if (s.type !== 'port') expect(isMapWater(m, s.position[0], s.position[2]), s.id).toBe(false);
    for (const a of m.sites) for (const b of m.sites) if (a.id < b.id) expect(Math.hypot(a.position[0] - b.position[0], a.position[2] - b.position[2]), `${a.id} ${b.id}`).toBeGreaterThanOrEqual(a.radius + b.radius);
    for (const r of m.roads) for (const p of r.points) expect(Math.max(Math.abs(p[0]), Math.abs(p[2]))).toBeLessThanOrEqual(m.size / 2);
  });
  it('is deterministic and quick', () => {
    const a = createWorldMap({ seed: 9 });
    // best of three, so a busy machine does not fail the test
    const ms = Math.min(...[1, 2, 3].map(() => { const t = performance.now(); createWorldMap({ seed: 9 }); return performance.now() - t; }));
    expect(JSON.stringify(createWorldMap({ seed: 9 }))).toBe(JSON.stringify(a));
    expect(JSON.stringify(createWorldMap({ seed: 10 }))).not.toBe(JSON.stringify(a));
    expect(ms).toBeLessThan(1500);
    const plain = mapSummary(a);
    expect(JSON.parse(JSON.stringify(plain))).toEqual(plain);
  });
  it('every climate keeps some land in its own biome', () => {
    const own = { desert: 'desert', snow: 'snow', tropical: 'jungle', forest: 'forest' } as const;
    for (const climate of MAP_CLIMATES) {
      const m = createWorldMap({ climate, format: 'pangea', seed: 4 });
      if (climate in own) expect(m.sites.some((s) => s.biome === own[climate as keyof typeof own]), climate).toBe(true);
    }
  });
  it('splits the sites into kingdoms', () => {
    const m = createWorldMap({ seed: 2, kingdoms: 3 });
    expect(m.regions).toHaveLength(3);
    for (const r of m.regions) expect(r.sites).toContain(r.capital);
    expect(createWorldMap({ seed: 2, kingdoms: 0 }).regions).toEqual([]);
    expect(createWorldMap({ seed: 2, kingdoms: 0 }).sites.every((s) => s.kingdom === null)).toBe(true);
  });
  it('works without any site and at the size limits', () => {
    const empty = createWorldMap({ cities: 0, towns: 0, villages: 0, fortresses: 0, pois: 0 });
    expect(empty.sites).toEqual([]); expect(empty.roads).toEqual([]);
    for (const size of [30, 100]) expect(createWorldMap({ size }).sites.length).toBeGreaterThan(3);
  });
});

describe('landmarks and terrain edits', () => {
  const base = createWorldMap({ seed: 5 });
  it('adds a named site where asked, even at sea, and leaves the others alone', () => {
    const m = createWorldMap({ seed: 5, landmarks: [{ type: 'tower', u: 0.05, v: 0.05, name: 'Last Light' }] }), s = m.sites.find((x) => x.name === 'Last Light')!;
    expect([s.u, s.v]).toEqual([expect.closeTo(0.05, 2), expect.closeTo(0.05, 2)]);
    expect(isMapWater(m, s.position[0], s.position[2])).toBe(false);
    expect(findRoute(m, 'city-1', s.id)).not.toBeNull();
    for (const old of base.sites) expect(m.sites.find((x) => x.id === old.id)).toMatchObject({ u: old.u, v: old.v, type: old.type });
  });
  it('overrides a generated site by id', () => {
    const renamed = createWorldMap({ seed: 5, landmarks: [{ id: 'city-1', name: 'Avalon' }] }).sites.find((s) => s.id === 'city-1')!, old = base.sites.find((s) => s.id === 'city-1')!;
    expect(renamed).toMatchObject({ name: 'Avalon', type: 'city', u: old.u, v: old.v });
    const moved = createWorldMap({ seed: 5, landmarks: [{ id: 'city-1', type: 'fortress', u: 0.5, v: 0.5 }] });
    expect(moved.sites.filter((s) => s.id === 'city-1')).toHaveLength(1);
    expect(moved.sites.find((s) => s.id === 'city-1')).toMatchObject({ type: 'fortress', u: expect.closeTo(0.5, 2), v: expect.closeTo(0.5, 2) });
  });
  it('raises land, digs lakes and paints biomes', () => {
    const at = (m: WorldMapData, u: number, v: number): [number, number] => [(u - 0.5) * m.size, (v - 0.5) * m.size];
    const raised = createWorldMap({ seed: 5, terrainEdits: [{ type: 'raise', u: 0.05, v: 0.95, radius: 0.05, amount: 4 }] });
    expect(isMapWater(base, ...at(base, 0.05, 0.95))).toBe(true);
    expect(isMapWater(raised, ...at(raised, 0.05, 0.95))).toBe(false);
    const c = base.sites.find((s) => s.type === 'city')!, dug = createWorldMap({ seed: 5, terrainEdits: [{ type: 'lower', u: c.u, v: c.v, radius: 0.08, amount: 6 }] });
    expect(isMapWater(dug, ...at(dug, c.u, c.v))).toBe(true);
    expect(createWorldMap({ seed: 5, terrainEdits: [{ type: 'biome', u: 0.5, v: 0.5, radius: 1, biome: 'desert' }] }).sites.filter((s) => s.type === 'town').every((s) => s.biome === 'desert')).toBe(true);
  });
  it('explains mistakes', () => {
    expect(() => createWorldMap({ landmarks: [{ type: 'castel', u: 0.5, v: 0.5 }] })).toThrow(/unknown type "castel"/);
    expect(() => createWorldMap({ terrainEdits: [{ type: 'raise' }] })).toThrow(/u and v/);
  });
});

describe('campaign helpers', () => {
  const m = createWorldMap({ seed: 1 });
  it('finds continuous routes', () => {
    const [a, b] = [m.sites[0]!, m.sites[m.sites.length - 1]!], r = findRoute(m, a.id, b.id)!;
    expect(r.sites[0]).toBe(a.id); expect(r.sites[r.sites.length - 1]).toBe(b.id); expect(r.roads).toHaveLength(r.sites.length - 1);
    expect(Math.hypot(r.points[0]![0] - a.position[0], r.points[0]![2] - a.position[2])).toBeLessThan(1);
    for (let i = 1; i < r.points.length; i++) if (m.roads.filter((x) => r.roads.includes(x.id)).every((x) => x.kind !== 'sea')) expect(Math.hypot(r.points[i]![0] - r.points[i - 1]![0], r.points[i]![2] - r.points[i - 1]![2])).toBeLessThan(2.5);
    expect(findRoute(m, a.id, a.id)).toMatchObject({ sites: [a.id], roads: [], length: 0 });
    expect(() => findRoute(m, 'nowhere', a.id)).toThrow(/nowhere/);
  });
  it('picks sites by position and suggests local worlds', () => {
    for (const s of m.sites) {
      expect(siteAt(m, s.position[0], s.position[2])?.id).toBe(s.id);
      const w = worldFromSite(m, s.id);
      expect(w).toEqual(worldFromSite(createWorldMap({ seed: 1 }), s.id));
      expect(w.name).toBe(s.name); expect(w.settlements.length + w.pois.length).toBeGreaterThan(0);
    }
    expect(worldFromSite(m, 'city-1').settlements).toContain('city');
  });
});

describe('diorama', () => {
  it('the composer, the terrain model and the data agree', () => {
    const params = { seed: 6, format: 'lake', base: 'plinth' } as const, m = createWorldMap(params);
    const doc: WorldDocument = { format: 'guigo-voxel-world', version: 1, name: 't', seed: 1, nodes: [{ id: 'map', asset: 'world-map', params, position: [0, 0, 0] }] };
    const scene = resolveScene(doc);
    expect(scene.warnings).toEqual([]);
    for (const s of m.sites) {
      const node = scene.models.find((x) => x.path === `map/${s.id}`)!;
      expect(node.transform.position).toEqual(s.position); expect(node.tags).toContain(`site:${s.type}`);
    }
    const def = getGenerator('map-terrain') as ModelDefinition, r = resolveGeneratorParams(def, params), voxels = compileBlueprint(def.build(r.values, { seed: r.seed, rng: new Rng(1) }));
    for (const [x, z] of [[0, 0], [10.3, -12.2], [-18.6, 7.7], [-25.1, -25.1]] as const) {
      const top = Math.round(m.heightAt(x, z) * 2), i = Math.floor(x * 2), j = Math.floor(z * 2);
      expect(voxels.has(i, top - 1, j), `${x},${z}`).toBe(true); expect(voxels.has(i, top, j), `${x},${z}`).toBe(false);
    }
  });
});

it('triangulates points into a planar mesh', () => {
  const rng = new Rng(3), points = Array.from({ length: 30 }, (): [number, number] => [rng.next(), rng.next()]), edges = delaunayEdges(points);
  expect(edges.length).toBeLessThanOrEqual(3 * points.length - 6); expect(edges.length).toBeGreaterThanOrEqual(points.length);
  expect(new Set(edges.flat()).size).toBe(points.length);
});
