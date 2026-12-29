import { describe, expect, it, vi } from 'vitest';
import '../src/index.js';
import { footprintOf, hasGenerator } from '../src/core/registry.js';
import type { TerrainEdit, WorldDocument } from '../src/core/types.js';
import { compileGrid } from '../src/core/compile.js';
import { composeNode, resolveScene } from '../src/scene/resolve.js';
import { createTerrain } from '../src/terrain/index.js';
import { generateWorld } from '../src/world/index.js';
import { AvoidIndex, parseAvoid } from '../src/world/avoid.js';
import { connect } from '../src/world/roads.js';
import { siteExtent } from '../src/world/sites.js';

vi.setConfig({ testTimeout: 60_000 });
const at = { position: [0, 0, 0] as [number, number, number], rotation: 0, scale: 1 };
const paths = (d: WorldDocument): Extract<TerrainEdit, { type: 'path' }>[] => (d.terrain!.edits ?? []).filter((e) => e.type === 'path');
const boxes = (d: WorldDocument) => d.nodes.filter((n) => n.tags?.some((t) => t === 'settlement' || t === 'poi')).map((n) => { const f = footprintOf(n.asset!, n.params)!, [w, h] = siteExtent({ width: f.width, depth: f.depth, rotation: n.rotation ?? 0 }); return { id: n.id, x: n.position[0], z: n.position[2], w, h }; });

describe('wilderness', () => {
  const run = (params: Record<string, unknown>, preset = 'hills') => composeNode({ id: 'w', asset: 'wilderness', position: [0, 0, 0], params: params as never }, at, createTerrain({ preset, seed: 3, size: [100, 100] })).nodes;
  it('stays out of water, of avoided areas and inside its rectangle', () => {
    const avoid = [{ x: 0, z: 0, radius: 15 }, { x: 30, z: 30, width: 20, depth: 10, rotation: 30 }, { points: [[-50, -20], [50, -30]], width: 6 }, 'junk'], t = createTerrain({ preset: 'hills', seed: 3, size: [100, 100] }), nodes = run({ width: 90, depth: 80, avoid });
    const fields: typeof nodes = [], index = new AvoidIndex(parseAvoid(avoid as never));
    expect(nodes.length).toBeGreaterThan(50);
    for (const n of nodes) {
      const [x, , z] = n.position;
      expect(Math.abs(x)).toBeLessThanOrEqual(45); expect(Math.abs(z)).toBeLessThanOrEqual(40);
      // fields are areas: what matters is where their blades are
      if (n.asset === 'grass-field') { fields.push(n); continue; }
      expect(Math.hypot(x, z)).toBeGreaterThan(15); expect(t.isWater(x, z)).toBe(false); expect(n.snap).toBe(true); expect(n.params!.seed).toBeTypeOf('number');
    }
    expect(fields.length).toBeGreaterThan(5);
    const scene = resolveScene({ format: 'guigo-voxel-world', version: 1, name: 'w', seed: 1, terrain: t.spec, nodes: fields });
    for (const m of scene.models) compileGrid(m.blueprint()).each((vx, _y, vz) => {
      const x = m.transform.position[0] + (vx + 0.5) * 0.1, z = m.transform.position[2] + (vz + 0.5) * 0.1;
      if (!index.clear(x, z, 0) || t.isWater(x, z)) throw new Error(`grass at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    });
  });
  it('respects the limit, density and few seeds', () => {
    expect(run({ limit: 40, density: 2 }).length).toBeLessThanOrEqual(40);
    expect(run({ density: 0 })).toEqual([]);
    expect(run({ density: 0.4 }).length).toBeLessThan(run({ density: 1.5 }).length);
    expect(new Set(run({ variety: 2 }).map((n) => n.params!.seed)).size).toBeLessThanOrEqual(2);
  });
});

describe('generateWorld', () => {
  it('works with no options, is deterministic and serializable', () => {
    const a = generateWorld(), b = generateWorld({});
    expect(a).toMatchObject({ format: 'guigo-voxel-world', version: 1 });
    expect(JSON.stringify(a)).toBe(JSON.stringify({ ...b, meta: a.meta }));
    expect(JSON.parse(JSON.stringify(a))).toEqual(a);
    expect(a.nodes.some((n) => n.asset === 'village')).toBe(hasGenerator('village'));
    expect(new Set(a.nodes.map((n) => n.id)).size).toBe(a.nodes.length);
  });
  it.each([['hills', 1], ['coast', 2], ['desert', 3], ['plains', 4]] as const)('%s: sites are apart, inside the map and not crossed by roads', (terrain, seed) => {
    const d = generateWorld({ seed, terrain, size: 320, settlements: { village: 2 }, pois: 4 }), b = boxes(d);
    for (const [i, p] of b.entries()) {
      expect(Math.abs(p.x) + p.w / 2).toBeLessThanOrEqual(160); expect(Math.abs(p.z) + p.h / 2).toBeLessThanOrEqual(160);
      for (const q of b.slice(i + 1)) expect(Math.max(Math.abs(p.x - q.x) - (p.w + q.w) / 2, Math.abs(p.z - q.z) - (p.h + q.h) / 2), `${p.id} ${q.id}`).toBeGreaterThan(2);
      for (const road of paths(d)) for (const [x, z] of road.points) expect(Math.abs(x - p.x) < p.w / 2 - 2 && Math.abs(z - p.z) < p.h / 2 - 2, `road through ${p.id}`).toBe(false);
    }
    if (hasGenerator('village')) expect(paths(d).length).toBeGreaterThan(0);
  });
  it('explains what it could not do instead of failing', () => {
    const d = generateWorld({ size: 120, settlements: ['unknown-thing', { id: 'city', params: { width: 200 } }], pois: [], nature: false });
    expect(JSON.stringify(d.meta)).toMatch(/unknown-thing/);
    expect(d.nodes).toEqual([]);
    expect(() => generateWorld({ terrain: 'moon' })).toThrow(/Available/);
  });
  it.runIf(hasGenerator('village'))('honours fixed positions and switches', () => {
    const d = generateWorld({ size: 200, settlements: [{ id: 'village', x: 20, z: -10, rotation: 90, name: 'Home' }], pois: 0, roads: false, nature: 0, rivers: 0 });
    expect(d.nodes).toHaveLength(1); expect(d.nodes[0]).toMatchObject({ name: 'Home', position: [20, 0, -10], rotation: 90 });
    expect(paths(d)).toEqual([]); expect(d.terrain!.params).toMatchObject({ rivers: 0 });
  });
  it('connects every site', () => {
    const edges = connect([[0, 0], [100, 0], [100, 100], [0, 100]], 1);
    expect(edges.length).toBe(4);
    expect(new Set(edges.flat()).size).toBe(4);
  });
});
