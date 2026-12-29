import { rotate2 } from '../core/math.js';
import { getGenerator, hasGenerator } from '../core/registry.js';
import type { Rng } from '../core/rng.js';
import type { ComposeContext, Footprint, JsonValue, SceneNode, TextureRef, Vec2 } from '../core/types.js';
import type { BiomeKit } from './biomes.js';
import { applyCondition, safeParams, type AssetUse, type Condition } from './conditions.js';
import { PIECES } from './pieces.js';
import { overlaps, rectAt, type Rect } from './paths.js';
import type { RecipePiece } from './recipe.js';

const r2 = (n: number): number => Math.round(n * 100) / 100 + 0;
type Params = Record<string, JsonValue>;
export interface SiteEnv { ctx: ComposeContext; kit: BiomeKit; condition: Condition; own: Record<string, RecipePiece>; color: TextureRef }

/** Gives readable unique ids: barn, barn-2, barn-3... */
export class Ids {
  private readonly used = new Map<string, number>();
  next(base: string): string { const n = (this.used.get(base) ?? 0) + 1; this.used.set(base, n); return n === 1 ? base : `${base}-${n}`; }
}

/** Adds the biome style, the owner colour and the state of the place; filters params the target does not know. */
export function prepare(env: SiteEnv, asset: string, params: Params = {}, rng: Rng): AssetUse | null {
  if (!hasGenerator(asset)) return null;
  const def = getGenerator(asset), specs = def.params as Record<string, { type: string; options?: readonly string[] }>, p: Params = { ...params };
  if (def.category === 'building' && specs.style?.options && p.style === undefined && p.preset === undefined) { const s = env.kit.styles.find((x) => specs.style!.options!.includes(x)); if (s) p.style = s; }
  if (asset === 'tree' && env.kit.tree !== 'oak' && (p.species === undefined || p.species === 'oak')) p.species = env.kit.tree;
  if (asset === 'banner' && p.color === undefined) p.color = env.color as JsonValue;
  if (asset === 'gravestone' && p.style === undefined) { p.style = rng.pick(['rounded', 'rounded', 'cross', 'celtic', 'wooden', 'slab']); p.mossy = rng.chance(0.3); p.flowers = rng.chance(0.2); }
  if (asset === 'house' && p.floors === undefined) p.floors = rng.int(1, 2);
  const use = applyCondition({ asset, params: p }, env.condition, rng, env.ctx.footprintOf(asset, safeParams(asset, p)));
  // few seeds, so equal pieces share geometry
  return use && { asset: use.asset, params: safeParams(use.asset, { ...use.params, seed: rng.int(1, 4) }) };
}

/** Shrinks (or with `fill` also grows) `width`/`depth` params until the footprint fits W x D metres. Null when it cannot fit. */
export function fitAsset(env: SiteEnv, use: AssetUse, W: number, D: number, fill = false): { use: AssetUse; size: Footprint } | null {
  const params = { ...use.params }, specs = getGenerator(use.asset).params as Record<string, { type: string; min?: number; max?: number; default?: JsonValue }>;
  for (let i = 0; i < 4; i++) {
    const size = env.ctx.footprintOf(use.asset, params); if (!size) return null;
    const over: [string, number][] = [['width', W - size.width], ['depth' in specs ? 'depth' : 'length', D - size.depth]];
    if (over.every(([, free]) => free >= -0.01 && (!fill || free < 0.3))) return { use: { asset: use.asset, params }, size };
    let changed = false;
    for (const [key, free] of over) {
      const s = specs[key]; if (!s || (s.type !== 'number' && s.type !== 'int') || (free >= 0 && !fill)) continue;
      const now = (params[key] ?? s.default) as number, next = Math.max(s.min!, Math.min(s.max!, Math.floor((now + free) * 10) / 10));
      if (next !== now) { params[key] = s.type === 'int' ? Math.floor(next) : next; changed = true; }
    }
    if (!changed) break;
  }
  const size = env.ctx.footprintOf(use.asset, params)!;
  return size.width <= W + 0.01 && size.depth <= D + 0.01 ? { use: { asset: use.asset, params }, size } : null;
}

export interface PlacedPiece {
  nodes: SceneNode[];
  /** Occupied size in the slot frame, centred on [0, z]. */
  width: number; depth: number; z: number;
  walkable: boolean; ground?: TextureRef;
}
export const pieceOf = (env: SiteEnv, name: string): RecipePiece | null => env.own[name] ?? PIECES[name] ?? (hasGenerator(name) ? { asset: name } : null);

const node = (id: string, use: AssetUse, x: number, z: number, rotation = 0, y = 0): SceneNode => ({ id, asset: use.asset, params: use.params, position: [r2(x), r2(y), r2(z)], ...(rotation ? { rotation: ((rotation % 360) + 360) % 360 } : {}), snap: true });

/** Four fence sides around a rectangle, open at the front (+Z) for a gate of `gate` metres (0 = no opening). */
export function ringNodes(env: SiteEnv, rng: Rng, ids: Ids, w: number, d: number, gate: number, asset: string, params: Params): SceneNode[] {
  const out: SceneNode[] = [], side = (len: number, cx: number, cz: number, rot: number): void => {
    const n = Math.max(1, Math.ceil(len / 8)), l = r2(len / n);
    for (let i = 0; i < n; i++) {
      if (env.condition !== 'kept' && asset === 'fence' && rng.chance(0.18)) continue;
      const [ox, oz] = rotate2(-len / 2 + l * (i + 0.5), 0, rot), use = prepare(env, asset, { ...params, length: l }, rng);
      if (use) out.push(node(ids.next(asset), use, cx + ox, cz + oz, rot));
    }
  };
  side(w, 0, -d / 2, 180); side(d, -w / 2, 0, 270); side(d, w / 2, 0, 90);
  if (gate > 0) { const l = (w - gate) / 2; side(l, -(gate + l) / 2, d / 2, 0); side(l, (gate + l) / 2, d / 2, 0); } else side(w, 0, d / 2, 0);
  return out;
}

/** Builds a piece for a slot of W x D metres whose front is +Z. Null when it does not fit or needs a missing generator. */
export function buildPiece(env: SiteEnv, name: string, W: number, D: number, rng: Rng): PlacedPiece | null {
  const piece = pieceOf(env, name);
  if (!piece || (piece.min && (W < piece.min[0] - 0.01 || D < piece.min[1] - 0.01))) return null;
  const base = { walkable: piece.walkable ?? false, ...(piece.ground ? { ground: piece.ground } : {}) };
  if (piece.asset) {
    const use = prepare(env, piece.asset, piece.params, rng), fit = use && fitAsset(env, use, W, D, piece.stretch);
    if (!fit) return null;
    const z = Math.min((D - fit.size.depth) / 2, 1.5);
    return { ...base, walkable: base.walkable || piece.asset === 'crop-field', nodes: [node(name, fit.use, 0, z)], width: fit.size.width, depth: fit.size.depth, z };
  }
  const ids = new Ids(), nodes: SceneNode[] = [], taken: Rect[] = [], solidW = W - (piece.ring ? 0.8 : 0), solidD = D - (piece.ring ? 0.8 : 0);
  const put = (asset: string, params: Params | undefined, u: number, v: number, rotation: number, y: number, free: boolean): void => {
    const use = prepare(env, asset, params, rng); if (!use) return;
    // `free` pieces (inside a shed, on a pond, stacked) ignore their neighbours
    const fit = fitAsset(env, use, rotation % 180 ? solidD : solidW, rotation % 180 ? solidW : solidD), size = fit?.size; if (!fit || !size) return;
    const a = (rotation * Math.PI) / 180, sw = Math.abs(Math.cos(a)) * size.width + Math.abs(Math.sin(a)) * size.depth, sd = Math.abs(Math.sin(a)) * size.width + Math.abs(Math.cos(a)) * size.depth;
    const mx = Math.max(0, (solidW - sw) / 2), mz = Math.max(0, (solidD - sd) / 2), x = Math.max(-mx, Math.min(mx, u)), z = Math.max(-mz, Math.min(mz, v)), rect = rectAt(x, z, sw, sd);
    if (!free) { if (taken.some((t) => overlaps(t, rect, -0.12))) return; taken.push(rect); }
    nodes.push(node(ids.next(asset), fit.use, x, z, rotation, y));
  };
  // the first item may be a roof or a pond that holds the others
  const host = piece.items && ['open-shed', 'pond'].includes(piece.items[0]!.asset), boxW = Math.min(W, Math.max(piece.min?.[0] ?? W, W * 0.8)), boxD = Math.min(D, Math.max(piece.min?.[1] ?? D, D * 0.8));
  piece.items?.forEach((it) => {
    if (it.chance !== undefined && !rng.chance(it.chance)) return;
    const [u, v] = it.at ?? [0, 0];
    put(it.asset, it.params, (u * boxW) / 2, (v * boxD) / 2, it.rotation ?? 0, it.y ?? 0, Boolean(host) || Boolean(it.y));
  });
  // larger pens hold more animals
  const herd = piece.ring && piece.min ? piece.items?.filter((i) => i.asset === 'farm-animal') ?? [] : [], extra = herd.length ? Math.min(6, Math.round((W * D) / (piece.min![0] * piece.min![1])) - 1) : 0;
  for (let i = 0; i < extra; i++) { const it = rng.pick(herd); put(it.asset, it.params, rng.range(-0.45, 0.45) * solidW, rng.range(-0.45, 0.45) * solidD, rng.int(0, 11) * 30, 0, false); }
  if (piece.scatter) {
    const s = piece.scatter, nx = Math.max(1, Math.floor(solidW / s.spacing)), nz = Math.max(1, Math.floor(solidD / s.spacing)), entries = Object.entries(s.assets);
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      if (!rng.chance(s.chance ?? 1)) continue;
      const j = (s.jitter ?? 0) * s.spacing, asset = rng.weighted(entries), x = ((i + 0.5) / nx - 0.5) * solidW + rng.range(-j, j), z = ((k + 0.5) / nz - 0.5) * solidD + rng.range(-j, j);
      put(asset, s.params?.[asset], x, z, 0, 0, false);
    }
  }
  if (piece.ring) {
    const params = { style: 'wood', ...piece.ring } as Params, gate = prepare(env, 'fence-gate', { style: params.style!, width: 1.8, open: false }, rng);
    nodes.push(...ringNodes(env, rng, ids, W - 0.4, D - 0.4, gate ? 1.8 : 0, 'fence', params));
    if (gate) nodes.push(node('gate', gate, 0, D / 2 - 0.2));
  }
  return nodes.length ? { ...base, nodes, width: W, depth: D, z: 0 } : null;
}

/** Turns a piece (slot frame) into one node of the site: a single asset, or a group with children. */
export function pieceNode(ids: Ids, name: string, p: PlacedPiece, center: Vec2, rotation: number): SceneNode {
  const id = ids.next(name);
  if (p.nodes.length === 1) { const n = p.nodes[0]!, [ox, oz] = rotate2(n.position[0], n.position[2], rotation), rot = (rotation + (n.rotation ?? 0)) % 360; const { rotation: _drop, ...rest } = n; return { ...rest, id, position: [r2(center[0] + ox), n.position[1], r2(center[1] + oz)], ...(rot ? { rotation: rot } : {}) }; }
  return { id, position: [r2(center[0]), 0, r2(center[1])], ...(rotation ? { rotation } : {}), children: p.nodes };
}
