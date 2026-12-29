import { describe, expect, it } from 'vitest';
import { applyTransform, compileBlueprint, createWorld, defineComposer, defineTexture, loadWorld, resolveScene, rotate2, saveWorld, textureSampler, WorldEditor } from '../src/index.js';

defineComposer({
  id: 'test-yard', name: 'Yard', category: 'custom', description: 'Two wells for tests', tags: ['test'], params: { gap: { type: 'number', default: 6, min: 3, max: 20, description: 'Distance' } },
  footprint: (p) => ({ width: p.gap + 4, depth: 4 }),
  compose: (p) => ({
    nodes: [-1, 1].map((s, i) => ({ id: `well-${i + 1}`, asset: 'well', params: { seed: 1 }, position: [(s * p.gap) / 2, 0, 0], snap: true })),
    terrain: [{ type: 'path', points: [[-p.gap / 2, 0], [p.gap / 2, 0]], width: 2, texture: 'dirt_path' }],
  }),
});

describe('transforms', () => {
  it('rotation 90 turns the front (+Z) to +X, like Three.js rotation.y', () => {
    expect(rotate2(0, 1, 90)).toEqual([1, -0]);
    const a = rotate2(0.3, 1, 37), r = (37 * Math.PI) / 180;
    expect(a[0]).toBeCloseTo(0.3 * Math.cos(r) + Math.sin(r)); expect(a[1]).toBeCloseTo(-0.3 * Math.sin(r) + Math.cos(r));
    expect(applyTransform({ position: [5, 1, 0], rotation: 90, scale: 2 }, [0, 1, 1])).toEqual([7, 3, 0]);
  });
});
describe('blueprint operations', () => {
  const count = (ops: Parameters<typeof compileBlueprint>[0]['parts'][0]['ops']) => compileBlueprint({ voxelSize: 0.1, parts: [{ name: 'a', ops }] }).cells.size;
  it('add, carve, fill, paint, hollow, mirror, repeat', () => {
    expect(count([{ op: 'box', from: [0, 0, 0], to: [4, 4, 4], tex: '#FF0000' }])).toBe(64);
    expect(count([{ op: 'box', from: [0, 0, 0], to: [4, 4, 4], tex: '#FF0000', hollow: 1 }])).toBe(56);
    expect(count([{ op: 'box', from: [0, 0, 0], to: [4, 4, 4], tex: '#FF0000' }, { op: 'box', from: [1, 1, 0], to: [3, 3, 4], mode: 'carve' }])).toBe(48);
    expect(count([{ op: 'box', from: [0, 0, 0], to: [2, 1, 1], tex: '#FF0000', mirror: 'x', repeat: { count: 3, step: [0, 2, 0] } }])).toBe(12);
    expect(count([{ op: 'box', from: [0, 0, 0], to: [2, 2, 2], tex: '#FF0000', mode: 'paint' }])).toBe(0);
  });
  it('explains mistakes', () => {
    expect(() => count([{ op: 'box', from: [0, 0, 0], to: [1, 1, 1] }])).toThrow(/needs "tex"/);
    expect(() => count([{ op: 'box', from: [0, 0, 0], to: [1, 1, 1], tex: 'stone_brick' }])).toThrow(/Similar.*stone_bricks/);
    expect(() => count([{ op: 'box', from: [0, 0, 0], to: [9999, 9999, 9999], tex: 'stone' }])).toThrow(/limit/);
  });
});
describe('textures', () => {
  it('accepts custom pixel images', () => {
    defineTexture({ id: 'test_pixels', pattern: 'image', colors: ['#000000', '#FFFFFF'], options: { width: 2, pixels: [0, 1, 1, 0] } });
    const s = textureSampler('test_pixels');
    expect(s.sample(0, 1, 0)[0]).toBe(0); expect(s.sample(1, 1, 0)[0]).toBe(1); expect(s.sample(0, 0, 0)[0]).toBe(1);
  });
});
describe('WorldEditor', () => {
  it('adds, edits inside a composer, regenerates and undoes', () => {
    const e = new WorldEditor(createWorld({ seed: 3 }));
    const yard = e.add({ asset: 'test-yard', id: 'yard' });
    expect(e.doc.nodes[0]!.children).toBeUndefined();
    e.update('yard/well-2', { position: [9, 0, 1], params: { roof: false } });
    expect(resolveScene(e.doc).models.map((m) => m.transform.position[0])).toEqual([-3, 9]);
    e.regenerate(yard);
    expect(resolveScene(e.doc).models[1]!.transform.position[0]).toBe(3);
    e.undo();
    expect(resolveScene(e.doc).models[1]!.transform.position[0]).toBe(9);
    e.redo();
    e.update('yard', { params: { gap: 10 } });
    expect(resolveScene(e.doc).models[1]!.transform.position[0]).toBe(5);
    expect(loadWorld(saveWorld(e.doc))).toEqual(e.doc);
  });
  it('is all or nothing and gives useful errors', () => {
    const e = new WorldEditor(createWorld());
    e.add({ asset: 'well' });
    const before = saveWorld(e.doc);
    expect(() => e.transaction(() => { e.add({ asset: 'well' }); e.remove('nope'); })).toThrow(/root has: well/);
    expect(saveWorld(e.doc)).toBe(before);
    expect(() => e.add({ asset: 'wel' })).toThrow(/Unknown generator/);
    e.transaction(() => { e.add({ asset: 'well' }); e.add({ asset: 'well' }); });
    expect(e.doc.nodes).toHaveLength(3);
    e.undo();
    expect(saveWorld(e.doc)).toBe(before);
  });
  it('detaches a model into an editable blueprint with the same voxels', () => {
    const e = new WorldEditor(createWorld()), p = e.add({ asset: 'well' });
    const cells = () => { const m = resolveScene(e.doc).models[0]!; return compileBlueprint(m.blueprint(), { seed: m.seed, edits: m.edits }).cells.size; };
    const n = cells(), id = e.detach(p);
    expect(cells()).toBe(n);
    e.setBlueprintPart(id, 'roof', null);
    expect(cells()).toBeLessThan(n);
    expect(e.validate()).toEqual([]);
  });
  it('snaps to edited terrain', () => {
    const e = new WorldEditor(createWorld({ terrain: { preset: 'flat', size: [40, 40] } }));
    e.add({ asset: 'well', position: [5, 0, 0] });
    e.editTerrain({ type: 'raise', area: { shape: 'circle', x: 5, z: 0, radius: 4 }, amount: 3 });
    expect(resolveScene(e.doc).models[0]!.transform.position[1]).toBe(3);
  });
});
