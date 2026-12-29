import { describe, expect, it } from 'vitest';
import { createCollisionWorld, createTerrain, generateWorld, resolveScene, type SceneNode, type TerrainEdit, type Terrain } from '../src/index.js';

type Cave = Extract<TerrainEdit, { type: 'cave' }>;
const cavesOf = (t: Terrain): Cave[] => (t.spec.edits ?? []).filter((e) => e.type === 'cave');

describe('natural caves', () => {
  it('digs uneven galleries and leaves the ground above alone', () => {
    const hill = { type: 'raise', area: { shape: 'circle', x: 0, z: 0, radius: 26 }, amount: 14, falloff: 6 } as const;
    const cave: Cave = { type: 'cave', points: [[0, 1, 12], [0, 1, 0], [0, 1, -12]], radius: [2, 5, 2], height: [3, 6, 3], seed: 3 };
    const make = (edits: TerrainEdit[]): Terrain => createTerrain({ preset: 'flat', seed: 1, size: [80, 80], voxelSize: 0.25, edits }), t = make([hill, cave]);
    const width = (z: number): number => { let n = 0; for (let x = -12; x < 12; x += 0.25) if (!t.isSolid(x, 2.4, z)) n += 0.25; return n; };
    expect(t.height(0, 0)).toBe(14); expect(t.floorBelow(0, 2.5, 0)).toBeLessThan(2); expect(t.ceilingAbove(0, 2.5, 0)).toBeGreaterThan(4);
    expect(width(0)).toBeGreaterThan(width(11) + 2);
    // a tube would have the same ceiling all along its middle
    expect(new Set([-8, -6, -4, -2, 0, 2, 4, 6, 8].map((z) => t.ceilingAbove(0, 2.4, z))).size).toBeGreaterThan(4);
    // moved with its origin it keeps its shape
    const moved = make([{ ...hill, area: { ...hill.area, x: 8 } }, { ...cave, points: cave.points.map(([x, y, z]) => [x + 8, y, z]), origin: { x: 8, z: 0 } }]);
    for (const [x, z] of [[0, 0], [2, 3], [-3, 1], [1, -8]] as const) expect(moved.ceilingAbove(x + 8, 2.4, z)).toBe(t.ceilingAbove(x, 2.4, z));
  });

  it('puts caves in the hillsides of a world, open at the mouth and under rock inside', () => {
    let found = 0;
    for (const seed of [3, 4, 5]) {
      const doc = generateWorld({ seed, size: 200, terrain: 'mountains', pois: 1, nature: false, caves: 2 }), r = resolveScene(doc), t = r.terrain as Terrain;
      for (const node of doc.nodes.filter((n: SceneNode) => n.asset === 'mountain-cave')) {
        found++;
        const digs = cavesOf(t).filter((e) => Math.hypot(e.origin!.x - node.position[0], e.origin!.z - node.position[2]) < 0.01), main = digs[0]!.points;
        expect(main.length).toBeGreaterThan(9);
        expect(t.ceilingAbove(main[1]![0], main[1]![1] + 1, main[1]![2])).toBe(Infinity);
        for (const [x, y, z] of digs.flatMap((d) => d.points.slice(d === digs[0] ? 8 : 0))) { expect(t.height(x, z)).toBeGreaterThan(y + 4); expect(t.inBounds(x, z)).toBe(true); }
        for (const [x, y, z] of main) if (t.waterLevel !== null) expect(y, `${x},${z}`).toBeGreaterThan(t.waterLevel);
      }
    }
    expect(found).toBeGreaterThan(2);
  }, 30_000);

  it('can be walked to the end of every gallery', () => {
    const doc = generateWorld({ seed: 8, size: 176, terrain: { preset: 'hills', voxelSize: 0.25 }, pois: 0, nature: false, caves: 1 }), r = resolveScene(doc), t = r.terrain as Terrain, node = doc.nodes.find((n) => n.asset === 'mountain-cave')!;
    const solids = createCollisionWorld(r.models.filter((m) => m.path.startsWith(node.id))), s = 0.25, a = ((node.rotation ?? 0) * Math.PI) / 180, x0 = node.position[0] + Math.sin(a) * 3, z0 = node.position[2] + Math.cos(a) * 3;
    const key = (x: number, z: number, y: number): string => `${Math.round((x - x0) / s)},${Math.round((z - z0) / s)},${y === t.height(x, z)}`, queue: [number, number, number][] = [[x0, z0, t.height(x0, z0)]], seen = new Set([key(...queue[0]!)]);
    for (const [x, z, y] of queue) for (const [dx, dz] of [[s, 0], [-s, 0], [0, s], [0, -s]] as const) {
      const nx = x + dx, nz = z + dz, f = t.floorBelow(nx, y + 0.5, nz);
      if (seen.has(key(nx, nz, f)) || f > y + 0.51 || f < y - 1.2 || (f === t.height(nx, nz) && Math.hypot(nx - node.position[0], nz - node.position[2]) > 12)) continue;
      if (t.isSolid(nx, f + 1.5, nz) || !solids.isFree(nx, nz, 0.26, f + 0.45, f + 1.44)) continue;
      seen.add(key(nx, nz, f)); queue.push([nx, nz, f]);
    }
    for (const d of cavesOf(t)) { const [x, y, z] = d.points[d.points.length - 1]!; expect(queue.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1 && Math.abs(q[2] - y) < 1.3)).toBe(true); }
  }, 30_000);

  it('says when the land is too flat, and still works without a hill', () => {
    const doc = generateWorld({ seed: 1, size: 120, terrain: 'flat', caves: 2, pois: 0 });
    expect(JSON.stringify(doc.meta)).toContain('0 of 2 caves');
    expect(resolveScene({ ...doc, nodes: [{ id: 'c', asset: 'mountain-cave', position: [0, 0, 0], snap: true }] }).models.map((m) => m.asset)).toEqual(['cave-entrance']);
  });
});
