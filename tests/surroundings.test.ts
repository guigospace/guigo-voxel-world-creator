import { BatchedMesh, PerspectiveCamera, type Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { applyTransform, compileGrid, createWorld, exportGLB, footprintOf, generateWorld, getGenerator, isSoftAsset, resolveScene, WorldEditor, type ResolvedModel, type TerrainSampler } from '../src/index.js';
import { createWorldView } from '../src/render/index.js';
import { backdropKey } from '../src/world/backdrop.js';
import type { Terrain } from '../src/terrain/index.js';

const hill = (nodes: Parameters<WorldEditor['add']>[0][], edits: object[] = []) => {
  const e = new WorldEditor(createWorld({ seed: 4, terrain: { preset: 'flat', size: [64, 64], voxelSize: 0.25 } }));
  // a hillside of about 40 degrees
  e.editTerrain({ type: 'raise', area: { shape: 'rect', x: 30, z: 0, width: 20, depth: 64 }, amount: 18, falloff: 20 }, ...(edits as never[]));
  for (const n of nodes) e.add(n);
  return e.doc;
};
/** Lowest and highest voxel of each column, metres above the ground there. */
function overGround(m: ResolvedModel, ground: TerrainSampler): { foot: number; top: number }[] {
  const bp = m.blueprint(), s = bp.voxelSize, cols = new Map<string, [number, number, number, number]>();
  compileGrid(bp, { seed: m.seed }).each((x, y, z) => { const k = `${x},${z}`, c = cols.get(k); if (c) { c[2] = Math.min(c[2], y); c[3] = Math.max(c[3], y); } else cols.set(k, [x, z, y, y]); });
  return [...cols.values()].map(([x, z, lo, hi]) => { const [wx, , wz] = applyTransform(m.transform, [(x + 0.5) * s, 0, (z + 0.5) * s]), g = ground.height(wx, wz); return { foot: m.transform.position[1] + lo * s - g, top: m.transform.position[1] + (hi + 1) * s - g }; });
}

vi.setConfig({ testTimeout: 30_000 });
describe('things on slopes', () => {
  it('fences follow the hillside', () => {
    const s = resolveScene(hill([{ asset: 'fence', params: { length: 8, style: 'picket' }, position: [12, 0, 0], snap: true }])), cols = overGround(s.models[0]!, s.terrain!);
    expect(s.terrain!.height(15.5, 0) - s.terrain!.height(8.5, 0)).toBeGreaterThan(3);
    // everything shows, and nothing hangs in the air
    expect(Math.min(...cols.map((c) => c.top))).toBeGreaterThan(0.2);
    const posts = cols.filter((c) => c.foot < 0.05);
    expect(posts.length).toBeGreaterThan(20);
    expect(Math.max(...cols.map((c) => c.top))).toBeLessThan(1.8);
  });
  it('keeps one shared shape on level ground', () => {
    const s = resolveScene(hill([{ asset: 'fence', params: { length: 4, seed: 1 }, position: [-20, 0, 0], snap: true }, { asset: 'fence', params: { length: 4, seed: 1 }, position: [-20, 0, 9], snap: true }]));
    expect(s.models[0]!.key).toBe(s.models[1]!.key);
  });
  it('generated worlds show their small objects', () => {
    for (const seed of [7, 12]) {
      const s = resolveScene(generateWorld({ seed, size: 128, terrain: { preset: 'hills', voxelSize: 0.25 }, pois: 2 }));
      let hidden = 0, all = 0;
      for (const m of s.models) {
        const def = getGenerator(m.asset!);
        // what is in a cave is under the ground on purpose
        if (m.tags.includes('interior')) continue;
        if ((def.category !== 'prop' && def.category !== 'nature') || def.kind !== 'model' || def.followsGround || /^(tree|dock|boat|bridge|reeds|lily-pads|pond)$/.test(def.id)) continue;
        const f = footprintOf(m.asset!)!, { position: [x, y, z] } = m.transform;
        all++; if (s.terrain!.height(x, z) - y > 0.5 * (f.height ?? 1) * m.transform.scale) hidden++;
      }
      expect(all).toBeGreaterThan(50); expect(hidden / all).toBeLessThan(0.05);
    }
  });
});

describe('grass fields', () => {
  it('lie on the ground and leave roads and buildings free', () => {
    const doc = hill([{ asset: 'grass-field', position: [12, 0, 0], snap: true }, { asset: 'cottage', position: [10, 0, 2], snap: true }], [{ type: 'path', points: [[4, -3], [20, -3]], width: 2, texture: 'dirt_path' }]);
    const s = resolveScene(doc), m = s.models.find((q) => q.asset === 'grass-field')!, cols = overGround(m, s.terrain!);
    expect(cols.length).toBeGreaterThan(50);
    expect(Math.max(...cols.map((c) => c.foot))).toBeLessThan(0.1);
    expect(Math.min(...cols.map((c) => c.top))).toBeGreaterThan(0);
    const bp = m.blueprint();
    compileGrid(bp).each((x, _y, z) => { const wz = m.transform.position[2] + (z + 0.5) * bp.voxelSize, wx = m.transform.position[0] + (x + 0.5) * bp.voxelSize; expect(String(s.terrain!.texture(wx, wz))).not.toMatch(/path/); expect(Math.hypot(wx - 10, wz - 2)).toBeGreaterThan(1.5); });
    expect(isSoftAsset('grass-field')).toBe(true);
  });
  it('are part of generated nature and can be turned off', () => {
    const count = (meadows: number): number => resolveScene(generateWorld({ seed: 7, size: 128, settlements: [], pois: 0, nature: { meadows } })).models.filter((m) => m.asset === 'grass-field').length;
    expect(count(0)).toBe(0); expect(count(1)).toBeGreaterThan(10); expect(count(2.5)).toBeGreaterThan(count(1));
  });
  it('are drawn with fewer blades from afar', () => {
    const v = createWorldView(hill([{ asset: 'grass-field', position: [-20, 0, 0], snap: true }]), { wind: 0.01 }), shown = (distance: number): number => {
      const c = new PerspectiveCamera(); c.position.set(-20, 2, distance); c.updateMatrixWorld(); v.update(c, 1);
      let n = 0;
      v.group.traverse((o: Object3D) => { if (o instanceof BatchedMesh && /field/.test(o.name)) for (let i = 0; i < o.instanceCount; i++) if (o.getVisibleAt(i)) n += o.getGeometryRangeAt(o.getGeometryIdAt(i))!.count; });
      return n;
    };
    const near = shown(6), far = shown(140);
    expect(far).toBeGreaterThan(0); expect(far).toBeLessThan(near / 2);
    v.setVisible('grass-field', false); expect(shown(6)).toBe(0);
    v.dispose();
  });
});

describe('backdrop of the document', () => {
  const small = { distance: 60, undergrowth: 0.5 };
  it('comes with generated worlds, is drawn by the view and can be refused', () => {
    const has = (doc: ReturnType<typeof createWorld>, o = {}): boolean => { const v = createWorldView(doc, o), r = v.group.children.some((c) => c.name === 'backdrop'); v.dispose(); return r; };
    const world = (backdrop: boolean | object) => generateWorld({ seed: 2, size: 64, settlements: [], pois: 0, nature: false, backdrop });
    expect(generateWorld({ size: 64, settlements: [], pois: 0 }).backdrop).toEqual({});
    expect(world(false).backdrop).toBeUndefined();
    expect(has(world(small))).toBe(true); expect(has(world(small), { backdrop: false })).toBe(false); expect(has(world(false))).toBe(false);
  });
  it('is edited with undo and only rebuilt when the border changes', () => {
    const e = new WorldEditor(createWorld({ terrain: { preset: 'hills', size: [64, 64] } })), key = (): string => backdropKey(resolveScene(e.doc).terrain as Terrain, {});
    e.setBackdrop(small); e.setBackdrop({ hills: 10 }); expect(e.doc.backdrop).toEqual({ ...small, hills: 10 });
    e.undo(); expect(e.doc.backdrop).toEqual(small); e.setBackdrop(null); expect(e.doc.backdrop).toBeUndefined();
    const before = key();
    e.editTerrain({ type: 'raise', area: { shape: 'circle', x: 0, z: 0, radius: 5 }, amount: 4 }); expect(key()).toBe(before);
    e.editTerrain({ type: 'raise', area: { shape: 'circle', x: 32, z: 0, radius: 5 }, amount: 4 }); expect(key()).not.toBe(before);
  });
  it('goes into a GLB only when asked', () => {
    const doc = generateWorld({ seed: 2, size: 64, settlements: [], pois: 0, nature: false, backdrop: small }), names = (backdrop: boolean): string => new TextDecoder().decode(exportGLB(doc, { backdrop }).slice(0, 400_000));
    expect(names(false)).not.toContain('backdrop/'); expect(names(true)).toContain('backdrop/land-1');
  });
});
