import { describe, expect, it } from 'vitest';
import { createCollisionWorld, createTerrain, createWorld, FLORIPA, resolveScene } from '../src/index.js';

const doc = createWorld({ name: 'floripa' });
doc.terrain = { preset: 'floripa-bay', seed: 7, size: [...FLORIPA.size], voxelSize: 0.5 };
doc.nodes.push({ id: 'c', asset: 'floripa-centro', params: { seed: 7 }, position: [0, 0, 0] }, { id: 'h', asset: 'floripa-horizonte', params: { seed: 7 }, position: [0, 0, 0] });
const scene = resolveScene(doc), terrain = createTerrain(scene.terrain!.spec), solids = createCollisionWorld(scene.models.filter((m) => m.path.startsWith('c')));
const floor = (x: number, z: number, top: number): number => Math.max(terrain.height(x, z), solids.support(x, z, 0.15, top));

/** Square metres a person can reach from the sea end of the square, without jumping or swimming. */
function explore(): Map<string, number> {
  const seen = new Map<string, number>(), queue: [number, number][] = [[110, 64]];
  seen.set('110,64', floor(110, 64, 4));
  while (queue.length) {
    const [i, j] = queue.pop()!, y = seen.get(`${i},${j}`)!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const key = `${i + di},${j + dj}`;
      if (seen.has(key)) continue;
      let h = y, free = true;
      for (const k of [0.25, 0.5, 0.75, 1]) {
        const x = i + di * k, z = j + dj * k;
        if (!terrain.inBounds(x, z)) { free = false; break; }
        const next = floor(x, z, h + 0.45);
        if (next < 0 || next < h - 0.7 || next > h + 0.6 || !solids.isFree(x, z, 0.26, next + 0.45, next + 1.7)) { free = false; break; }
        h = next;
      }
      if (free) { seen.set(key, h); queue.push([i + di, j + dj]); }
    }
  }
  return seen;
}

describe('historic centre of Florianópolis', () => {
  const reached = explore(), near = (x: number, z: number, r = 2): boolean => { for (let i = Math.round(x - r); i <= x + r; i++) for (let j = Math.round(z - r); j <= z + r; j++) if (reached.has(`${i},${j}`)) return true; return false; };
  it('resolves without warnings', () => { expect(scene.warnings).toEqual([]); });
  it.each([
    ['east arches of the market', -99, 107], ['walk of the market', -133, 107], ['west arches of the market', -168, 107], ['Rua Conselheiro Mafra', -130, 69], ['customs house', -37, 101],
    ['under the fig tree', 133, -19], ['bandstand', 124, 24], ['monument', 137, -66], ['door of the palace', 84, -69], ['door of the cathedral', 112, -124], ['quay', -60, 154], ['west end of the quay', -205, 154], ['north streets', -90, -150],
  ])('%s can be reached on foot', (_name, x, z) => { expect(near(x, z)).toBe(true); });
  it('keeps people on the ground and out of walls', () => {
    const town = createCollisionWorld(scene.models.filter((m) => m.path.startsWith('c') && !/pedestre/.test(m.path)));
    for (const m of scene.models.filter((q) => /pedestre/.test(q.path))) { const [x, y, z] = m.transform.position; expect(Math.abs(terrain.height(x, z) - y), m.path).toBeLessThan(0.6); expect(town.isFree(x, z, 0.2, y + 0.5, y + 1.7), m.path).toBe(true); }
  });
  it('has the bridge over the water, from the island to the continent', () => {
    const bridge = scene.models.find((m) => m.asset === 'ponte-hercilio-luz')!, [x, , z] = bridge.transform.position, { bridge: b } = FLORIPA;
    expect(Math.hypot(x - b.x, z - b.z)).toBeCloseTo(b.length / 2, 1);
    const field = terrain.columns.field, at = (t: number): number => field.height(b.x + b.dx * t, b.z + b.dz * t);
    for (const t of [0, 820]) { expect(at(t), `end ${t}`).toBeGreaterThan(12); expect(at(t)).toBeLessThan(33); }
    for (const t of [240, 410, 580]) expect(at(t)).toBeLessThan(0);
  });
});
