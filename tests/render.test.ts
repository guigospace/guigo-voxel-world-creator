import { BatchedMesh, Mesh, PerspectiveCamera, Raycaster, Vector3, type Group } from 'three';
import { describe, expect, it } from 'vitest';
import { createWorld, defineComposer, WorldEditor, type Blueprint, type WorldDocument } from '../src/index.js';
import { createAssetObject, createBlueprintObject, createWorldView, createWorldViewAsync, WorldView } from '../src/render/index.js';

const box = (tex: string, h = 10): Blueprint => ({ voxelSize: 0.1, parts: [{ name: 'a', ops: [{ op: 'box', from: [-5, 0, -5], to: [5, h, 5], tex }] }], anchors: [{ name: 'top', kind: 'seat', position: [0, h, 0] }] });
const world = (copies = 5): WorldDocument => {
  const doc = createWorld({ terrain: { preset: 'flat', size: [80, 80] } });
  doc.blueprints = { post: box('stone'), single: box('oak_planks', 20) };
  for (let i = 0; i < copies; i++) doc.nodes.push({ id: `post-${i}`, blueprint: 'post', position: [i * 3 - 6, 0, 0], rotation: i * 30, scale: 1 + i * 0.1 });
  doc.nodes.push({ id: 'one', blueprint: 'single', position: [0, 0, 8], snap: true });
  return doc;
};
const meshes = (g: Group): Mesh[] => { const out: Mesh[] = []; g.traverse((o) => { if ((o as Mesh).isMesh) out.push(o as Mesh); }); return out; };
const camera = (): PerspectiveCamera => { const c = new PerspectiveCamera(60, 1, 0.1, 500); c.position.set(0, 5, 20); c.lookAt(0, 0, 0); c.updateMatrixWorld(); return c; };
const down = (x: number, z: number): Raycaster => new Raycaster(new Vector3(x, 50, z), new Vector3(0, -1, 0));

describe('WorldView', () => {
  it('batches repeated models and uses plain meshes for single ones', () => {
    const v = createWorldView(world());
    expect(v.warnings).toEqual([]); expect(v.stats).toMatchObject({ models: 6, geometries: 2, batches: 2 });
    v.update(camera(), 1);
    const batched = meshes(v.group).filter((m) => m instanceof BatchedMesh) as BatchedMesh[], shown = (): number => { let n = 0; for (const b of batched) for (let i = 0; i < 40; i++) { try { if (b.getVisibleAt(i)) n++; } catch { break; } } return n; };
    expect(batched).toHaveLength(1); expect(shown()).toBe(5);
    v.setVisible('post-1', false); expect(shown()).toBe(4); v.setVisible('post-1', true); v.update(camera(), 1); expect(shown()).toBe(5);
    expect(v.getObject('one')!.position.z).toBe(8); expect(v.getObject('post-1')).toBeNull();
    expect(v.getObject('one')!.userData.anchors[0].position[1]).toBeCloseTo(2);
    expect(v.bounds('one')!.max.y).toBeCloseTo(2); expect(v.bounds('post-4')!.max.y).toBeCloseTo(1.4); expect(v.bounds('nope')).toBeNull();
    v.dispose(); expect(v.group.children).toHaveLength(0);
  });
  it('picks models and ground, also when the group is moved', () => {
    const v = createWorldView(world());
    expect(v.pick(down(0, 8))).toMatchObject({ path: 'one', kind: 'model' }); expect(v.pick(down(0, 8))!.point.y).toBeCloseTo(2);
    expect(v.pick(down(3, 0))!.path).toBe('post-3');
    const g = v.pick(down(20, 20))!; expect(g.kind).toBe('ground'); expect(g.path).toBeNull(); expect(g.normal.y).toBeCloseTo(1);
    v.group.position.set(100, 0, 0); expect(v.pick(down(100, 8))!.path).toBe('one'); expect(v.pick(down(0, 8))).toBeNull();
    v.dispose();
  });
  it('rebuilds only what changed', () => {
    const e = new WorldEditor(world()), v = createWorldView(e.doc), ground = (): Mesh[] => meshes(v.group).filter((m) => m.userData.terrain === 'ground');
    const one = v.getObject('one')!, before = ground();
    e.update('post-0', { position: [-9, 0, 4] }); v.setDocument(e.doc);
    expect(v.getObject('one')).toBe(one); expect(ground()).toEqual(before); expect(v.pick(down(-9, 4))!.path).toBe('post-0');
    const geometry = one.geometry;
    e.update('one', { position: [1, 0, 8] }); v.setDocument(e.doc);
    expect(v.getObject('one')).not.toBe(one); expect(v.getObject('one')!.geometry).toBe(geometry);
    e.editTerrain({ type: 'raise', area: { shape: 'circle', x: 25, z: 25, radius: 3 }, amount: 2 }); v.setDocument(e.doc);
    const after = ground(), kept = after.filter((m) => before.includes(m));
    expect(after.length).toBe(before.length); expect(kept.length).toBeGreaterThan(0); expect(kept.length).toBeLessThan(before.length);
    expect(v.heightAt(25, 25)).toBe(2);
    let freed = 0; geometry.addEventListener('dispose', () => { freed++; });
    e.remove('one'); v.setDocument(e.doc); expect(freed).toBe(1); expect(v.stats.models).toBe(5);
    while (e.undo()); v.setDocument(e.doc); expect(v.stats.models).toBe(6); expect(v.heightAt(25, 25)).toBe(0);
    v.dispose();
  });
  it('notices new definitions of custom textures', () => {
    const e = new WorldEditor(world());
    e.setTexture({ id: 'test_render_tex', pattern: 'solid', colors: ['#FF0000'] });
    e.setBlueprint('single', box('test_render_tex'));
    const v = createWorldView(e.doc), red = (): number => v.getObject('one')!.geometry.getAttribute('color').getX(0);
    expect(red()).toBeCloseTo(1, 1);
    e.setTexture({ id: 'test_render_tex', pattern: 'solid', colors: ['#000000'] }); v.setDocument(e.doc);
    expect(red()).toBeCloseTo(0, 1); v.dispose();
  });
  it('hides, extracts and reports broken models without stopping', () => {
    const doc = world(); doc.blueprints!.bad = { voxelSize: 0.1, parts: [{ name: 'x', ops: [{ op: 'box', from: [0, 0, 0], to: [1, 1, 1], tex: 'not_a_texture' }] }] };
    doc.nodes.push({ id: 'bad', blueprint: 'bad', position: [0, 0, 0] });
    const v = createWorldView(doc);
    expect(v.warnings.join()).toMatch(/not_a_texture/); expect(v.stats.models).toBe(6);
    const m = v.extract('post-3')!; expect(m).toBeInstanceOf(Mesh); expect(v.pick(down(3, 0))!.kind).toBe('ground');
    v.setDocument(doc); expect(v.pick(down(3, 0))!.kind).toBe('ground');
    v.setVisible('post-3', true); expect(v.pick(down(3, 0))!.path).toBe('post-3'); v.dispose();
  });
  it('builds in slices, reports progress and can be replaced or cancelled', async () => {
    const seen: number[] = [], v = await createWorldViewAsync(world(), { budgetMs: 0, onProgress: (p) => seen.push(p.done / p.total) });
    expect(seen.at(-1)).toBe(1); expect(v.stats.models).toBe(6);
    const slow = v.setDocumentAsync(world(8), { budgetMs: 0 }); v.setDocument(world(4));
    expect(await slow).toBe(false); expect(v.stats.models).toBe(5); v.dispose();
    const c = new AbortController(); c.abort();
    await expect(createWorldViewAsync(world(), { budgetMs: 0, signal: c.signal })).rejects.toThrow(/cancelled/);
    expect(() => { const d = new WorldView(); d.dispose(); d.setDocument(world()); }).toThrow(/disposed/);
  });
});
describe('single objects', () => {
  defineComposer({ id: 'test-render-pair', name: 'Pair', category: 'custom', description: 'Two wells for the render tests', tags: ['test'], params: {}, footprint: () => ({ width: 10, depth: 4 }), compose: () => ({ nodes: [-3, 3].map((x, i) => ({ id: `w-${i}`, asset: 'well', params: { seed: 1 }, position: [x, 0, 0] })) }) });
  it('creates assets and blueprints', () => {
    const well = createAssetObject('well', { radius: 1 }) as Mesh; expect(well.isMesh).toBe(true); expect(well.userData.anchors[0].kind).toBe('interact');
    const pair = createAssetObject('test-render-pair'); expect(pair.children).toHaveLength(2); expect((pair.children[0] as Mesh).geometry).toBe((pair.children[1] as Mesh).geometry);
    expect(createBlueprintObject(box('stone')).geometry.boundingBox!.max.y).toBeCloseTo(1);
    expect(() => createAssetObject('nope-nope')).toThrow(/Unknown generator/);
  });
});
