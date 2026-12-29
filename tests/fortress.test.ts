import { describe, expect, it } from 'vitest';
import { applyTransform, combineTransform, compileBlueprint, footprintOf, getGenerator, IDENTITY, resolveGeneratorParams, Rng, type JsonValue, type SceneNode, type Transform } from '../src/index.js';
import { composeNode } from '../src/scene/index.js';
import { fortress, FORTRESS_STYLES, outpost, townWall, townWallGates, townWallInner } from '../src/fortress/index.js';
import { insideOutline, offsetOutline, slotsOverlap, type Slot } from '../src/fortress/layout/geometry.js';
import { LAYOUTS } from '../src/fortress/layout/shapes.js';

type Params = Record<string, JsonValue>;
const voxelsOf = (asset: string, params: Params) => {
  const def = getGenerator(asset);
  if (def.kind !== 'model') throw new Error(asset);
  const r = resolveGeneratorParams(def, params), bp = def.build(r.values, { seed: r.seed, rng: new Rng(r.seed) });
  // only the shape matters here: plain colours and no paint are much faster
  for (const part of bp.parts) part.ops = part.ops.filter((o) => o.mode !== 'paint').map((o) => (o.tex ? { ...o, tex: '#888888' } : o));
  return { v: compileBlueprint(bp, { seed: r.seed }), size: bp.voxelSize };
};
interface Placed { node: SceneNode; t: Transform }
/** Leaves of a composition with their transforms (groups opened). */
function pieces(asset: string, params: Params): Placed[] {
  const out: Placed[] = [];
  const walk = (nodes: SceneNode[], t: Transform): void => { for (const n of nodes) { const c = combineTransform(t, { position: n.position, rotation: n.rotation ?? 0, scale: 1 }); if (n.children) walk(n.children, c); else out.push({ node: n, t: c }); } };
  walk(composeNode({ id: 'x', asset, params, position: [0, 0, 0] }, IDENTITY, null).nodes, IDENTITY);
  return out;
}
const slices = new Map<string, [number, number][]>();
const WALLS = new Set(['wall-segment', 'wall-tower', 'gatehouse', 'palisade', 'palisade-post', 'palisade-gate']);
/** Marks the blocked cells of a horizontal slice and floods the ground from outside. Returns true when the centre is reached. */
function leaks(placed: Placed[], y: number, half: number): boolean {
  const cell = 0.2, n = Math.ceil((half * 2) / cell), grid = new Uint8Array(n * n);
  const at = (v: number): number => Math.floor((v + half) / cell);
  for (const { node, t } of placed) {
    if (!WALLS.has(node.asset!)) continue;
    const key = JSON.stringify([node.asset, node.params, y]);
    let points = slices.get(key);
    if (!points) {
      const { v, size } = voxelsOf(node.asset!, node.params ?? {}), { min, max } = v.bounds(), row = Math.floor(y / size);
      points = [];
      for (let x = min[0]!; x <= max[0]!; x++) for (let z = min[2]!; z <= max[2]!; z++) if (v.has(x, row, z)) for (const fx of [0.25, 0.75]) for (const fz of [0.25, 0.75]) points.push([(x + fx) * size, (z + fz) * size]);
      slices.set(key, points);
    }
    for (const [x, z] of points) { const p = applyTransform(t, [x, 0, z]), i = at(p[0]), j = at(p[2]); if (i >= 0 && j >= 0 && i < n && j < n) grid[j * n + i] = 1; }
  }
  const goal = at(0) * n + at(0), stack = [0]; grid[0] = 1;
  while (stack.length) {
    const c = stack.pop()!, x = c % n;
    if (c === goal) return true;
    for (const [d, ok] of [[1, x < n - 1], [-1, x > 0], [n, true], [-n, true]] as const) { const q = c + d; if (ok && q >= 0 && q < n * n && !grid[q]) { grid[q] = 1; stack.push(q); } }
  }
  return false;
}
const halfOf = (asset: string, params: Params): number => { const f = footprintOf(asset, params)!; return Math.max(f.width, f.depth) / 2 + 2; };

describe('closed perimeter', () => {
  // slices at y = 2 m cross a horizontal bar of the portcullis; gates shut: nobody gets in; gates open: the same flood reaches the courtyard
  it.each(LAYOUTS)('fortress layout %s', (layout) => {
    for (const level of [1, 3]) {
      const params: Params = { layout, level, courtyard: 'empty', width: 86, depth: 74, seed: 4 }, half = halfOf('fortress', params);
      expect(leaks(pieces('fortress', { ...params, open: false }), 2, half), `level ${level} closed`).toBe(false);
      if (layout !== 'concentric') expect(leaks(pieces('fortress', params), 2, half), `level ${level} open`).toBe(true);
    }
  }, 60_000);
  it('odd sizes, styles and tower counts', () => {
    let i = 0;
    for (const style of FORTRESS_STYLES) {
      const params: Params = { style, layout: i % 2 ? 'irregular' : 'rectangular', level: 2 + (i % 3), courtyard: 'empty', open: false, width: 58.3 + i * 5.7, depth: 71.9 - i * 2.3, towers: i * 2, seed: ++i };
      expect(leaks(pieces('fortress', params), 2, halfOf('fortress', params)), JSON.stringify(params)).toBe(false);
    }
  }, 60_000);
  it('town walls without gates', () => {
    for (const shape of ['rect', 'rounded', 'polygon']) for (const style of ['castle', 'desert', 'palisade']) {
      const params: Params = { shape, style, gates: 0, width: 77.7, depth: 63.1, towers: 13 };
      expect(leaks(pieces('town-wall', params), 1.5, halfOf('town-wall', params)), JSON.stringify(params)).toBe(false);
    }
    expect(leaks(pieces('outpost', { garrison: false, towers: 0 }), 1.5, 18)).toBe(true);
  }, 60_000);
});

describe('gates', () => {
  it.each([...FORTRESS_STYLES])('%s gatehouse leaves 3 x 4 m free', (style) => {
    for (const height of [5.2, 6.4, 9]) {
      const { v } = voxelsOf('gatehouse', { style, height }), { min, max } = v.bounds();
      for (let z = min[2]!; z <= max[2]!; z++) for (let x = -7; x < 8; x++) for (let y = 0; y < 20; y++) if (v.has(x, y, z)) throw new Error(`${style} ${height}: blocked at ${x},${y},${z}`);
    }
  });
  it('lowered portcullis blocks, palisade gate is passable', () => {
    const { v } = voxelsOf('gatehouse', { portcullis: 'lowered' });
    expect([-4, -2, 1, 4].some((x) => v.has(x, 3, 5))).toBe(true);
    const wood = voxelsOf('palisade-gate', {}).v, { min, max } = wood.bounds();
    for (let z = min[2]!; z <= max[2]!; z++) for (let x = -15; x < 15; x++) for (let y = 0; y < 40; y++) expect(wood.has(x, y, z)).toBe(false);
  });
  it('walkways line up: a person walks from wall to gatehouse and tower', () => {
    const H = 30, gate = voxelsOf('gatehouse', { height: 6 }).v, wall = voxelsOf('wall-segment', { height: 6 }).v, tower = voxelsOf('wall-tower', { walkway: 6 }).v;
    expect(wall.has(0, H - 1, 0)).toBe(true); expect(wall.has(0, H, 0)).toBe(false);
    for (let y = H + 1; y < H + 9; y++) { for (let x = 26; x < 33; x++) expect(gate.has(x, y, 0), `gate ${x},${y}`).toBe(false); for (let x = 8; x < 16; x++) expect(tower.has(x, y, 0), `tower ${x},${y}`).toBe(false); }
    expect(tower.has(5, H, 0)).toBe(true); expect(gate.has(20, H, 0)).toBe(true);
  });
});

describe('courtyard', () => {
  const presets = Object.keys(fortress.presets!);
  it.each([...presets.map((p) => ['fortress', p] as const), ...Object.keys(outpost.presets!).map((p) => ['outpost', p] as const)])('%s %s has no overlaps and a free road', (asset, preset) => {
    for (const seed of [1, 5]) {
      const all = pieces(asset, { preset, seed }).filter((p) => !p.node.tags?.includes('interior'));
      const solid = all.filter((p) => !['ballista', 'drawbridge'].includes(p.node.asset!) || p.node.id.startsWith('ballista'));
      const slot = (p: Placed): Slot => { const f = footprintOf(p.node.asset!, p.node.params)!; return { x: p.t.position[0], z: p.t.position[2], width: f.width - 0.3, depth: f.depth - 0.3, rotation: p.t.rotation }; };
      const inside = solid.filter((p) => !WALLS.has(p.node.asset!) && p.node.asset !== 'wall-stairs'), slots = inside.map(slot);
      for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) expect(slotsOverlap(slots[i]!, slots[j]!), `${inside[i]!.node.id} x ${inside[j]!.node.id}`).toBe(false);
      const gates = all.filter((p) => /gate/.test(p.node.asset!)), main = inside.find((p) => p.node.tags?.includes('main'));
      expect(gates.length).toBeGreaterThan(0);
      if (!main) continue;
      const a = Math.max(...gates.map((g) => g.t.position[2])), b = main.t.position[2] + footprintOf(main.node.asset!, main.node.params)!.depth / 2, road: Slot = { x: 0, z: (a + b) / 2, width: 3, depth: a - b - 0.2, rotation: 0 };
      inside.forEach((p, i) => expect(slotsOverlap(road, slots[i]!), `road x ${p.node.id}`).toBe(false));
      expect(main.t.rotation).toBe(0);
    }
  }, 30_000);
  it('shares geometry between walls', () => {
    const walls = pieces('fortress', { layout: 'round', width: 90, depth: 90 }).filter((p) => p.node.asset === 'wall-segment');
    expect(new Set(walls.map((w) => w.node.params!.length)).size).toBeLessThanOrEqual(4);
  });
});

describe('town wall helpers', () => {
  it('gates match the composed gatehouses and the inner area is free', () => {
    for (const shape of ['rect', 'rounded', 'polygon']) {
      const params: Params = { width: 100, depth: 80, shape, gates: ['west', 'front', 'back'] }, gates = townWallGates(params), all = pieces('town-wall', params), inner = townWallInner(params);
      const real = all.filter((p) => p.node.asset === 'gatehouse');
      expect(gates.length).toBe(3); expect(real.length).toBe(3);
      gates.forEach((g, i) => { expect(real[i]!.t.position[0]).toBeCloseTo(g.x, 1); expect(real[i]!.t.position[2]).toBeCloseTo(g.z, 1); expect(real[i]!.t.rotation).toBeCloseTo(g.rotation, 3); });
      expect(gates.map((g) => Math.round(g.rotation))).toEqual([0, 180, 270]);
      for (const p of all) { const [x, , z] = p.t.position; if (shape === 'rect') expect(Math.abs(x) >= inner.width / 2 + 2 || Math.abs(z) >= inner.depth / 2 + 2, p.node.id).toBe(true); expect(insideOutline(inner.polygon, x, z), p.node.id).toBe(false); }
    }
    expect(townWallGates({}).map((g) => g.rotation)).toEqual([0, 180]);
    expect(townWall.kind).toBe('composer');
  });
  it('offsets an outline by an exact distance', () => {
    expect(offsetOutline([[-5, 5], [5, 5], [5, -5], [-5, -5]], 2)).toEqual([[-7, 7], [7, 7], [7, -7], [-7, -7]]);
  });
});
