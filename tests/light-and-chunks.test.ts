import { Box3, DataUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PointLight, Raycaster, Scene, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { createWorld, type Blueprint, type WorldDocument } from '../src/index.js';
import { bakeLights, createWorldView, LightVolume, type FixedLight, type LightGrid, type LightVolumeOptions } from '../src/render/index.js';

const bake = (o: LightVolumeOptions): LightGrid => { const s = bakeLights(o); for (;;) { const r = s.next(); if (r.done) return r.value; expect(r.value).toBeGreaterThanOrEqual(0); expect(r.value).toBeLessThanOrEqual(1); } };
const lamp = (x: number, more: Partial<FixedLight> = {}): FixedLight => ({ position: { x, y: 2.5, z: 2.5 }, color: '#ffffff', intensity: 10, distance: 12, ...more });
const room = { min: [0, 0, 0], size: [20, 5, 5] } as const;
/** Cell in the middle row. */
const read = (g: LightGrid, i: number): { red: number; flame: number; x: number } => { const t = (i + 20 * (2 + 5 * 2)) * 4; return { red: DataUtils.fromHalfFloat(g.color[t]!), flame: DataUtils.fromHalfFloat(g.color[t + 3]!), x: g.direction[t]! / 127.5 - 1 }; };

describe('light volume', () => {
  it('gives what a point light gives, and points at it', () => {
    const g = bake({ ...room, lights: [lamp(2.5)] });
    expect(g.cells).toEqual([20, 5, 5]);
    expect(read(g, 6).red).toBeCloseTo((10 / 16) * (1 - (4 / 12) ** 4) ** 2, 2); expect(read(g, 6).x).toBeCloseTo(-1, 1); expect(read(g, 15).red).toBe(0);
  });
  it('adds lamps, and knows how much of it is flame', () => {
    const g = bake({ ...room, lights: [lamp(2.5), lamp(10.5, { flame: true })] }), middle = read(g, 6);
    expect(middle.red).toBeCloseTo(2 * read(bake({ ...room, lights: [lamp(2.5)] }), 6).red, 2); expect(middle.flame).toBeCloseTo(0.5, 2); expect(middle.x).toBeCloseTo(0, 1);
  });
  it('is held back by walls', () => {
    const open = bake({ ...room, lights: [lamp(2.5)] }), walled = bake({ ...room, lights: [lamp(2.5)], blocked: (x) => x > 5 && x < 8, leak: 0.1 });
    expect(read(walled, 4).red).toBeCloseTo(read(open, 4).red, 4); expect(read(walled, 10).red).toBeLessThan(read(open, 10).red * 0.3); expect(read(walled, 10).red).toBeGreaterThan(0);
  });
  it('changes only materials that react to light, once, and shares the copies', async () => {
    const v = await LightVolume.create({ ...room, lights: [lamp(2.5)] }), scene = new Scene(), stone = new MeshStandardMaterial(), glow = new MeshBasicMaterial(), a = new Mesh(undefined, [stone, glow]), b = new Mesh(undefined, stone);
    scene.add(a, b, new PointLight()); v.apply(scene);
    const lit = b.material;
    expect(lit).not.toBe(stone); expect(a.material).toEqual([lit, glow]);
    v.apply(scene); expect(b.material).toBe(lit); expect((lit as MeshStandardMaterial).customProgramCacheKey()).toContain('|volume');
    v.dispose();
  });
});

const wall: Blueprint = { voxelSize: 0.5, parts: [{ name: 'a', ops: [{ op: 'box', from: [-80, 0, -4], to: [80, 24, 4], tex: 'stone' }] }], anchors: [{ name: 'top', kind: 'light', position: [0, 24, 0] }] };
const world = (): WorldDocument => { const d = createWorld({}); d.blueprints = { wall, post: { voxelSize: 0.5, parts: [{ name: 'a', ops: [{ op: 'box', from: [0, 0, 0], to: [2, 6, 2], tex: 'stone' }] }] } }; d.nodes.push({ id: 'wall', blueprint: 'wall', position: [0, 0, 0] }, { id: 'post', blueprint: 'post', position: [0, 0, 10] }); return d; };
const count = (g: BufferGeometry): number => g.getIndex()!.count;

describe('blocks', () => {
  const near = (v: ReturnType<typeof createWorldView>): Mesh[] => v.getObject('wall')!.children.filter((c) => c.visible) as Mesh[];
  it('draws the same faces in blocks with their own boxes', () => {
    const whole = createWorldView(world()), v = createWorldView(world(), { chunks: 16 }), parts = near(v);
    expect(parts.length).toBeGreaterThan(3); expect(parts.reduce((n, m) => n + count(m.geometry), 0)).toBe(count(whole.getObject('wall')!.geometry));
    const box = new Box3(); for (const m of parts) box.union(m.geometry.boundingBox!);
    expect(box.equals(whole.getObject('wall')!.geometry.boundingBox!)).toBe(true);
    expect(v.getObject('post')!.children).toHaveLength(0); expect(v.bounds('wall')).toEqual(whole.bounds('wall')); expect(v.lights()).toHaveLength(1);
    expect(v.pick(new Raycaster(new Vector3(30, 50, 0), new Vector3(0, -1, 0)))!.path).toBe('wall');
    whole.dispose(); v.dispose();
  });
  it('simplifies far blocks and hides with the node', () => {
    const v = createWorldView(world(), { chunks: 16, chunkReach: 30 }), c = new PerspectiveCamera(), all = v.getObject('wall')!.children.length, full = near(v).reduce((n, m) => n + count(m.geometry), 0);
    c.position.set(-40, 5, 10); c.updateMatrixWorld(); v.update(c, 1);
    const mixed = near(v); expect(mixed.reduce((n, m) => n + count(m.geometry), 0)).toBeLessThan(full); expect(mixed.length).toBeLessThan(all);
    // every block is there, in one of its two forms
    const box = new Box3(); for (const m of mixed) box.union(m.geometry.boundingBox!); expect(box.max.x).toBe(40); expect(box.min.x).toBe(-40);
    v.setVisible('wall', false); expect(v.getObject('wall')!.visible).toBe(false); expect(v.extract('wall')!.geometry.getIndex()!.count).toBe(full);
    v.setDocument(createWorld({})); expect(v.getObject('wall')).toBeNull(); v.dispose();
  });
});
