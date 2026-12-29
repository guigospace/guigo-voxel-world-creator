import { describe, expect, it } from 'vitest';
import { compileBlueprint, footprintOf, getGenerator, resolveGeneratorParams, Rng, type JsonValue, type SceneNode } from '../src/index.js';
import * as interiors from '../src/interiors/index.js';
import { composeNode } from '../src/scene/resolve.js';

const { ROOM_TYPES } = interiors;
const models = Object.values(interiors).flatMap((g) => (typeof g === 'object' && 'kind' in g && g.kind === 'model' ? [g] : []));
interface B { id: string; asset: string; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }

const furnish = (params: Record<string, JsonValue>): SceneNode[] => composeNode({ id: 'r', asset: 'room', params, position: [0, 0, 0] }, { position: [0, 0, 0], rotation: 0, scale: 1 }, null).nodes;
const boxOf = (n: SceneNode): B => {
  const f = footprintOf(n.asset!, n.params)!, turned = (n.rotation ?? 0) % 180 !== 0, w = (turned ? f.depth : f.width) / 2, d = (turned ? f.width : f.depth) / 2, [x, y, z] = n.position;
  return { id: n.id, asset: n.asset!, x0: x - w, x1: x + w, y0: y, y1: y + (f.height ?? 1), z0: z - d, z1: z + d };
};
const hit = (a: Omit<B, 'id' | 'asset'>, b: Omit<B, 'id' | 'asset'>, e = 0.012): boolean => a.x0 < b.x1 - e && b.x0 < a.x1 - e && a.y0 < b.y1 - e && b.y0 < a.y1 - e && a.z0 < b.z1 - e && b.z0 < a.z1 - e;

/** Independent walk test on a fine grid: which pieces can a 0.5 m wide person not get close to? */
function unreachable(boxes: B[], width: number, depth: number): string[] {
  const step = 0.05, r = 0.24, nx = Math.round(width / step), nz = Math.round(depth / step), blocked = new Uint8Array(nx * nz), seen = new Uint8Array(nx * nz);
  const visit = (b: { x0: number; x1: number; z0: number; z1: number }, m: number, f: (k: number) => void): void => {
    for (let i = Math.max(0, Math.ceil((b.x0 - m + width / 2) / step - 0.5)); i < nx && (i + 0.5) * step - width / 2 <= b.x1 + m; i++)
      for (let j = Math.max(0, Math.ceil((b.z0 - m + depth / 2) / step - 0.5)); j < nz && (j + 0.5) * step - depth / 2 <= b.z1 + m; j++) f(j * nx + i);
  };
  const floor = boxes.filter((b) => b.y0 < 0.1 && b.asset !== 'rug');
  for (const b of floor) {
    const door = b.asset === 'cell-bars' && !b.id.startsWith('cell-divider'), c = (b.x0 + b.x1) / 2; // cells are entered through their barred door
    for (const s of door ? [{ ...b, x1: c - 0.45 }, { ...b, x0: c + 0.45 }] : [b]) visit(s, r, (k) => { blocked[k] = 1; });
  }
  const queue = [Math.floor(nz - (0.4 / step)) * nx + Math.floor(nx / 2)];
  if (blocked[queue[0]!]) return ['door'];
  seen[queue[0]!] = 1;
  for (let q = 0; q < queue.length; q++) { const k = queue[q]!, i = k % nx; for (const m of [i ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (m >= 0 && m < nx * nz && !seen[m] && !blocked[m]) { seen[m] = 1; queue.push(m); } }
  return floor.filter((b) => { let ok = false; visit(b, 0.5, (k) => { ok ||= seen[k] === 1; }); return !ok; }).map((b) => b.id);
}
function check(params: Record<string, JsonValue> & { width: number; depth: number }, height = 2.8): B[] {
  const boxes = furnish({ height, ...params }).map(boxOf), label = JSON.stringify(params), { width: w, depth: d } = params;
  const lane = { x0: -0.5, x1: 0.5, y0: 0.06, y1: 1, z0: d / 2 - 1, z1: d / 2 };
  for (const [i, a] of boxes.entries()) {
    expect(Math.max(-a.x0, a.x1) <= w / 2 + 0.01 && Math.max(-a.z0, a.z1) <= d / 2 + 0.01 && a.y1 <= height + 0.01, `${label} ${a.id} is inside`).toBe(true);
    if (a.asset === 'rug') continue;
    expect(hit(a, lane), `${label} ${a.id} blocks the door`).toBe(false);
    for (const b of boxes.slice(i + 1)) if (b.asset !== 'rug' && hit(a, b)) expect.fail(`${label}: ${a.id} overlaps ${b.id}`);
  }
  expect(unreachable(boxes, w, d), `${label} unreachable`).toEqual([]);
  return boxes;
}

describe('furniture', () => {
  it.each(models.map((m) => [m.id, m] as const))('%s fits its footprint and height', (id, def) => {
    for (const params of [{} as Record<string, JsonValue>, { seed: 5 }, ...Object.keys(def.presets ?? {}).map((preset) => ({ preset }))]) {
      const r = resolveGeneratorParams(def, params), bp = (def.build as (p: unknown, c: unknown) => ReturnType<typeof def.build>)(r.values, { seed: r.seed, rng: new Rng(r.seed) });
      const { min, max } = compileBlueprint(bp, { seed: r.seed }).bounds(), s = bp.voxelSize, f = footprintOf(id, params)!;
      expect(min[1]! * s, `${id} base`).toBeGreaterThanOrEqual(0);
      expect(min[1]! * s, `${id} base`).toBeLessThan(def.description.includes('Mount') || id === 'chandelier' ? 0.2 : 0.01);
      for (const [v, limit] of [[-min[0]!, f.width / 2], [max[0]!, f.width / 2], [-min[2]!, f.depth / 2], [max[2]!, f.depth / 2], [max[1]!, f.height!]] as const) expect(v * s, `${id} ${JSON.stringify(params)}`).toBeLessThanOrEqual(limit + 0.055);
    }
  });
});

describe('room', () => {
  const sizes = [[2, 2, 2.4], [2.5, 3.5, 2.4], [4, 3, 2.6], [5, 5, 2.8], [4, 9, 3], [8, 6, 3.2], [14, 9, 4], [20, 12, 5]] as const;
  it.each(ROOM_TYPES)('%s: no overlaps, clear door, everything reachable', (type) => {
    let previous = 0;
    for (const [width, depth, height] of sizes) for (const seed of [1, 2, 3]) for (const wealth of ['poor', 'common', 'rich']) {
      const floor = check({ type, width, depth, seed, wealth }, height).filter((b) => b.y0 === 0 && b.asset !== 'rug');
      expect(floor.length, `${type} ${width}x${depth} seed ${seed} ${wealth}`).toBeGreaterThanOrEqual(width * depth < 6 ? 2 : 3);
      if (width === 20) previous = Math.max(previous, floor.length);
    }
    expect(previous, 'large halls repeat groups').toBeGreaterThan(14);
  }, 120_000);
  it('keeps blocked rectangles free and low furniture under windows', () => {
    const stairs = { x: -1.5, z: -1.5, width: 1, depth: 2 }, windows: JsonValue = [{ side: 'back', at: 1, width: 1.2, sill: 0.9, top: 2 }, { side: 'left', at: 0.5, width: 1 }];
    for (const type of ROOM_TYPES) for (const seed of [1, 2]) {
      const boxes = check({ type, width: 6, depth: 5, seed, blocked: [stairs], windows });
      for (const b of boxes) {
        expect(hit(b, { x0: -2, x1: -1, y0: 0, y1: 3, z0: -2.5, z1: -0.5 }), `${type} ${b.id} on the stairs`).toBe(false);
        expect(hit(b, { x0: 0.4, x1: 1.6, y0: 0.9, y1: 2, z0: -2.5, z1: -2.4 }), `${type} ${b.id} covers the window`).toBe(false);
      }
    }
  });
  it('has the piece that defines each room', () => {
    const key: Partial<Record<(typeof ROOM_TYPES)[number], string>> = { 'bedroom': 'bed', 'kitchen': 'stove|fireplace', 'living-room': 'fireplace', 'dining-room': 'table', 'study': 'desk', 'library': 'bookshelf', 'bathroom': 'bathtub', 'tavern-hall': 'counter', 'shop': 'counter', 'smithy': 'forge', 'workshop': 'workbench', 'storage': 'shelf', 'alchemy-lab': 'alchemy-table', 'stable-stalls': 'feed-trough', 'barracks': 'bunk-bed|bed', 'armory': 'weapon-rack', 'throne-room': 'throne', 'great-hall': 'table', 'chapel': 'altar', 'dungeon-cell': 'bed', 'crypt': 'coffin', 'treasury': 'chest' };
    for (const [type, assets] of Object.entries(key)) for (const [width, depth] of [[4, 4], [7, 6], [12, 10]]) for (const seed of [1, 5]) {
      const found = furnish({ type, width: width!, depth: depth!, seed }).map((n) => n.asset!);
      expect(assets!.split('|').some((a) => found.includes(a)), `${type} ${width}x${depth}: ${found.join()}`).toBe(true);
    }
  });
  it('is quick, deterministic, shares geometry and has unique ids', () => {
    const p = { type: 'great-hall', width: 20, depth: 12, height: 5, seed: 4 }, start = performance.now(), nodes = furnish(p);
    expect(performance.now() - start).toBeLessThan(1000);
    expect(furnish(p)).toEqual(nodes);
    expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length);
    for (const n of nodes) { expect(typeof n.params?.seed).toBe('number'); expect(getGenerator(n.asset!).kind).toBe('model'); }
  });
});
