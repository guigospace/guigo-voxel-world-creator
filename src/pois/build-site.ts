import { rotate2, roundedArea } from '../core/math.js';
import type { Rng } from '../core/rng.js';
import type { ComposeContext, Composition, JsonValue, SceneNode, TerrainEdit, TextureRef, Vec2 } from '../core/types.js';
import { furnishBuildings, type Interiors } from '../structures/furnish.js';
import { biomeKit, type SITE_BIOMES } from './biomes.js';
import { safeParams, type Condition } from './conditions.js';
import { findPath, nearPath, overlaps, rectAt, type Rect } from './paths.js';
import { buildPiece, Ids, pieceNode, pieceOf, prepare, ringNodes, type PlacedPiece, type SiteEnv } from './place.js';
import { blocksGate, normalizeSlot, SITE_SIZES, validateRecipe, type Facing, type PoiRecipe, type RecipeSize, type RecipeSkeleton, type SiteSize, type SlotObject } from './recipe.js';

export interface SiteOptions {
  size: SiteSize; condition: Condition; biome: (typeof SITE_BIOMES)[number];
  /** auto = by the chance of the recipe. */
  fenced: 'auto' | 'yes' | 'no';
  color: TextureRef;
  /** Furniture inside the buildings, default `auto`. Burnt places have none. */
  interiors?: Interiors;
}
/** Width in metres around the fence where trees and rocks grow; part of the footprint. */
export const SITE_MARGIN = 3;
const GATE = 3, ANGLE: Record<Facing, number> = { S: 0, E: 90, N: 180, W: 270 }, FACE: Facing[] = ['S', 'E', 'N', 'W'];
const r2 = (n: number): number => Math.round(n * 100) / 100 + 0;

/** The size asked for, or one derived from the nearest: `large` adds a band of slots around the medium one. */
export function sizeOf(recipe: PoiRecipe, size: SiteSize): RecipeSize {
  const own = recipe.sizes[size]; if (own) return own;
  const nearest = [...SITE_SIZES].map((s) => recipe.sizes[s]).filter((s): s is RecipeSize => Boolean(s));
  if (size !== 'large') return (size === 'small' ? nearest[0] : nearest[nearest.length - 1])!;
  const base = nearest[nearest.length - 1]!, u = base.unit ?? 1, band = Math.round(8 / u), h = base.half, H = h + band + 1, kinds = Object.keys(recipe.picks).filter((k) => k !== 'main' && k !== 'water');
  if (!kinds.length || H > 40) return base;
  const kind = (i: number): string => kinds[i % kinds.length]!, third = (2 * H - 2) / 3;
  return {
    half: H, unit: u, decor: [(base.decor?.[0] ?? 2) + 2, (base.decor?.[1] ?? 3) + 3],
    skeletons: base.skeletons.map((sk, n) => ({ id: `${sk.id}-large`, slots: [
      // the medium layout moves towards the gate; the band fills the back and the sides
      ...sk.slots.map(normalizeSlot).map((s) => ({ ...s, z: s.z + band + 1 })),
      ...[0, 1, 2].map((i): SlotObject => ({ kind: kind(n + i), x: -H + i * (third + 1), z: -H, w: third, d: band, face: 'S' })),
      ...[0, 1].flatMap((i): SlotObject[] => [{ kind: kind(n + i + 1), x: -H, z: -H + band + 1 + i * h, w: band, d: h - 1, face: 'E' }, { kind: kind(n + i + 2), x: H - band, z: -H + band + 1 + i * h, w: band, d: h - 1, face: 'W' }]),
    ] })),
  };
}
/** Half of the fenced square in metres. */
export const siteHalf = (recipe: PoiRecipe, size: SiteSize): number => { const s = sizeOf(recipe, size); return s.half * (s.unit ?? 1); };
export const siteFootprint = (recipe: PoiRecipe, size: SiteSize): { width: number; depth: number } => { const w = 2 * (siteHalf(recipe, size) + SITE_MARGIN); return { width: w, depth: w }; };

/** Turns (quarter turns) and mirrors the slots, in metres. The gate side never moves. */
export function transformSlots(skeleton: RecipeSkeleton, unit: number, quarter: number, mirror: boolean): SlotObject[] {
  return skeleton.slots.map(normalizeSlot).map((s) => {
    let x = (s.x + s.w / 2) * unit, z = (s.z + s.d / 2) * unit, w = s.w * unit, d = s.d * unit, f = FACE.indexOf(s.face ?? 'S');
    if (mirror) { x = -x; f = (4 - f) % 4; }
    [x, z] = rotate2(x, z, quarter * 90); f = (f + quarter) % 4;
    if (quarter % 2) [w, d] = [d, w];
    return { kind: s.kind, x: r2(x - w / 2), z: r2(z - d / 2), w: r2(w), d: r2(d), face: FACE[f]!, ...(s.chance === undefined ? {} : { chance: s.chance }) };
  });
}

function chooseLayout(recipe: PoiRecipe, size: RecipeSize, rng: Rng): SlotObject[] {
  const unit = size.unit ?? 1, half = size.half * unit, sk = rng.pick(size.skeletons), mirror = rng.chance(0.5), turns = recipe.turn === false ? [0] : [0, 1, 3].filter((q) => !transformSlots(sk, unit, q, mirror).some((s) => blocksGate(s, half)));
  return transformSlots(sk, unit, turns.length ? rng.weighted(turns.map((q) => [q, q ? 1 : 2] as const)) : 0, mirror);
}

/** Tries the pieces of a slot kind by weight until one fits. */
function pickPiece(env: SiteEnv, weights: Record<string, number>, w: number, d: number, rng: Rng, required: boolean, used: Map<string, number>): [string, PlacedPiece] | null {
  // a piece already used in this site becomes less likely, so places are more varied
  const left = new Map(Object.entries(weights).filter(([n, k]) => k > 0 && (!required || n !== 'nothing')).map(([n, k]) => [n, k * 0.35 ** (used.get(n) ?? 0)] as const));
  while (left.size) {
    const name = rng.weighted([...left]);
    if (name === 'nothing') return null;
    const p = buildPiece(env, name, w, d, rng.fork(name)); if (p) { used.set(name, (used.get(name) ?? 0) + 1); return [name, p]; }
    left.delete(name);
  }
  return null;
}

/** Assembles a site from a recipe. Throws with all the problems when the recipe is invalid. */
export function buildSite(recipe: PoiRecipe, options: SiteOptions, ctx: ComposeContext): Composition {
  const errors = validateRecipe(recipe);
  if (errors.length) throw new Error(`Invalid recipe${typeof recipe?.id === 'string' ? ` "${recipe.id}"` : ''}: ${errors.join('; ')}`);
  const size = sizeOf(recipe, options.size), unit = size.unit ?? 1, half = r2(size.half * unit), rng = ctx.rng, kit = biomeKit(options.biome, ctx.ground);
  const env: SiteEnv = { ctx, kit, condition: options.condition, own: recipe.pieces ?? {}, color: options.color };
  const ids = new Ids(), nodes: SceneNode[] = [], rects: Rect[] = [], doors: { point: Vec2; main: boolean }[] = [], yards: SlotObject[] = [], usedPieces = new Map<string, number>();
  const terrain: TerrainEdit[] = [{ type: 'flatten', area: roundedArea(0, 0, 2 * half + 1, 2 * half + 1, 0, ctx.seed), falloff: 'auto', keep: recipe.picks.water ? 0.15 : 0.45 }], paints: TerrainEdit[] = [];
  const paint = (s: SlotObject, texture: TextureRef): void => { paints.push({ type: 'paint', area: { shape: 'rect', x: r2(s.x + s.w / 2), z: r2(s.z + s.d / 2), width: s.w, depth: s.d }, texture }); };

  for (const [i, s] of chooseLayout(recipe, size, rng.fork('layout')).entries()) {
    const own = rng.fork(`slot-${i}`);
    if (s.chance !== undefined && !own.chance(s.chance)) continue;
    if (s.kind === 'yard') { yards.push(s); if (recipe.yard) paint(s, recipe.yard); continue; }
    const rot = ANGLE[s.face ?? 'S'], side = rot % 180 !== 0, W = (side ? s.d : s.w) - 0.3, D = (side ? s.w : s.d) - 0.3, main = s.kind === 'main';
    const got = pickPiece(env, recipe.picks[s.kind]!, W, D, own, main, usedPieces); if (!got) continue;
    const [name, p] = got, c: Vec2 = [s.x + s.w / 2, s.z + s.d / 2];
    nodes.push(pieceNode(ids, name, p, c, rot));
    if (p.ground) paint(s, p.ground);
    const [ox, oz] = rotate2(0, p.z, rot), rect = rectAt(c[0] + ox, c[1] + oz, side ? p.depth : p.width, side ? p.width : p.depth, !p.walkable);
    rects.push(rect);
    if (!p.walkable) { const [dx, dz] = rotate2(0, p.z + p.depth / 2 + 0.6, rot); doors.push({ point: [c[0] + dx, c[1] + dz], main }); }
  }

  // paths: gate to the main door, then short branches to the other doors
  const lines: Vec2[][] = [], tex = recipe.path === undefined ? kit.path : recipe.path, inside = half - 0.9, gate: Vec2 = [0, inside];
  const clampIn = (p: Vec2): Vec2 => [Math.max(-inside, Math.min(inside, p[0])), Math.max(-inside, Math.min(inside, p[1]))];
  const main = doors.find((d) => d.main);
  if (tex !== false && main) {
    const route = findPath(gate, clampIn(main.point), rects, inside) ?? findPath(gate, clampIn(main.point), rects, inside, 0.3);
    if (route) {
      lines.push([[0, r2(half + SITE_MARGIN - 0.4)], ...route.map(([x, z]): Vec2 => [r2(x), r2(z)])]);
      const branch = rng.fork('branches');
      for (const d of doors) {
        if (d.main || lines.length > 4 || !branch.chance(0.75)) continue;
        const end = clampIn(d.point), from = route.flatMap((p, i): Vec2[] => { const q = route[i + 1]; return q ? [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]] : [p]; }).sort((a, b) => Math.hypot(a[0] - end[0], a[1] - end[1]) - Math.hypot(b[0] - end[0], b[1] - end[1]))[0]!;
        const way = findPath(from, end, rects, inside); if (way && way.length > 1) lines.push(way.map(([x, z]): Vec2 => [r2(x), r2(z)]));
      }
    }
    lines.forEach((points, i) => paints.push({ type: 'path', points, width: i ? 1.3 : options.size === 'small' ? 1.6 : 2.2, texture: tex }));
  }
  const free = (r: Rect, gap: number, road = 1.3): boolean => !rects.some((o) => overlaps(o, r, gap)) && !lines.some((l) => { const hw = Math.min(r.x1 - r.x0, r.z1 - r.z0) / 2; return nearPath((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, l, road + hw); });

  // fence, gate, banner
  const f = recipe.fence === undefined ? {} : recipe.fence, fr = rng.fork('fence'), fenced = f !== false && (options.fenced === 'yes' || (options.fenced === 'auto' && fr.chance(f.chance ?? 0.6)));
  const fenceParams: Record<string, JsonValue> = f ? { ...(f.style ? { style: f.style } : {}), ...(f.height ? { height: f.height } : {}) } : {};
  if (fenced && f) {
    const asset = f.asset === 'palisade' && ctx.footprintOf('palisade') ? 'palisade' : 'fence';
    nodes.push({ id: 'fence', position: [0, 0, 0], children: ringNodes(env, fr, new Ids(), 2 * half, 2 * half, GATE, asset, asset === 'palisade' ? { walkway: false, ...fenceParams } : fenceParams) });
    const use = prepare(env, 'fence-gate', { style: f.style ?? (asset === 'palisade' ? 'log' : 'wood'), width: GATE, lintel: asset === 'palisade' || options.size !== 'small' }, fr);
    if (use) nodes.push({ id: 'gate', asset: use.asset, params: use.params, position: [0, 0, half], snap: true });
  }
  if (recipe.banner !== false) {
    const use = prepare(env, 'banner', { height: 3.4, ...(typeof recipe.banner === 'object' ? recipe.banner : {}) }, fr); if (use) nodes.push({ id: ids.next('banner'), asset: use.asset, params: use.params, position: [r2(GATE / 2 + 1), 0, r2(half + 0.9)], snap: true });
    rects.push(rectAt(GATE / 2 + 1, half + 0.9, 1.2, 0.6));
  }

  // yard decorations: big ones first, always clear of paths and doors
  const dr = rng.fork('decor'), [dMin, dMax] = size.decor ?? [2, 4], decor = recipe.decor && Object.keys(recipe.decor).length ? recipe.decor : null, used = new Set<string>();
  const areas = yards.length ? yards : [{ kind: 'yard', x: -half + 1, z: -half + 1, w: 2 * half - 2, d: 2 * half - 2 }];
  for (let i = decor ? dr.int(dMin, dMax) : 0; i > 0; i--) {
    const fresh = Object.entries(decor!).filter(([n]) => !used.has(n)), name = dr.weighted(fresh.length ? fresh : Object.entries(decor!)); used.add(name);
    const def = name === 'nothing' ? null : pieceOf(env, name); if (!def) continue;
    const f0 = def.min ?? (def.asset ? ((s) => (s ? [s.width, s.depth] : [2, 2]))(ctx.footprintOf(def.asset, safeParams(def.asset, def.params ?? {}))) : [3, 3]), p = buildPiece(env, name, f0[0]! + 0.3, f0[1]! + 0.3, dr.fork(i)); if (!p) continue;
    for (let t = 0; t < 40; t++) {
      const a = dr.pick(areas), rot = dr.int(0, 3) * 90, sw = rot % 180 ? p.depth : p.width, sd = rot % 180 ? p.width : p.depth; if (sw > a.w + 1 || sd > a.d + 1) continue;
      const x = r2(a.x + a.w / 2 + dr.range(-1, 1) * Math.max(0, (a.w - sw) / 2)), z = r2(a.z + a.d / 2 + dr.range(-1, 1) * Math.max(0, (a.d - sd) / 2)), r = rectAt(x, z, sw, sd);
      if (!free(r, t < 20 ? 0.9 : 0.5) || doors.some((d) => nearPath(d.point[0], d.point[1], [[r.x0, r.z0], [r.x1, r.z1]], 1))) continue;
      const [ox, oz] = rotate2(0, p.z, rot); nodes.push(pieceNode(ids, name, p, [x - ox, z - oz], rot)); rects.push(r); break;
    }
  }

  // wild border: trees stay off the fence line and the entrance
  const wr = rng.fork('wild'), edge = half + SITE_MARGIN, amount = Math.round(((8 * half) / 5) * (recipe.wild ?? 1) * (options.condition === 'kept' ? 1 : 1.5));
  for (let i = 0; i < amount; i++) {
    const w = wr.weighted(kit.wild.map((k) => [k, k.weight] as const)), use = prepare({ ...env, condition: 'kept' }, w.asset, w.params, wr); if (!use) continue;
    const s = ctx.footprintOf(use.asset, use.params)!, rad = Math.max(s.width, s.depth) / 2, trunk = w.asset === 'tree' ? 0.7 : rad;
    if (rad * 2 > SITE_MARGIN + rad + 2) continue;
    for (let t = 0; t < 12; t++) {
      const x = r2(wr.range(-edge + rad, edge - rad)), z = r2(wr.range(-edge + rad, edge - rad)), out = Math.max(Math.abs(x), Math.abs(z)) - half;
      if ((t < 7 && out < -1) || (fenced && Math.abs(out) < trunk + 0.4) || (Math.abs(x) < 2.6 + trunk && z > half - 3)) continue;
      const r = rectAt(x, z, rad * 2, rad * 2, false); if (yards.some((y) => overlaps(r, rectAt(y.x + y.w / 2, y.z + y.d / 2, y.w, y.d))) || !free(r, 0.1, trunk + 0.9 - rad)) continue;
      nodes.push({ id: ids.next(use.asset), asset: use.asset, params: use.params, position: [x, 0, z], ...(wr.chance(0.75) ? { rotation: wr.int(1, 3) * 90 } : {}), snap: true }); rects.push(rectAt(x, z, trunk * 2, trunk * 2)); break;
    }
  }
  return { nodes: options.condition === 'burnt' ? nodes : furnishBuildings(nodes, { interiors: options.interiors ?? 'auto', wealth: options.condition === 'abandoned' ? 'poor' : 'common' }), terrain: [...terrain, ...paints] };
}
