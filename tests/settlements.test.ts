import { describe, expect, it } from 'vitest';
import {
  createWorld, distanceToSegment, footprintOf, hasGenerator, layoutSettlement, LAYOUT_KINDS, obbCorners, obbOverlap, resolveScene, type JsonValue, type Obb, type ResolvedModel, type SettlementLayout, type TerrainSpec, type Vec2,
} from '../src/index.js';

const lineDistance = (points: readonly Vec2[], p: Vec2): number => Math.min(...points.slice(1).map((b, i) => distanceToSegment(p[0], p[1], points[i]!, b).distance));
const overlaps = (list: Obb[], gap: number): string[] => list.flatMap((a, i) => list.slice(i + 1).filter((b) => obbOverlap(a, b, gap)).map((b) => JSON.stringify([a, b])));

describe('layout engine', () => {
  const sizes: [number, number][] = [[60, 60], [110, 90], [180, 200]];
  it.each(LAYOUT_KINDS)('%s: lots do not overlap, stay inside and open to a street', (layout) => {
    for (const [width, depth] of sizes) for (const seed of [1, 2, 3]) {
      const plan = layoutSettlement({ seed, layout, width, depth }), label = `${layout} ${width}x${depth} #${seed}`;
      expect(plan.streets.some((s) => s.kind === 'main'), label).toBe(true);
      expect(plan.squares.length, label).toBe(1);
      expect(plan.lots.length, label).toBeGreaterThan((width * depth) / 1100);
      expect(overlaps(plan.lots, -0.02), label).toEqual([]);
      for (const l of plan.lots) {
        for (const [x, z] of obbCorners(l)) { expect(Math.abs(x), label).toBeLessThanOrEqual(width / 2 + 0.1); expect(Math.abs(z), label).toBeLessThanOrEqual(depth / 2 + 0.1); }
        expect(reachesStreet(plan, l.access), `${label} ${l.id}`).toBe(true);
        expect(Math.hypot(l.door[0] - l.access[0], l.door[1] - l.access[1]), label).toBeLessThan(5);
      }
      expect(plan).toEqual(layoutSettlement({ seed, layout, width, depth }));
    }
  });
  it('grows with the size', () => {
    for (const layout of LAYOUT_KINDS) {
      const n = sizes.map(([width, depth]) => layoutSettlement({ seed: 5, layout, width, depth }).lots.length);
      expect(n[0]!, layout).toBeLessThan(n[1]!); expect(n[1]!, layout).toBeLessThan(n[2]!);
    }
  });
  it('avoids blocked land', () => {
    for (const layout of LAYOUT_KINDS) {
      const blocked = (x: number, z: number): boolean => Math.abs(x - 25 - z * 0.1) < 7, plan = layoutSettlement({ seed: 2, layout, width: 130, depth: 120, blocked });
      for (const l of plan.lots) for (const [x, z] of [[l.x, l.z] as Vec2, ...obbCorners(l)]) expect(blocked(x, z), layout).toBe(false);
      expect(plan.lots.length, layout).toBeGreaterThan(6);
    }
  });
});
function reachesStreet(plan: Pick<SettlementLayout, 'streets' | 'squares'>, p: Vec2): boolean {
  return plan.streets.some((s) => lineDistance(s.points, p) <= s.width / 2 + 0.3) || plan.squares.some((q) => lineDistance([...q.polygon, q.polygon[0]!], p) < 0.6);
}

const BUILDINGS = new Set(['house', 'townhouse', 'cottage', 'manor', 'tavern', 'shop', 'blacksmith', 'bakery', 'warehouse', 'barn', 'stable', 'church', 'town-hall', 'guild-hall', 'windmill']);
interface Built extends Obb { path: string; tags: string[]; asset: string; key: string; door: number }
const doors = new Map<string, number>();
/** Sideways position of the front door, from the anchors of the model. */
function doorOf(m: ResolvedModel): number {
  if (!BUILDINGS.has(m.asset!)) return 0;
  if (!doors.has(m.key)) { const bp = m.blueprint(), a = (bp.anchors ?? []).filter((q) => q.kind === 'door').sort((p, q) => q.position[2] - p.position[2])[0]; doors.set(m.key, a ? a.position[0] * bp.voxelSize : 0); }
  return doors.get(m.key)!;
}
function build(asset: string, params: Record<string, JsonValue>, terrain?: TerrainSpec) {
  const doc = createWorld(); if (terrain) doc.terrain = terrain;
  doc.nodes.push({ id: 'x', asset, params, position: [0, 0, 0] });
  const scene = resolveScene(doc, { stage: true });
  const all: Built[] = scene.models.map((m) => {
    const p = JSON.parse(m.key.slice(m.key.indexOf('{'), m.key.lastIndexOf('}') + 1)) as Record<string, JsonValue>, f = footprintOf(m.asset!, p)!;
    return { path: m.path, tags: m.tags, asset: m.asset!, key: m.key, door: doorOf(m), x: m.transform.position[0], z: m.transform.position[2], width: f.width, depth: f.depth, rotation: m.transform.rotation };
  });
  return { scene, all, buildings: all.filter((m) => BUILDINGS.has(m.asset)) };
}

describe('settlements', () => {
  const cases: [string, Record<string, JsonValue>][] = [
    ...LAYOUT_KINDS.flatMap((layout): [string, Record<string, JsonValue>][] => [['village', { layout, seed: 3 }], ['town', { layout, seed: 4 }], ['town', { layout, seed: 5, walls: true, width: 150, waterside: 'back' }]]),
    ['village', { width: 60, depth: 60, seed: 1 }], ['village', { seed: 9, waterside: 'left' }], ['town', { seed: 2, width: 80, depth: 80 }], ['city', { seed: 1 }], ['city', { seed: 2, layout: 'grid', density: 1 }], ['city-block', { seed: 3 }], ['harbor', { seed: 2 }],
  ];
  it.each(cases)('%s %j: buildings do not overlap and stay inside', (asset, params) => {
    const { scene, buildings } = build(asset, params), f = footprintOf(asset, params)!;
    expect(scene.warnings).toEqual([]);
    expect(buildings.length).toBeGreaterThan(3);
    expect(overlaps(buildings, -0.05)).toEqual([]);
    for (const b of buildings) for (const [x, z] of obbCorners(b)) { expect(Math.abs(x), b.path).toBeLessThanOrEqual(f.width / 2 + 0.3); expect(Math.abs(z), b.path).toBeLessThanOrEqual(f.depth / 2 + 0.3); }
  }, 60_000);

  it.each(cases)('%s %j: every door reaches a street with nothing in the way', (asset, params) => {
    const { scene, all, buildings } = build(asset, params), roads = scene.terrain!.spec.edits!.flatMap((e) => (e.type === 'path' && e.width >= 2.5 ? [e] : [])), squares = all.filter((m) => m.path.split('/')[1] === 'plaza');
    const solid = all.filter((m) => !/flowers|tree|grass/.test(m.asset));
    for (const b of buildings) {
      const a = (b.rotation * Math.PI) / 180, at = (d: number): Vec2 => [b.x + Math.cos(a) * b.door + Math.sin(a) * (b.depth / 2 + d), b.z - Math.sin(a) * b.door + Math.cos(a) * (b.depth / 2 + d)];
      const steps = Array.from({ length: 25 }, (_, i) => at(0.2 + i * 0.25)), hit = steps.findIndex((p) => roads.some((r) => lineDistance(r.points, p) <= r.width / 2) || squares.some((s) => Math.hypot(s.x - p[0], s.z - p[1]) < 7));
      expect(hit, `${b.path} is far from any street`).toBeGreaterThanOrEqual(0);
      for (const p of steps.slice(0, hit + 1)) expect(solid.filter((s) => s.path !== b.path && obbOverlap(s, { x: p[0], z: p[1], width: 0.7, depth: 0.1, rotation: b.rotation })).map((s) => s.path), b.path).toEqual([]);
    }
  }, 60_000);

  it('always has its public buildings', () => {
    const must: Record<string, string[]> = { village: ['tavern', 'blacksmith'], town: ['town-hall', 'church', 'tavern', 'blacksmith', 'bakery'], city: ['town-hall', 'church', 'tavern', 'guild-hall', 'manor', 'warehouse', 'stable'] };
    for (const [asset, ids] of Object.entries(must)) for (const layout of LAYOUT_KINDS) for (const extra of <Record<string, JsonValue>[]>[{ seed: 1 }, { seed: 2, walls: true }, { seed: 3, waterside: 'back' }]) {
      const small = asset === 'village' ? { width: 60, depth: 60 } : asset === 'town' ? { width: 80, depth: 80 } : { width: 140, depth: 140 }, found = build(asset, { layout, ...extra, ...small }).buildings.map((b) => b.asset);
      for (const id of ids) if (hasGenerator(id)) expect(found, `${asset} ${layout} ${JSON.stringify(extra)}`).toContain(id);
    }
  }, 120_000);

  it('more land means more buildings, with shared geometry', () => {
    const n = [[90, 80], [130, 120], [200, 190]].map(([width, depth]) => build('town', { width: width!, depth: depth!, seed: 6 }).buildings);
    expect(n[0]!.length).toBeLessThan(n[1]!.length); expect(n[1]!.length).toBeLessThan(n[2]!.length);
    expect(new Set(n[2]!.map((b) => b.key)).size).toBeLessThanOrEqual(45);
  }, 60_000);

  it('keeps buildings dry on a map with water and hills', () => {
    const terrain: TerrainSpec = { preset: 'flat', seed: 3, size: [160, 160], edits: [{ type: 'raise', area: { shape: 'circle', x: -45, z: -40, radius: 10 }, amount: 7, falloff: 40 }, { type: 'river', points: [[30, -80], [22, 0], [34, 80]], width: 12, depth: 3 }] };
    for (const layout of LAYOUT_KINDS) {
      const { scene, buildings } = build('town', { layout, seed: 4 }, terrain);
      expect(buildings.length, layout).toBeGreaterThan(12);
      for (const b of buildings) expect(scene.terrain!.isWater(b.x, b.z), `${layout} ${b.path}`).toBe(false);
    }
  }, 60_000);

  it('groups pieces so a whole block can be moved', () => {
    const doc = createWorld(); doc.nodes.push({ id: 'x', asset: 'town', params: { seed: 2 }, position: [0, 0, 0] });
    const paths = resolveScene(doc, { stage: true }).models.map((m) => m.path);
    expect(paths.some((p) => /^x\/block-\d+\//.test(p))).toBe(true);
    expect(paths.some((p) => p.startsWith('x/plaza/'))).toBe(true);
  });
});
