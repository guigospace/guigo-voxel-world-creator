import { describe, expect, it } from 'vitest';
import type { Voxels } from 'guigo-voxel-engine';
import { compileBlueprint } from '../src/core/compile.js';
import { footprintOf, getGenerator, resolveGeneratorParams } from '../src/core/registry.js';
import { rotate2 } from '../src/core/math.js';
import { Rng } from '../src/core/rng.js';
import type { Blueprint, JsonValue, ModelDefinition } from '../src/core/types.js';
import '../src/textures/index.js';
import { buildingKit, interiorRooms, listBuildings } from '../src/structures/index.js';

type Params = Record<string, JsonValue>;
function make(id: string, params: Params): { bp: Blueprint; v: Voxels } {
  const def = getGenerator(id) as ModelDefinition, { values, seed } = resolveGeneratorParams(def, params), bp = def.build(values, { seed, rng: new Rng(seed) });
  return { bp, v: compileBlueprint(bp, { seed }) };
}
/** Dense copy of the voxels: walking tests read millions of cells. */
class Grid {
  readonly min: number[]; readonly size: number[]; private readonly data: Uint8Array;
  constructor(v: Voxels) {
    const { min, max } = v.bounds(); this.min = min.map((n) => n - 6); this.size = max.map((n, i) => n - this.min[i]! + 26);
    this.data = new Uint8Array(this.size[0]! * this.size[1]! * this.size[2]!);
    for (let x = min[0]!; x <= max[0]!; x++) for (let y = min[1]!; y <= max[1]!; y++) for (let z = min[2]!; z <= max[2]!; z++) if (v.has(x, y, z)) this.data[this.index(x, y, z)] = 1;
  }
  index(x: number, y: number, z: number): number { return ((x - this.min[0]!) * this.size[1]! + (y - this.min[1]!)) * this.size[2]! + (z - this.min[2]!); }
  has(x: number, y: number, z: number): boolean { return this.data[this.index(x, y, z)] === 1; }
}
/** A person: 0.4 m wide, 1.8 m tall, able to climb 0.3 m. */
function stands(v: Grid, x: number, y: number, z: number): boolean {
  for (let dy = 3; dy < 18; dy++) for (let dx = -2; dx < 2; dx++) for (let dz = -2; dz < 2; dz++) if (v.has(x + dx, y + dy, z + dz)) return false;
  return true;
}
function floorAt(v: Grid, x: number, y: number, z: number): number | null {
  for (let t = Math.min(y + 3, v.size[1]! - 25); t >= Math.max(0, y - 3); t--) if ((t === 0 || v.has(x, t - 1, z)) && !v.has(x, t, z)) return t;
  return null;
}
/** Cells reached on foot from the outside of the front door, as "x,y,z". The terrain is y = 0. */
function walk(voxels: Voxels, start: readonly number[]): Set<string> {
  const v = new Grid(voxels), seen = new Set<string>(), queue: number[][] = [[...start]], [x0, , z0] = v.min as [number, number, number];
  const push = (x: number, y: number, z: number): void => {
    if (x < x0 + 3 || x > x0 + v.size[0]! - 20 || z < z0 + 3 || z > z0 + v.size[2]! - 20) return;
    const g = floorAt(v, x, y, z); if (g === null) return;
    const key = `${x},${g},${z}`; if (seen.has(key) || !stands(v, x, g, z)) return;
    seen.add(key); queue.push([x, g, z]);
  };
  for (let i = 0; i < queue.length; i++) { const [x, y, z] = queue[i] as [number, number, number]; push(x + 1, y, z); push(x - 1, y, z); push(x, y, z + 1); push(x, y, z - 1); }
  return seen;
}
const levels = (seen: Set<string>): Set<number> => new Set([...seen].map((k) => Number(k.split(',')[1])));

const ENTERABLE = listBuildings();
describe.each(ENTERABLE)('%s', (id) => {
  const { bp, v } = make(id, { seed: 3 }), rooms = interiorRooms(id, { seed: 3 }), door = bp.anchors!.find((a) => a.name === 'door')!;
  it('has an open front door at least 1.1 x 2.1 m clear', () => {
    expect(door).toBeDefined(); expect(door.facing).toBe(0);
    const [x, y, z] = door.position;
    for (let dx = -5; dx < 6; dx++) for (let dy = 0; dy < 21; dy++) for (let dz = 0; dz < 8; dz++) expect(v.has(x + dx, y + dy, z - dz), `${dx},${dy},${-dz}`).toBe(false);
  });
  it('lets a person walk from outside to every floor and room', () => {
    const [x, y, z] = door.position, seen = walk(v, [x, y, z]), ys = levels(seen), cells = [...seen].map((k) => k.split(',').map(Number));
    expect(rooms.length).toBeGreaterThan(0);
    for (const r of rooms) {
      const ry = Math.round(r.y * 10); expect([...ys], `${r.name} height`).toContain(ry);
      const swap = r.rotation % 180 !== 0, w = (swap ? r.depth : r.width) * 5, d = (swap ? r.width : r.depth) * 5;
      const inside = cells.filter(([a, b, c]) => b === ry && Math.abs(a! - r.x * 10) < w && Math.abs(c! - r.z * 10) < d);
      expect(inside.length, r.name).toBeGreaterThan(w * d * 0.8);
    }
  }, 60_000);
  it('keeps rooms inside the shell, empty and without overlaps', () => {
    const f = footprintOf(id, { seed: 3 })!;
    rooms.forEach((r, i) => {
      const swap = r.rotation % 180 !== 0, w = swap ? r.depth : r.width, d = swap ? r.width : r.depth;
      expect(Math.abs(r.x) + w / 2).toBeLessThan(f.width / 2); expect(Math.abs(r.z) + d / 2).toBeLessThan(f.depth / 2);
      expect(Math.min(r.width, r.depth)).toBeGreaterThan(1.7);
      expect(Math.abs(r.doorX)).toBeLessThan(r.width / 2);
      for (const b of r.blocked) { expect(Math.abs(b.x) + b.width / 2).toBeLessThanOrEqual(r.width / 2 + 0.02); expect(Math.abs(b.z) + b.depth / 2).toBeLessThanOrEqual(r.depth / 2 + 0.02); }
      for (const o of rooms.slice(i + 1)) if (o.y === r.y) {
        const os = o.rotation % 180 !== 0, ow = os ? o.depth : o.width, od = os ? o.width : o.depth;
        expect(Math.abs(o.x - r.x) >= (w + ow) / 2 - 0.01 || Math.abs(o.z - r.z) >= (d + od) / 2 - 0.01, `${r.name} / ${o.name}`).toBe(true);
      }
      // sample at 1 m above the floor, outside the blocked areas
      let hit = 0, total = 0;
      for (let a = -r.width / 2 + 0.25; a < r.width / 2; a += 0.5) for (let c = -r.depth / 2 + 0.25; c < r.depth / 2; c += 0.5) {
        if (r.blocked.some((b) => Math.abs(a - b.x) < b.width / 2 + 0.1 && Math.abs(c - b.z) < b.depth / 2 + 0.1)) continue;
        const [x, z] = rotate2(a, c, r.rotation); total++; if (v.has(Math.floor((r.x + x) * 10), Math.round(r.y * 10) + 10, Math.floor((r.z + z) * 10))) hit++;
      }
      expect(hit / Math.max(1, total), `${r.name} solid cells`).toBeLessThan(id === 'barn' || id === 'windmill' ? 0.05 : 0.02);
    });
  });
});

describe('house', () => {
  it.each([[5, 5, 2], [5, 5, 4], [14, 12, 4], [9, 5, 3], [6, 12, 2], [12, 9, 1]])('%s x %s m with %s floors is walkable', (width, depth, floors) => {
    for (const style of ['timber', 'adobe']) {
      const params = { width, depth, floors, style, seed: 5 }, { bp, v } = make('house', params), ys = levels(walk(v, bp.anchors!.find((a) => a.name === 'door')!.position));
      for (let i = 0; i < floors; i++) expect(ys.has(2 + i * 28), `${style} floor ${i + 1}`).toBe(true);
    }
  }, 60_000);
  it('changes shape with the seed, not only colours', () => {
    const shapes = new Set([1, 2, 3, 4, 5, 6].map((seed) => make('house', { seed }).v.cells.size));
    expect(shapes.size).toBeGreaterThan(4);
  });
  it('closed door is solid', () => {
    const { bp, v } = make('house', { door: 'closed' }), [x, , z] = bp.anchors!.find((a) => a.name === 'door')!.position;
    expect([0, 1, 2, 3, 4, 5, 6, 7].some((d) => v.has(x, 10, z - d))).toBe(true);
  });
});
it('townhouses fit side by side: nothing crosses the side planes', () => {
  for (const params of [{ seed: 1 }, { seed: 2, preset: 'brick' }, { seed: 3, preset: 'shop' }, { seed: 4, style: 'nordic' }, { seed: 5, style: 'log', width: 5 }] as Params[]) {
    const { min, max } = make('townhouse', params).v.bounds(), w = footprintOf('townhouse', params)!.width;
    expect(-min[0]! / 10).toBeLessThanOrEqual(w / 2 + 0.001); expect(max[0]! / 10).toBeLessThanOrEqual(w / 2 + 0.001);
  }
});
it('the kit builds a new building in a few lines', () => {
  const k = new buildingKit.BuildingKit({ name: 'Test', rng: new Rng(1), style: buildingKit.makeStyle('stone', new Rng(1)) }), m = k.mass({ width: 70, depth: 60, floors: 2 });
  buildingKit.foundation(k, m); buildingKit.walls(k, m); buildingKit.layoutRooms(k, m, { types: [['living-room'], ['bedroom']] }); buildingKit.roof(k, m); buildingKit.dress(k, m); buildingKit.windowsAround(k, m);
  const bp = k.finish(); expect(bp.parts.map((p) => p.name)).toContain('roof'); expect(k.rooms.length).toBe(2); expect(compileBlueprint(bp).cells.size).toBeGreaterThan(20_000);
});
it('the plan depends on the seed, not on the random generator of the caller, so rooms match the shell', () => {
  for (const id of ENTERABLE) {
    const def = getGenerator(id) as ModelDefinition, { values, seed } = resolveGeneratorParams(def, { seed: 2 }), build = (n: number): string => JSON.stringify(def.build(values, { seed, rng: new Rng(n) }));
    expect(build(1), id).toBe(build(99));
  }
});
