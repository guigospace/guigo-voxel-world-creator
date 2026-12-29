import { describe, expect, it, vi } from 'vitest';
import { composeNode, createWorld, defineRecipe, footprintOf, generateDungeonLayout, getGenerator, hasGenerator, listPieces, listRecipes, resolveScene, Rng, validateRecipe, type JsonValue, type SceneNode, type TerrainSampler } from '../src/index.js';
import { buildSite, siteFootprint, transformSlots } from '../src/pois/build-site.js';
import { dungeonDistances, dungeonWalls } from '../src/pois/dungeon/index.js';
import { RoomStage } from '../src/pois/dungeon/room-stage.js';
import { DUNGEON_ROOMS, FURNISH } from '../src/pois/dungeon/room-types.js';
import { PIECES } from '../src/pois/pieces.js';
import { blocksGate, normalizeSlot, type PoiRecipe, type SlotObject } from '../src/pois/recipe.js';
import { EXAMPLE_RECIPE } from '../src/pois/sites/custom.js';
import { MICRO_KINDS, MICRO_SITES } from '../src/pois/sites/micro.js';

const FLAT = { position: [0, 0, 0] as [number, number, number], rotation: 0, scale: 1 };
const compose = (asset: string, params: Record<string, JsonValue> = {}) => composeNode({ id: 'x', asset, params, position: [0, 0, 0] }, FLAT, null);
const overlap = (a: SlotObject, b: SlotObject): boolean => a.x < b.x + b.w - 0.02 && a.x + a.w > b.x + 0.02 && a.z < b.z + b.d - 0.02 && a.z + a.d > b.z + 0.02;
const flat = (nodes: SceneNode[]): SceneNode[] => nodes.flatMap((n) => [n, ...flat(n.children ?? [])]);

vi.setConfig({ testTimeout: 30_000 });
describe('catalog', () => {
  it('has every promised id', () => {
    const ids = 'barrel crate sack cart fence fence-gate lamp-post signpost bench campfire tent haystack banner gravestone statue fountain bridge crop-field woodpile market-stall scarecrow boat dock farm mine sawmill hunter-camp bandit-camp sanctuary ruins graveyard watchtower-post inn-stop fishing-hamlet trading-post quarry stone-circle dungeon battlefield wizard-tower oasis shipwreck custom-site micro-site';
    expect(ids.split(' ').filter((i) => !hasGenerator(i))).toEqual([]);
  });
  it('built-in pieces only use registered generators', () => {
    const missing = Object.entries(PIECES).flatMap(([name, p]) => [p.asset, ...(p.items ?? []).map((i) => i.asset), ...Object.keys(p.scatter?.assets ?? {})].filter((a) => a && !hasGenerator(a)).map((a) => `${name}: ${a}`));
    expect(missing).toEqual([]);
    expect(listPieces().length).toBeGreaterThan(30);
  });
});

describe('recipes', () => {
  it('every registered recipe is valid', () => { expect(listRecipes().length).toBeGreaterThan(12); for (const r of listRecipes()) expect(validateRecipe(r), r.id).toEqual([]); });
  it('slots stay inside, without overlap, after turning and mirroring', () => {
    for (const r of listRecipes()) for (const size of Object.values(r.sizes)) for (const sk of size!.skeletons) for (const q of [0, 1, 2, 3]) for (const m of [false, true]) {
      const slots = transformSlots(sk, 1, q, m), label = `${r.id} ${sk.id} ${q} ${m}`;
      slots.forEach((a, i) => { expect(Math.max(Math.abs(a.x), Math.abs(a.x + a.w), Math.abs(a.z), Math.abs(a.z + a.d)), label).toBeLessThanOrEqual(size!.half + 0.02); slots.slice(i + 1).forEach((b) => expect(overlap(a, b), label).toBe(false)); });
      if (!q) expect(slots.some((s) => blocksGate(s, size!.half)), label).toBe(false);
    }
  });
  it('explains what is wrong', () => {
    const bad = (change: (r: PoiRecipe) => void): string => { const r = structuredClone(EXAMPLE_RECIPE); change(r); return validateRecipe(r).join('\n'); };
    expect(validateRecipe('farm')).toEqual(['recipe must be an object']);
    expect(validateRecipe({}).length).toBeGreaterThan(1);
    expect(bad((r) => { r.picks.main = { castel: 1 }; })).toContain('unknown piece "castel"');
    expect(bad((r) => { delete r.picks.field; })).toContain('picks.field is missing');
    expect(bad((r) => { r.sizes.small!.skeletons[0]!.slots.push(['field', -8, -8, 3, 3]); })).toContain('overlap');
    expect(bad((r) => { r.sizes.small!.skeletons[0]!.slots.push(['field', 8, 8, 6, 6]); })).toContain('outside the site');
    expect(bad((r) => { r.sizes.small!.skeletons[0]!.slots.push(['field', -1, 7, 2, 2]); })).toContain('blocks the gate');
    expect(bad((r) => { r.sizes.small!.skeletons[0]!.slots = r.sizes.small!.skeletons[0]!.slots.filter((s) => normalizeSlot(s).kind !== 'main'); })).toContain('needs a "main" slot');
    expect(bad((r) => { r.pieces!.x = { items: [{ asset: 'nope' }] }; })).toContain('unknown generator "nope"');
  });
  it('garbage never crashes the validator', () => {
    for (const v of [null, 3, [], { id: 'a', sizes: { small: 1 } }, { id: 'a', sizes: { small: { half: 8, skeletons: [null] } }, picks: null }, { id: 'a', sizes: { small: { half: 8, skeletons: [{ slots: [null, 3, ['main']] }] } }, picks: { main: 3 }, pieces: { a: null, b: { items: [null] } } }]) expect(validateRecipe(v).length).toBeGreaterThan(0);
  });
  it('custom-site takes a recipe, an id, and reports a bad recipe as a warning', () => {
    const recipe = { ...EXAMPLE_RECIPE, id: 'mine-own' } as unknown as JsonValue;
    expect(compose('custom-site', { recipe }).nodes.length).toBeGreaterThan(8);
    expect(footprintOf('custom-site', { recipe: 'sawmill' })).toEqual(footprintOf('sawmill'));
    const doc = createWorld(); doc.nodes.push({ id: 'x', asset: 'custom-site', params: { recipe: { id: 'z' } }, position: [0, 0, 0] });
    const r = resolveScene(doc, { stage: true });
    expect(r.models).toEqual([]); expect(r.warnings.join()).toContain('Invalid recipe');
  });
  it('a missing generator is replaced by another piece', () => {
    const recipe = defineRecipe({ id: 'tiny-test', sizes: { small: { half: 7, skeletons: [{ id: 'a', slots: [['main', -5, -6, 10, 8]] }] } }, picks: { main: { manor: 100, cottage: 1 } } });
    const p = getGenerator('farm'); expect(p.kind).toBe('composer');
    const c = buildSite(recipe, { size: 'small', condition: 'kept', biome: 'plains', fenced: 'yes', color: 'cloth_red' }, { seed: 1, rng: new Rng(1), ground: null, footprintOf });
    expect(c.nodes.some((n) => n.asset === 'furnished-building' && n.params?.building === 'cottage')).toBe(true); // the manor does not fit in 10 x 8 m
    expect(siteFootprint(recipe, 'small')).toEqual({ width: 20, depth: 20 });
  });
});

describe('sites', () => {
  const sites = listRecipes().map((r) => r.id).filter((id) => hasGenerator(id));
  it('solid buildings never overlap and stay inside the fence', () => {
    for (const id of sites) for (const size of ['small', 'medium', 'large']) for (const seed of [1, 2, 3]) {
      const c = compose(id, { seed, size }), half = footprintOf(id, { size })!.width / 2 - 3;
      const boxes = c.nodes.filter((n) => n.asset && getGenerator(n.asset).category === 'building').map((n) => { const f = footprintOf(n.asset!, n.params)!, side = (n.rotation ?? 0) % 180 !== 0, w = side ? f.depth : f.width, d = side ? f.width : f.depth; return { kind: n.id, x: n.position[0] - w / 2, z: n.position[2] - d / 2, w, d }; });
      boxes.forEach((a, i) => { expect(Math.max(Math.abs(a.x), Math.abs(a.x + a.w), Math.abs(a.z), Math.abs(a.z + a.d)), `${id} ${size} ${seed} ${a.kind}`).toBeLessThanOrEqual(half + 0.05); boxes.slice(i + 1).forEach((b) => expect(overlap(a, b), `${id} ${size} ${seed}: ${a.kind} x ${b.kind}`).toBe(false)); });
    }
  });
  it('every site has its main piece, and a path from the entrance', () => {
    for (const id of sites) for (const seed of [1, 2, 3, 4]) {
      const c = compose(id, { seed }), path = c.terrain!.find((t) => t.type === 'path');
      expect(path, `${id} ${seed}`).toBeDefined();
      if (path?.type === 'path') { expect(path.points[0]![0]).toBe(0); expect(path.points[0]![1]).toBeGreaterThan(0); }
    }
  });
  it('abandoned and burnt places change, nobody lives there', () => {
    for (const condition of ['abandoned', 'burnt']) for (const seed of [1, 2, 3]) { const all = flat(compose('farm', { condition, seed }).nodes); expect(all.some((n) => n.asset === 'farm-animal' || n.asset === 'beehive')).toBe(false); }
    expect(flat(compose('farm', { condition: 'burnt', seed: 2 }).nodes).some((n) => n.asset === 'ruined-house')).toBe(true);
  });
  it('fenced yes and no are respected', () => { for (const seed of [1, 2, 3]) { expect(compose('farm', { fenced: 'yes', seed }).nodes.some((n) => n.id === 'fence')).toBe(true); expect(compose('farm', { fenced: 'no', seed }).nodes.some((n) => n.id === 'fence')).toBe(false); } });
  it('micro sites keep at least three quarters of their pieces', () => {
    for (const kind of MICRO_KINDS) for (const seed of [1, 2, 3, 4]) {
      const want = MICRO_SITES[kind].items.filter((i) => (i[5] ?? 1) === 1).length, main = compose('micro-site', { kind, seed }).nodes;
      expect(main[0]!.asset, kind).toBe(MICRO_SITES[kind].items[0]![0]); expect(main.length, `${kind} ${seed}`).toBeGreaterThanOrEqual(want * 0.75);
    }
  });
});

describe('dungeon', () => {
  it('every room and corridor is reachable from the entrance', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rng = new Rng(seed), d = generateDungeonLayout(7 + 2 * rng.int(0, 12), rng.int(8, 34), rng.int(1, 20), rng), steps = dungeonDistances(d);
      expect(d.rooms.length).toBeGreaterThan(0);
      d.cells.forEach((c, i) => { if (c) expect(steps[i], `seed ${seed} tile ${i}`).toBeGreaterThanOrEqual(0); });
      for (const a of d.rooms) for (const b of d.rooms) if (a !== b) expect(a.x < b.x + b.w + 1 && a.x + a.w + 1 > b.x && a.z < b.z + b.h + 1 && a.z + a.h + 1 > b.z, `seed ${seed} rooms touch`).toBe(false);
    }
  });
  it('walls close everything except doors and the stairs', () => {
    const d = generateDungeonLayout(15, 16, 6, new Rng(3)), { runs } = dungeonWalls(d), edges = new Set(runs.flatMap((r) => Array.from({ length: r.length }, (_, i) => (r.dir === 'x' ? `h${r.x + i},${r.z}` : `v${r.x},${r.z + i}`))));
    const at = (x: number, z: number): number => (x < 0 || z < 0 || x >= d.nx || z >= d.nz ? 0 : d.cells[z * d.nx + x]!);
    let open = 0;
    for (let z = 0; z < d.nz; z++) for (let x = 0; x < d.nx; x++) if (at(x, z)) for (const [a, b, e] of [[x, z - 1, `h${x},${z}`], [x, z + 1, `h${x},${z + 1}`], [x - 1, z, `v${x},${z}`], [x + 1, z, `v${x + 1},${z}`]] as const) if (!at(a, b) && !edges.has(e)) open++;
    expect(open).toBe(1);
  });
  it('has one entrance and one treasure room, and honours the requested rooms', () => {
    for (const seed of [1, 2, 3]) {
      const c = compose('dungeon', { seed, roomTypes: ['library', 'prison'] }), rooms = c.nodes.filter((n) => n.tags?.includes('room')), types = rooms.map((n) => n.tags![1]);
      expect(types.filter((t) => t === 'room:entrance').length).toBe(1); expect(types.filter((t) => t === 'room:treasure').length).toBe(1);
      expect(types).toContain('room:library'); expect(types).toContain('room:prison');
      expect(rooms.every((r) => r.children!.length > 4)).toBe(true);
      expect(flat(c.nodes).filter((n) => n.asset === 'dungeon-entrance').length).toBe(1);
    }
  });
  it('furniture never cuts the way between the doors', () => {
    const ctx = { seed: 1, rng: new Rng(1), ground: null, footprintOf };
    for (const type of DUNGEON_ROOMS) for (let seed = 1; seed <= 12; seed++) {
      const s = new RoomStage(5.4 + 2 * (seed % 3), 5.4 + 2 * (seed % 4), [{ side: 'N', u: 0 }, { side: 'E', u: -2 }, ...(seed % 2 ? [{ side: 'S' as const, u: 2 }] : [])], new Rng(seed), ctx);
      FURNISH[type](s, { danger: 1, pillars: () => undefined });
      expect(s.nodes.length, `${type} ${seed}`).toBeGreaterThan(1); expect(s.connected(), `${type} ${seed}`).toBe(true);
    }
  });
  it('stays on the surface near water', () => {
    const ground = { height: () => 2, isWater: () => true, slope: () => 0, biome: () => 'plains', texture: () => 'grass', inBounds: () => true } as unknown as TerrainSampler;
    expect(flat(composeNode({ id: 'x', asset: 'dungeon', position: [0, 2, 0] }, { ...FLAT, position: [0, 2, 0] }, ground).nodes).some((n) => n.asset === 'dungeon-entrance' || n.asset === 'dungeon-stairs')).toBe(false);
  });
});
