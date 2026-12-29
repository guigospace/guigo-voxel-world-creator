import { Mesh, PerspectiveCamera, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { BlueprintBuilder, compileLayers, createCollisionWorld, createTerrain, createWorld, generateWorld, getGenerator, resolveGeneratorParams, resolveScene, rotate2, Rng, type Blueprint, type SceneNode, type WorldDocument } from '../src/index.js';
import { createBackdrop, createWorldView } from '../src/render/index.js';

const node = (id: string, asset: string, params: SceneNode['params'] = {}, x = 0): SceneNode => ({ id, asset, params, position: [x, 0, 0] });
const world = (...nodes: SceneNode[]): WorldDocument => { const doc = createWorld({}); doc.nodes.push(...nodes); return doc; };
const build = (asset: string, params = {}): Blueprint => { const d = getGenerator(asset); if (d.kind !== 'model') throw new Error(asset); const r = resolveGeneratorParams(d, params); return d.build(r.values, { seed: 1, rng: new Rng(1) }); };
const camera = (): PerspectiveCamera => { const c = new PerspectiveCamera(60, 1, 0.1, 500); c.position.set(0, 5, 20); c.lookAt(0, 0, 0); c.updateMatrixWorld(); return c; };
const find = (root: Object3D, name: string): Object3D[] => { const out: Object3D[] = []; root.traverse((o) => { if (o.name === name) out.push(o); }); return out; };

describe('movement', () => {
  it('separates flames, sails and cloth from what stands still', () => {
    expect(compileLayers(build('campfire')).moving.map((l) => l.motion.kind)).toContain('flame');
    expect(compileLayers(build('campfire', { lit: false })).moving).toHaveLength(0);
    expect(compileLayers(build('windmill')).moving.map((l) => l.motion.kind)).toContain('spin');
    expect(compileLayers(build('house')).moving.some((l) => l.motion.kind === 'spin')).toBe(false);
  });
  it('draws moving pieces with their own attribute, and still models without it', () => {
    const v = createWorldView(world(node('mill', 'windmill'), node('crate', 'crate', {}, 20)));
    v.update(camera(), 1);
    expect((v.getObject('mill') as Mesh).geometry.hasAttribute('motion')).toBe(true);
    expect((v.getObject('crate') as Mesh).geometry.hasAttribute('motion')).toBe(false);
    v.dispose();
  });
  it('smokes only where there is something to smoke', () => {
    const lit = createWorldView(world(node('fire', 'campfire'))), cold = createWorldView(world(node('fire', 'campfire', { lit: false })));
    expect(find(lit.group, 'effects')).toHaveLength(1); expect(find(cold.group, 'effects')).toHaveLength(0);
    lit.dispose(); cold.dispose();
  });
});

describe('glass', () => {
  it('is drawn apart from the walls, for one house and for many', () => {
    for (const count of [1, 4]) {
      const v = createWorldView(world(...Array.from({ length: count }, (_, i) => node(`h${i}`, 'cottage', { seed: 2 }, i * 14))));
      v.update(camera(), 1);
      const panes = [...find(v.group, 'glass'), ...find(v.group, 'models (glass)')] as Mesh[];
      expect(panes.length).toBeGreaterThan(0); expect((panes[0]!.material as { transparent: boolean }).transparent).toBe(true);
      v.dispose();
    }
  });
});

describe('collision', () => {
  it('lets characters through leaves but not through trunks', () => {
    const solids = createCollisionWorld(resolveScene(world(node('t', 'tree', { species: 'oak', height: 8 }), node('b', 'bush', {}, 20))).models);
    expect(solids.isFree(0, 0, 0.2, 0.3, 1.5)).toBe(false); expect(solids.isFree(1.6, 0, 0.2, 4, 7.5)).toBe(true); expect(solids.isFree(20, 0, 0.3, 0.1, 1.2)).toBe(true);
  });
  it('keeps clipped hedges solid', () => {
    const solids = createCollisionWorld(resolveScene(world(node('h', 'hedge'))).models);
    expect(solids.isFree(0, 0, 0.2, 0.3, 0.6)).toBe(false);
  });
  it('lets a person walk into the buildings of a generated world without jumping', () => {
    const doc = generateWorld({ name: 'w', seed: 7, size: 176, terrain: { preset: 'hills', voxelSize: 0.25 }, rivers: 1, settlements: { village: 1 }, pois: 3 });
    const scene = resolveScene(doc), terrain = createTerrain(scene.terrain!.spec), solids = createCollisionWorld(scene.models), blocked: string[] = [];
    let doors = 0;
    for (const m of scene.models) {
      if (!/^(house|cottage|tavern|blacksmith|shop|bakery|townhouse)$/.test(m.asset ?? '')) continue;
      const bp = m.blueprint(), door = bp.anchors!.find((a) => a.name === 'door')!, s = bp.voxelSize, [ax, az] = rotate2(door.position[0] * s, door.position[2] * s, m.transform.rotation), [nx, nz] = rotate2(0, 1, m.transform.rotation + (door.facing ?? 0));
      const dx = m.transform.position[0] + ax, dz = m.transform.position[2] + az;
      let x = dx + nx * 2, z = dz + nz * 2, y = terrain.height(x, z);
      for (let i = 0; i < 90; i++) {
        [x, z] = solids.pushOut(x - nx * 0.05, z - nz * 0.05, 0.26, y + 0.45, y + 1.55);
        y = Math.max(terrain.height(x, z), solids.support(x, z, 0.16, y + 0.45));
      }
      doors++;
      if ((dx - x) * nx + (dz - z) * nz < 1) blocked.push(m.path);
    }
    expect(doors).toBeGreaterThan(3); expect(blocked).toEqual([]);
  }, 60_000);
});

describe('ground', () => {
  it('floats boats on lakes and leaves ready-made ponds to dry land', () => {
    const doc = createWorld({ terrain: { preset: 'flat', size: [80, 80] } });
    doc.terrain!.edits = [{ type: 'river', points: [[-39, 0], [39, 0]], width: 16, depth: 3 }];
    doc.nodes.push({ ...node('boat', 'boat'), snap: true }, { ...node('pond', 'pond'), snap: true });
    const s = resolveScene(doc), t = createTerrain(s.terrain!.spec), level = t.waterSurface(0, 0)!;
    expect(s.models.map((m) => m.path)).toEqual(['boat']); expect(s.models[0]!.transform.position[1]).toBeCloseTo(level - 0.2);
  });
  it('blends a flattened area into a slope without a wall', () => {
    // highest step along rays from the middle; seed 3 has a river beside the area
    const highest = (seed: number, level: boolean): number => {
      const t = createTerrain({ preset: 'hills', seed, size: [120, 120], voxelSize: 0.25, edits: level ? [{ type: 'flatten', area: { shape: 'circle', x: 0, z: 0, radius: 10 }, falloff: 'auto' }] : [] });
      let step = 0;
      for (let a = 0; a < 6.28; a += 0.1) for (let r = 0; r < 40; r += 0.5) { const c = Math.cos(a), s = Math.sin(a); step = Math.max(step, Math.abs(t.height(c * r, s * r) - t.height(c * (r + 0.5), s * (r + 0.5)))); }
      return step;
    };
    for (const seed of [1, 2, 3]) expect(highest(seed, true)).toBeLessThanOrEqual(highest(seed, false) + 0.25);
  });
});

describe('backdrop', () => {
  it('starts at the edge of the map, at its height, and stays out of the way', () => {
    const doc = createWorld({ terrain: { preset: 'hills', size: [80, 80] } }), t = createTerrain(resolveScene(doc).terrain!.spec), g = createBackdrop(t, { distance: 200, trees: 0 });
    let inside = 0, gap = 0;
    for (const m of g.children as Mesh[]) {
      if (!/land/.test(m.name)) continue;
      const p = m.geometry.getAttribute('position'), n = m.geometry.getAttribute('normal');
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i);
        if (Math.abs(x) < 39.9 && Math.abs(z) < 39.9) inside++;
        if (n.getY(i) === 1 && Math.abs(x - 40) < 0.01 && Math.abs(z) < 39) gap = Math.max(gap, Math.abs(p.getY(i) - t.height(39.7, z)));
      }
    }
    expect(inside).toBe(0); expect(gap).toBeLessThan(2);
    const v = createWorldView(doc, { backdrop: { trees: 0 } });
    expect(find(v.group, 'backdrop')).toHaveLength(1); v.dispose();
  });
});

it('builder marks pieces as moving or solid', () => {
  const bp = new BlueprintBuilder(0.1, 'x').part('a').motion({ kind: 'float' }).solid(false).box([0, 0, 0], [2, 2, 2], 'stone').done();
  expect(bp.parts[0]).toMatchObject({ motion: { kind: 'float' }, solid: false });
});
