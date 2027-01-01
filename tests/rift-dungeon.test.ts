import { describe, expect, it } from 'vitest';
import { createCollisionWorld, createWorld, resolveScene } from '../src/index.js';

const doc = createWorld({ name: 'rift' });
doc.nodes.push({ id: 'd', asset: 'rift-dungeon', params: { seed: 7 }, position: [0, 0, 0] });
const scene = resolveScene(doc), solids = createCollisionWorld(scene.models);

/** Places a person can reach from the lookout without jumping, as cells of 0.5 m and the height of the feet. */
function explore(): Map<string, number[]> {
  const S = 0.5, seen = new Map<string, number[]>(), queue: [number, number, number][] = [[-40, 64, 14]];
  const visit = (i: number, j: number, y: number): boolean => { const k = `${i},${j}`, l = seen.get(k); if (!l) { seen.set(k, [y]); return true; } if (l.some((h) => Math.abs(h - y) < 1)) return false; l.push(y); return true; };
  visit(...queue[0]!);
  while (queue.length) {
    const [i, j, y] = queue.pop()!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      // little by little, like somebody who walks
      let h = y, free = true;
      for (const k of [0.25, 0.5, 0.75, 1]) {
        const x = (i + di * k) * S, z = (j + dj * k) * S, floor = solids.support(x, z, 0.15, h + 0.45);
        if (floor < h - 0.6 || !solids.isFree(x, z, 0.26, floor + 0.45, floor + 1.7)) { free = false; break; }
        h = floor;
      }
      if (free && visit(i + di, j + dj, h)) queue.push([i + di, j + dj, h]);
    }
  }
  return seen;
}

describe('rift dungeon', () => {
  const reached = explore(), near = (x: number, y: number, z: number, r = 1.5): boolean => {
    for (let i = Math.floor((x - r) * 2); i <= (x + r) * 2; i++) for (let j = Math.floor((z - r) * 2); j <= (z + r) * 2; j++) if (reached.get(`${i},${j}`)?.some((h) => Math.abs(h - y) < 0.8)) return true;
    return false;
  };
  it.each([
    ['court', -20, 12, 6], ['corridor behind the terrace', -21, 12, -8.5], ['left terrace', -24, 17, -3.5], ['inside the great dome', -24, 17.25, -11],
    ['well plaza', 7.5, 12, 11], ['basin plaza', 16.5, 12, -4], ['crater', 19, 12, -11.5], ['tower base', 4, 14, -14], ['inside the tower', -1, 14.25, -15],
    ['tower gallery', 4.5, 22, -17], ['upper alcove', -30, 22, -33], ['far gallery', 0, 14, -34], ['inside a far dome', 8, 14.25, -36],
    ['right landing', 20, 12, 15], ['right terrace', 34, 15, 15], ['inside the right dome', 37, 15.25, 5], ['right gallery', 35, 22, -18],
    ['low front', 6, 2.5, 26], ['well chamber', 3, 2.5, 11], ['low path', 20, 2.5, 3], ['rift island', 19, 2.5, -13.5],
  ])('%s can be reached on foot', (_name, x, y, z) => { expect(near(x, y, z)).toBe(true); });
  it('has no warnings and keeps its torches on the floor', () => {
    expect(scene.warnings).toEqual([]);
    const ground = createCollisionWorld(scene.models.filter((q) => /cavern|walkways|bone-tower|dome/.test(q.path)));
    for (const m of scene.models.filter((q) => /torch-\d|explorer|guardian|guard-/.test(q.path))) { const [x, y, z] = m.transform.position; expect(Math.abs(ground.support(x, z, 0.1, y + 0.3) - y), m.path).toBeLessThan(0.3); }
  }, 60_000);
});
