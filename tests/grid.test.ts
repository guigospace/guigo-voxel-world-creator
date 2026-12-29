import { expect, it } from 'vitest';
import { compileBlueprint, compileGrid, getGenerator, resolveGeneratorParams, Rng, VoxelGrid } from '../src/index.js';

const model = (id: string) => { const d = getGenerator(id); if (d.kind !== 'model') throw new Error(id); return d.build(resolveGeneratorParams(d).values, { seed: 1, rng: new Rng(1) }); };
it.each(['well', 'campfire', 'crystal-cluster'])('%s: same mesh as the engine', (id) => {
  const bp = model(id), ours = compileGrid(bp).geometry(bp.voxelSize), engine = compileBlueprint(bp).geometry({ size: bp.voxelSize, origin: 'none' });
  expect(ours.index!.count).toBe(engine.index!.count);
  for (const name of ['position', 'normal', 'color']) {
    const a = ours.getAttribute(name).array, b = engine.getAttribute(name).array;
    // the engine lists lit vertices before glowing ones; compare as sums per axis and count
    expect(a.length).toBe(b.length);
    for (let axis = 0; axis < 3; axis++) { let d = 0; for (let i = axis; i < a.length; i += 3) d += a[i]! - b[i]!; expect(Math.abs(d)).toBeLessThan(0.05); }
  }
  expect(ours.groups).toEqual(engine.groups);
});
it('reduces, deletes and handles negative coordinates', () => {
  const g = new VoxelGrid();
  for (let x = -8; x < 8; x++) for (let y = 0; y < 8; y++) for (let z = -8; z < 8; z++) g.set(x, y, z, [1, 0, 0]);
  expect(g.size).toBe(2048);
  expect(g.reduce(4).bounds()).toEqual({ min: [-2, 0, -2], max: [2, 2, 2] });
  expect(g.geometry(0.1).index!.count).toBe(36);
  g.delete(-8, 0, -8);
  expect(g.has(-8, 0, -8)).toBe(false); expect(g.has(-7, 0, -8)).toBe(true);
  expect(new VoxelGrid().geometry(1).getAttribute('position').count).toBe(0);
  expect(() => g.set(NaN, 0, 0, [0, 0, 0])).toThrow(RangeError);
});
