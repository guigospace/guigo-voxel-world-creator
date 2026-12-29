import { defineComposer } from '../core/registry.js';
import type { SceneNode, TerrainEdit, Vec2 } from '../core/types.js';
import { furnishBuildings } from '../structures/furnish.js';
import { keepRooms } from './keep.js';
import { furnishYard } from './yard-plans.js';
import { Yard } from './layout/courtyard.js';
import { edgeLength, edgeRotation, offsetOutline, pointOn, type Outline } from './layout/geometry.js';
import { stoneKit, woodKit, type WallKit } from './layout/kit.js';
import { buildPerimeter, towersForSpacing, type Perimeter } from './layout/perimeter.js';
import { LAYOUTS, layoutOutline, moatLine } from './layout/shapes.js';
import { fortressStyle, styleParam, type FortressStyleId } from './styles.js';

/** Measures of the walls at each level (level 1 is a palisade). */
const LEVELS = [
  { height: 3.8, thickness: 0, radius: 0.4, rise: 0, spacing: 1e6 },
  { height: 5.2, thickness: 2, radius: 2.6, rise: 4, spacing: 30 },
  { height: 6.4, thickness: 2.4, radius: 3, rise: 4, spacing: 24 },
  { height: 8, thickness: 2.8, radius: 3.4, rise: 5, spacing: 20 },
] as const;
const MOAT = 7;
/** Free ground around the walls for the moat, the slope of the hill or just the road. */
const surroundings = (p: { moat: boolean; layout: string }): number => (p.layout === 'hill' ? 10 : p.moat ? MOAT + 5 : 3);

export const fortress = defineComposer({
  id: 'fortress', name: 'Fortress', category: 'fortress',
  description: 'Complete castle or fort: closed walls with towers and a gate on the front (+Z), keep, service buildings, training ground, optional moat with drawbridge. Level 1 is a palisade fort, 4 a citadel. Expand it to move or replace single pieces.',
  tags: ['castle', 'fort', 'citadel', 'stronghold', 'walls', 'keep', 'military'],
  params: {
    width: { type: 'number', default: 64, min: 44, max: 180, description: 'Outer width of the walls in metres; moat or slope add 6 to 24 m around' },
    depth: { type: 'number', default: 64, min: 44, max: 180, description: 'Outer depth of the walls in metres' },
    layout: { type: 'enum', default: 'rectangular', options: LAYOUTS, description: 'rectangular, polygon (5-6 sides), round (up to 10), concentric (two rings, use 84 m or more), star (arrow bastions, 62 m or more), irregular (follows no pattern), hill (round, on a mound)' },
    style: styleParam(),
    level: { type: 'int', default: 3, min: 1, max: 4, description: '1 palisade fort, 2 small stone castle, 3 castle, 4 citadel with great hall' },
    moat: { type: 'boolean', default: false, description: 'Water around the walls and a drawbridge (ignored on a hill)' },
    towers: { type: 'int', default: 0, min: 0, max: 40, description: 'Total number of wall towers; 0 = automatic. Every corner always has one' },
    courtyard: { type: 'enum', default: 'full', options: ['full', 'military', 'civil', 'empty'], description: 'What stands inside: a bit of everything, soldiers and siege engines, craftsmen and houses, or only the keep' },
    interiors: { type: 'boolean', default: true, description: 'Furniture inside the keep and the houses' },
    open: { type: 'boolean', default: true, description: 'Portcullis raised and drawbridge down; false = closed for siege' },
  },
  presets: {
    castle: { description: 'Medieval castle with moat', params: { moat: true } },
    'palisade-fort': { description: 'Wooden frontier fort', params: { level: 1, width: 48, depth: 48, courtyard: 'military' } },
    'hill-fort': { description: 'Nordic fort on a mound', params: { layout: 'hill', style: 'nordic', level: 2, width: 64, depth: 64 } },
    'dark-citadel': { description: 'Two rings of dark walls and a huge keep', params: { layout: 'concentric', style: 'dark', level: 4, width: 104, depth: 104, courtyard: 'military' } },
    'star-fort': { description: 'Bastions and moat', params: { layout: 'star', width: 84, depth: 84, moat: true, courtyard: 'military' } },
    'desert-fortress': { description: 'Sandstone fortress', params: { style: 'desert', width: 72, depth: 60, courtyard: 'civil' } },
    'elven-palace': { description: 'White polygonal castle with moat', params: { style: 'elven', layout: 'polygon', level: 4, width: 84, depth: 84, moat: true, courtyard: 'civil' } },
    'abandoned-castle': { description: 'Ruined irregular castle', params: { style: 'ruined', layout: 'irregular', level: 2, courtyard: 'empty', width: 60, depth: 60 } },
  },
  footprint: (p) => ({ width: p.width + 2 * surroundings(p), depth: p.depth + 2 * surroundings(p), height: 34 }),
  compose(p, ctx) {
    const style = p.style as FortressStyleId, s = fortressStyle(style), rng = ctx.rng, L = LEVELS[Math.max(0, Math.min(3, p.level - 1))]!, wood = p.level === 1;
    const door = p.open ? {} : { portcullis: 'lowered' };
    const kit: WallKit = wood ? woodKit({ height: L.height }) : stoneKit({ style, height: L.height, thickness: L.thickness, radius: L.radius, rise: L.rise, banners: p.level >= 3 && !s.decay, ...door });
    if (wood && !p.open) kit.gate.params = { ...kit.gate.params, closed: true };
    const margin = wood ? 2 : L.radius + 1.6, front = 2 * (kit.gate.half + kit.towerRadius) + (p.layout === 'hill' || p.layout === 'round' ? 4 : 1.5);
    const outline = layoutOutline(p.layout, p.width - 2 * margin, p.depth - 2 * margin, front, rng.fork('outline'));
    const towers = p.towers || (wood ? 0 : towersForSpacing(outline, L.spacing));

    // second ring: higher walls inside, only when the front still has room for a gatehouse
    const rings: { outline: Outline; kit: WallKit; wall: Perimeter }[] = [], double = p.layout === 'concentric' && !wood;
    const innerOutline = double ? offsetOutline(outline, -(L.radius * 2 + 7)) : null;
    const hasInner = innerOutline !== null && edgeLength(innerOutline[0]!, innerOutline[1]!) >= front + 2 && edgeLength(innerOutline[1]!, innerOutline[2]!) >= 26;
    rings.push({ outline, kit, wall: buildPerimeter(outline, { kit, gates: [0], towers, ...(hasInner ? { prefix: 'outer-' } : {}) }) });
    if (hasInner) {
      const k = stoneKit({ style, height: Math.min(16, L.height + 2), thickness: L.thickness, radius: L.radius, rise: L.rise + 1, banners: true });
      rings.push({ outline: innerOutline, kit: k, wall: buildPerimeter(innerOutline, { kit: k, gates: [0], towers: 4, prefix: 'inner-' }) });
    }
    const main = rings[rings.length - 1]!, gate = rings[0]!.wall.gates[0]!, moat = p.moat && p.layout !== 'hill', around = surroundings(p);

    const street = wood ? 'dirt' : s.street;
    // ground: level platform (or mound), moat, yard
    const base = ctx.ground ? ctx.ground.height(0, 0) : 0, ground = p.layout === 'hill' ? base + 3 + p.level * 0.5 : base, hull = offsetOutline(outline, p.layout === 'star' ? 1 : kit.towerRadius + 1.5);
    const terrain: TerrainEdit[] = [];
    if (moat) terrain.push({ type: 'flatten', height: ground, falloff: 4, area: { shape: 'polygon', points: moatLine(outline, p.layout === 'star', kit.towerRadius + MOAT + 3) } });
    else terrain.push({ type: 'flatten', height: ground, falloff: p.layout === 'hill' ? 8 : 5, area: { shape: 'polygon', points: hull } });
    if (moat) {
      const line = moatLine(outline, p.layout === 'star', kit.towerRadius + 1.6 + MOAT / 2);
      terrain.push({ type: 'river', points: [...line, line[0]!], width: MOAT, depth: 2.5 });
    }
    terrain.push({ type: 'paint', texture: wood ? 'dirt_path' : s.yard, falloff: 1, area: { shape: 'polygon', points: offsetOutline(outline, -kit.half) } });

    // courtyard: keep at the back, straight road from the gate
    const yard = new Yard({ ctx, rng: rng.fork('yard'), outline: main.outline, half: main.kit.half, towers: main.wall.towers });
    const lookouts = wood ? cornerLookouts(outline, kit, L.height, yard, ctx.footprintOf('watchtower', {}) !== null) : [];
    const keepFront = placeKeep(yard, main.outline, main.kit, p.level, style), innerGate = main.wall.gates[0]!;
    yard.reserve({ x: innerGate.x, z: innerGate.z, width: main.kit.gate.half * 2 + 1, depth: main.kit.gate.back * 2 + 2, rotation: 0 });
    yard.reserve({ x: 0, z: (innerGate.z + keepFront) / 2, width: 5, depth: Math.max(1, innerGate.z - keepFront), rotation: 0 });
    terrain.push({ type: 'path', points: [[0, gate.z + around + (p.depth / 2 - gate.z)], [0, gate.z], [0, keepFront]], width: 3.6, texture: street, smooth: p.layout === 'hill' });
    const stairs = wood ? [] : placeStairs(yard, main.outline, L.height + (hasInner ? 2 : 0), L.thickness, style, main.wall);
    const lanes = furnishYard(yard, { level: p.level, style, plan: p.courtyard, gateZ: innerGate.z - main.kit.gate.back, keepFront, rng: rng.fork('plan'), ruined: s.decay > 0 });
    for (const points of lanes) terrain.push({ type: 'path', points, width: 1.8, texture: street, smooth: false });

    const nodes: SceneNode[] = [...rings.flatMap((r) => r.wall.nodes), ...stairs, ...yard.nodes];
    if (hasInner) nodes.push(...furnishWard(rings[0]!, main, ctx, rng, p.courtyard));
    if (wood) nodes.push(...lookouts);
    else armTowers(nodes, L.height + L.rise, rings[0]!.wall, !s.decay && p.courtyard !== 'empty', s.towerTop === 'battlement');
    if (moat) addDrawbridge(nodes, rings[0]!.wall, hasInner ? 'outer-gate-1' : 'gate-1', kit, style, p.open);
    const keepNode = nodes.find((n) => n.asset === 'keep');
    if (keepNode && !s.decay && p.interiors && ctx.footprintOf('room')) nodes.push({ id: 'keep-interior', name: 'Rooms of the keep', on: keepNode.id, position: keepNode.position, rotation: keepNode.rotation ?? 0, children: keepRooms(keepNode.params as { width: number; depth: number; floors: number }) });
    return { nodes: p.interiors ? furnishBuildings(nodes) : nodes, terrain };
  },
});

/** Main building at the back facing the gate. Returns the z of its front. */
function placeKeep(yard: Yard, outline: Outline, kit: WallKit, level: number, style: FortressStyleId): number {
  const back = Math.min(...outline.map((p) => p[1])), options: [string, Record<string, string | number | boolean>][] = [];
  if (level >= 4) options.push(['keep', { width: 15, depth: 13, floors: 4, style }]);
  if (level >= 3) options.push(['keep', { width: 14, depth: 12, floors: 3, style }]);
  if (level >= 2) options.push(['keep', { width: 11, depth: 10, floors: 2, style }]);
  options.push(['barracks', { width: 11, depth: 7, style: level === 1 ? 'nordic' : style }]);
  if (style === 'ruined') for (const [asset, params] of options) if (asset === 'keep') Object.assign(params, { roof: false, banners: false });
  for (const [asset, params] of options) {
    const f = yard.size(asset, params)!;
    // as far back as the walls allow, but leaving room in front
    for (let z = back + kit.half + 1.4 + f.depth / 2; z < 4; z += 0.5) {
      const slot = { x: 0, z, width: f.width, depth: f.depth, rotation: 0 };
      if (yard.fits(slot)) { yard.put(asset, slot, { id: asset === 'keep' ? 'keep' : 'commander-hall', params: { ...params, seed: 1 }, tags: ['main'] }); return z + f.depth / 2; }
    }
  }
  return 0;
}
/** Two flights up to the walkway, on the side walls. */
function placeStairs(yard: Yard, outline: Outline, height: number, thickness: number, style: FortressStyleId, wall: Perimeter): SceneNode[] {
  const out: SceneNode[] = [], params = { height, width: 1.4, style, seed: 1 }, width = height + 1.6, n = outline.length;
  for (const edge of [Math.floor(n / 4), n - 1 - Math.floor((n - 1) / 4)]) {
    const a = outline[edge % n]!, b = outline[(edge + 1) % n]!, r = edgeRotation(a, b), l = edgeLength(a, b), rad = (r * Math.PI) / 180, d = thickness / 2 + 0.8;
    for (let at = width / 2 + 4; at <= l - width / 2 - 4; at += 0.5) {
      const c = pointOn(a, b, at), x = c[0] - Math.sin(rad) * d, z = c[1] - Math.cos(rad) * d, slot = { x, z, width, depth: 1.8, rotation: r + 180 };
      const reach = (t: { x: number; z: number; radius: number }): boolean => Math.abs((t.x - x) * Math.cos(rad) - (t.z - z) * Math.sin(rad)) < width / 2 + t.radius + 1.2 && Math.hypot(t.x - x, t.z - z) < width / 2 + t.radius + 4;
      if (wall.towers.some(reach) || yard.slots.some((s) => Math.hypot(s.x - x, s.z - z) < (Math.max(s.width, s.depth) + width) / 2)) continue;
      yard.reserve({ ...slot, width: width + 1, depth: 3 });
      out.push({ id: `stairs-${out.length + 1}`, asset: 'wall-stairs', params, position: [Math.round(x * 1000) / 1000, 0, Math.round(z * 1000) / 1000], rotation: (r + 180) % 360, snap: true, tags: ['stairs'] });
      break;
    }
  }
  return out;
}
/** Tents and engines between the two rings. */
function furnishWard(outer: { outline: Outline; kit: WallKit; wall: Perimeter }, inner: { outline: Outline; kit: WallKit; wall: Perimeter }, ctx: Parameters<typeof fortress.compose>[1], rng: Parameters<typeof fortress.compose>[1]['rng'], plan: string): SceneNode[] {
  if (plan === 'empty') return [];
  const ward = new Yard({ ctx, rng: rng.fork('ward'), outline: outer.outline, half: outer.kit.half, towers: [...outer.wall.towers, ...inner.wall.towers], hole: { outline: inner.outline, half: inner.kit.half } });
  ward.reserve({ x: 0, z: outer.outline[0]![1] - 10, width: 15, depth: 24, rotation: 0 });
  for (const [asset, n] of plan === 'civil' ? [['haystack', 3], ['cart', 2], ['tree', 6], ['crate', 4]] as const : [['tent', 4], ['catapult', 2], ['campfire', 2], ['training-dummy', 4], ['crate', 3]] as const)
    for (let i = 0; i < n; i++) ward.scatter(asset, { id: `ward-${asset}`, ...(asset === 'tree' ? { params: { height: 6 } } : {}) }, undefined, 160);
  return ward.nodes;
}
/** Wooden look-outs in the corners of a palisade fort. */
function cornerLookouts(outline: Outline, kit: WallKit, height: number, yard: Yard, available: boolean): SceneNode[] {
  if (!available) return [];
  const inner = offsetOutline(outline, -(kit.half + 3.2)), step = outline.length > 5 ? 2 : 1, out: SceneNode[] = [];
  inner.forEach((c: Vec2, i) => {
    const slot = { x: c[0], z: c[1], width: 4.4, depth: 4.6, rotation: edgeRotation(outline[i]!, outline[(i + 1) % outline.length]!) };
    if (i % step) return;
    yard.reserve(slot);
    out.push({ id: `watchtower-${out.length + 1}`, asset: 'watchtower', params: { style: 'wood', height: height + 3, seed: 1 }, position: [slot.x, 0, slot.z], rotation: slot.rotation, snap: true, tags: ['tower'] });
  });
  return out;
}
/** Ballistas on the decks of every second open tower. */
function armTowers(nodes: SceneNode[], deck: number, wall: Perimeter, armed: boolean, openTops: boolean): void {
  if (!armed) return;
  const ids = new Set(wall.nodes.filter((n) => n.asset === 'wall-tower' && (openTops || n.params?.top === 'battlement')).filter((_, i) => i % 2 === 0).map((n) => n.id));
  for (const t of [...nodes]) if (ids.has(t.id)) {
    t.params = { ...t.params, flag: false };
    nodes.push({ id: `${t.id}-ballista`, asset: 'ballista', params: { seed: 1 }, position: [t.position[0], deck, t.position[2]], rotation: t.rotation ?? 0, snap: true, tags: ['weapon'] });
  }
}
/** Groups the gate and its bridge, so both stay at the level of the yard. */
function addDrawbridge(nodes: SceneNode[], wall: Perimeter, id: string, kit: WallKit, style: FortressStyleId, open: boolean): void {
  const i = nodes.findIndex((n) => n.id === id), gate = nodes[i], length = Math.round((kit.towerRadius + 1.6 + MOAT + 1.2 - kit.gate.front) * 5) / 5;
  if (!gate || !wall.gates.length) return;
  const bridge: SceneNode = { id: 'drawbridge', asset: 'drawbridge', params: { length, width: 4, raised: !open, piers: open, style, seed: 1 }, position: [0, 0, kit.gate.front + 0.3 + length / 2], rotation: 0 };
  nodes[i] = { id: 'main-gate', position: gate.position, rotation: gate.rotation ?? 0, snap: true, tags: ['gate'], children: [{ ...gate, id: 'gatehouse', position: [0, 0, 0], rotation: 0, snap: false }, bridge] };
}
