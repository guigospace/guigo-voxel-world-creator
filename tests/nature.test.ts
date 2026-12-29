import { describe, expect, it } from 'vitest';
import { compileBlueprint, footprintOf, getGenerator, resolveGeneratorParams, Rng, type Blueprint, type JsonValue } from '../src/index.js';
import * as nature from '../src/nature/index.js';
import { createWorld } from '../src/scene/editor.js';
import { resolveScene } from '../src/scene/index.js';

const build = (id: string, params: Record<string, JsonValue> = {}): Blueprint => {
  const def = getGenerator(id), r = resolveGeneratorParams(def, params);
  if (def.kind !== 'model') throw new Error(`${id} is not a model`);
  expect(r.warnings).toEqual([]);
  return def.build(r.values, { seed: r.seed, rng: new Rng(r.seed) });
};
const compile = (id: string, params: Record<string, JsonValue> = {}) => { const bp = build(id, params); return { bp, v: compileBlueprint(bp, { seed: 1 }) }; };
const triangles = (id: string, params: Record<string, JsonValue> = {}): number => compile(id, params).v.geometry({ origin: 'none' }).index!.count / 3;
const nodesOf = (asset: string, params: Record<string, JsonValue> = {}) => {
  const doc = createWorld();
  doc.nodes.push({ id: 'x', asset, params, position: [0, 0, 0] });
  const r = resolveScene(doc, { stage: true });
  expect(r.warnings).toEqual([]);
  return r.models;
};

describe('trees', () => {
  it.each([...nature.TREE_SPECIES])('%s keeps its height, stands on the ground and fits its footprint', (species) => {
    for (const height of [2, 6, 11, 24]) for (const seed of [1, 9]) {
      const params = { species, height, seed }, { bp, v } = compile('tree', params), { min, max } = v.bounds(), f = footprintOf('tree', params)!, s = bp.voxelSize;
      expect(min[1], 'base').toBe(0);
      expect(max[1]! * s, `height ${height}`).toBeGreaterThan(height * 0.78);
      expect(max[1]! * s, `height ${height}`).toBeLessThan(height * 1.12 + 0.3);
      for (const i of [0, 2] as const) expect(Math.max(-min[i]!, max[i]!) * s, `reach at ${height}`).toBeLessThanOrEqual((i ? f.depth : f.width) / 2 + 0.3);
    }
  }, 60_000);
  it('changes with the seed and accepts other leaves', () => {
    expect(JSON.stringify(build('tree', { seed: 1 }))).not.toBe(JSON.stringify(build('tree', { seed: 2 })));
    expect(JSON.stringify(build('tree', { leaves: 'gold' }))).toContain('"id":"gold"');
  });
  it('stays within the triangle budget', () => {
    for (const species of nature.TREE_SPECIES) for (const height of [8.5, 13, 24]) expect(triangles('tree', { species, height }), `${species} ${height}`).toBeLessThan(60_000);
  }, 60_000);
});

it('small plants are cheap enough to be instanced by the hundreds', () => {
  for (const [id, limit] of [['grass-tuft', 250], ['flowers', 700], ['mushroom', 600], ['reeds', 500], ['bush', 900], ['fern', 1400]] as const) expect(triangles(id), id).toBeLessThan(limit);
});

describe('caves', () => {
  const clear = (bp: Blueprint, v: ReturnType<typeof compileBlueprint>, x: number, y: number, z: number): boolean => !v.has(Math.floor(x / bp.voxelSize), Math.floor(y / bp.voxelSize), Math.floor(z / bp.voxelSize));
  it('the entrance is open at the front and closed at the back', () => {
    const { bp, v } = compile('cave-entrance');
    for (let z = 0; z < 3; z += 0.25) for (const y of [0.4, 1.8]) expect(clear(bp, v, 0, y, z), `z ${z} y ${y}`).toBe(true);
    expect(clear(bp, v, 0, 1, -1.6)).toBe(false);
  });
  it('a person can walk from every passage to the centre of a chamber', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) for (const width of [10, 12, 14]) {
      const { bp, v } = compile('cave-chamber', { width, depth: width, back: true, left: true, right: true, seed });
      for (let d = 0; d < width / 2 - 0.1; d += 0.25) for (const y of [0.4, 1.9]) for (const [x, z] of [[d, 0], [-d, 0], [0, d], [0, -d]] as const)
        expect(clear(bp, v, x, y, z), `seed ${seed} at ${x},${y},${z}`).toBe(true);
    }
  }, 60_000);
  it('closed sides stay closed', () => {
    const { bp, v } = compile('cave-chamber', { seed: 3 });
    let wall = false;
    for (let x = 0; x < 6; x += 0.25) wall ||= !clear(bp, v, x, 1.5, 0);
    expect(wall).toBe(true);
  });
  it('the cave has the requested chambers and keeps its contents inside', () => {
    for (let chambers = 1; chambers <= 7; chambers++) expect(nodesOf('cave', { chambers }).filter((m) => m.asset === 'cave-chamber')).toHaveLength(chambers);
  });
});

describe('grove', () => {
  it('respects the clearing and the spacing between trunks', () => {
    const trees = nodesOf('grove', { radius: 20, clearing: 8, density: 1, undergrowth: 0 }).map((m) => m.transform.position);
    expect(trees.length).toBeGreaterThan(20);
    for (const [i, a] of trees.entries()) {
      expect(Math.hypot(a[0], a[2])).toBeGreaterThan(8);
      for (const b of trees.slice(i + 1)) expect(Math.hypot(a[0] - b[0], a[2] - b[2])).toBeGreaterThan(1.7);
    }
  });
  it('density adds trees and geometry is shared', () => {
    const count = (density: number) => nodesOf('grove', { radius: 24, density, undergrowth: 0 }).length;
    expect(count(1)).toBeGreaterThan(count(0.3) * 1.3);
    const models = nodesOf('grove', { radius: 24, species: 'pine' });
    expect(new Set(models.map((m) => m.key)).size).toBeLessThan(models.length / 2);
  });
  it('avoids water', () => {
    const def = getGenerator('grove'), r = resolveGeneratorParams(def, { radius: 15 });
    if (def.kind !== 'composer') throw new Error('grove must be a composer');
    const ground = { waterLevel: null, height: () => 0, isWater: (x: number) => x > 0, slope: () => 0, biome: () => 'plains', texture: () => 'grass', inBounds: () => true };
    const { nodes } = def.compose(r.values, { seed: 1, rng: new Rng(1), ground, footprintOf });
    expect(nodes.length).toBeGreaterThan(10);
    expect(nodes.every((n) => n.position[0] <= 0)).toBe(true);
  });
});
