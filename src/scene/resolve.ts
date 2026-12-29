import { hashString, Rng } from '../core/rng.js';
import { applyTransform, combineTransform, IDENTITY, rotate2, transformShape, type Transform } from '../core/math.js';
import { footprintOf, getGenerator, hasGenerator, resolveGeneratorParams } from '../core/registry.js';
import { createTerrain } from '../terrain/index.js';
import { isTerrain } from '../terrain/sampler.js';
import { carpetOver, drapeOver, padsOf, seatHeight } from './ground.js';
import { settle } from './settle.js';
import type {
  Blueprint, ComposeContext, Composition, Drape, JsonValue, Pad, SceneNode, TerrainEdit, TerrainSampler, TerrainSpec, Vec3, VoxelOp, WorldDocument,
} from '../core/types.js';

/** A voxel model placed in the world. Models with the same `key` share the same geometry. */
export interface ResolvedModel {
  path: string;
  asset?: string;
  key: string;
  transform: Transform;
  seed: number;
  edits: VoxelOp[];
  tags: string[];
  blueprint(): Blueprint;
}
export interface ResolvedScene { models: ResolvedModel[]; terrain: TerrainSampler | null; warnings: string[] }
export interface ResolveOptions {
  /** Without a document terrain, creates a flat stage so roads and yards of the composers can be seen. */
  stage?: boolean;
}
const MAX_DEPTH = 10;

export function transformTerrainEdit(t: Transform, e: TerrainEdit): TerrainEdit {
  const p2 = ([x, z]: [number, number]): [number, number] => { const p = applyTransform(t, [x, 0, z]); return [p[0], p[2]]; };
  switch (e.type) {
    case 'flatten': return { ...e, area: transformShape(t, e.area), ...(e.height === undefined ? {} : { height: e.height * t.scale + t.position[1] }) };
    case 'pads': return { ...e, pads: e.pads.map((p) => { const [x, z] = p2([p.x, p.z]); return { ...p, x, z, width: p.width * t.scale, depth: p.depth * t.scale, rotation: (p.rotation ?? 0) + t.rotation, ...(p.height === undefined ? {} : { height: p.height * t.scale + t.position[1] }) }; }) };
    case 'raise': case 'paint': return { ...e, area: transformShape(t, e.area) };
    case 'hollow': return { ...e, area: transformShape(t, e.area), floor: e.floor * t.scale + t.position[1], ceiling: e.ceiling * t.scale + t.position[1] };
    case 'path': case 'river': return { ...e, points: e.points.map(p2), width: e.width * t.scale };
    case 'cave': {
      const o = e.origin ?? { x: 0, z: 0 }, [x, z] = p2([o.x, o.z]), size = (v: number | number[]): number | number[] => (typeof v === 'number' ? v * t.scale : v.map((n) => n * t.scale));
      return { ...e, points: e.points.map((p) => applyTransform(t, p)), radius: size(e.radius), height: size(e.height), origin: { x, z, rotation: (o.rotation ?? 0) + t.rotation, scale: (o.scale ?? 1) * t.scale } };
    }
    case 'tunnel': return { ...e, points: e.points.map((p) => applyTransform(t, p)), radius: e.radius * t.scale };
  }
}

/** Runs a composer. `ground` is the terrain in world metres. */
export function composeNode(node: SceneNode, world: Transform, ground: TerrainSampler | null, warnings: string[] = []): Composition {
  const def = getGenerator(node.asset!);
  if (def.kind !== 'composer') throw new Error(`"${def.id}" is a model, not a composer`);
  const r = resolveGeneratorParams(def, node.params);
  warnings.push(...r.warnings.map((w) => `${node.id} (${def.id}): ${w}`));
  const to = (x: number, z: number): [number, number] => { const p = applyTransform(world, [x, 0, z]); return [p[0], p[2]]; };
  const ctx: ComposeContext = {
    seed: r.seed, rng: new Rng(hashString(`${def.id}:${r.seed}`)), footprintOf,
    ground: ground && {
      waterLevel: ground.waterLevel === null ? null : (ground.waterLevel - world.position[1]) / world.scale,
      height: (x, z) => (ground.height(...to(x, z)) - world.position[1]) / world.scale,
      isWater: (x, z) => ground.isWater(...to(x, z)), slope: (x, z) => ground.slope(...to(x, z)),
      biome: (x, z) => ground.biome(...to(x, z)), texture: (x, z) => ground.texture(...to(x, z)), inBounds: (x, z) => ground.inBounds(...to(x, z)),
    },
  };
  const composition = def.compose(r.values, ctx);
  // plants of the wilderness already chose their spots
  return ground && isTerrain(ground) && def.id !== 'wilderness' ? settle(composition, world, ground) : composition;
}

const stable = (v: unknown): string => JSON.stringify(v, (_k, x: unknown) =>
  x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x);

/** Short drapes are written out; a carpet has a thousand heights, so two hashes stand for it. */
const drapeKey = (d: Drape): string => { const s = d.heights.join(','); return `~${s.length < 200 ? s : `${hashString(s)}.${hashString(`${s}#`)}.${s.length}`}`; };

interface Flat { node: SceneNode; path: string; parent: Flat | null; children: Flat[]; edits: TerrainEdit[]; /** Frame a composer worked in: its heights are relative to it. */ frame?: Transform }

/** Turns a document into a flat list of placed models plus the final terrain. Pure: the document is not changed. */
export function resolveScene(doc: WorldDocument, options: ResolveOptions = {}): ResolvedScene {
  const warnings: string[] = [], edits: TerrainEdit[] = [], pads: Pad[] = [];
  const base = doc.terrain ? createTerrain(doc.terrain) : null;
  const local = (n: SceneNode, parent: Transform, ground: TerrainSampler | null): Transform => {
    const t = combineTransform(parent, { position: n.position, rotation: n.rotation ?? 0, scale: n.scale ?? 1 });
    if (n.snap && ground) t.position[1] = ground.height(t.position[0], t.position[2]) + n.position[1] * parent.scale;
    return t;
  };
  // pass 1: expand composers and gather terrain edits, over the unedited terrain
  const expand = (n: SceneNode, parentT: Transform, parent: Flat | null, depth: number): Flat => {
    const path = parent ? `${parent.path}/${n.id}` : n.id, flat: Flat = { node: n, path, parent, children: [], edits: [] };
    if (depth > MAX_DEPTH) { warnings.push(`${path}: nesting deeper than ${MAX_DEPTH}, ignored`); return flat; }
    const t = local(n, parentT, base);
    let children = n.children ?? [], terrain = n.terrain ?? [];
    if (!n.children && n.asset) {
      try {
        if (getGenerator(n.asset).kind === 'composer') { const c = composeNode(n, t, base, warnings); flat.frame = t; children = c.nodes; terrain = [...(c.terrain ?? []), ...terrain]; }
      } catch (e) { warnings.push(`${path}: ${(e as Error).message}`); }
    }
    edits.push(...terrain.map((e) => transformTerrainEdit(t, e)));
    if (base) pads.push(...padsOf(n, t, base));
    flat.children = children.map((c) => expand(c, t, flat, depth + 1));
    return flat;
  };
  const roots = doc.nodes.map((n) => expand(n, IDENTITY, null, 0));
  // the ground is finished last, from the position of the buildings
  if (pads.length) edits.push({ type: 'pads', pads });

  let spec: TerrainSpec | null = doc.terrain ? { ...doc.terrain, edits: [...(doc.terrain.edits ?? []), ...edits] } : null;
  if (!spec && options.stage && !doc.nodes.every(standsAlone)) spec = { preset: 'flat', seed: doc.seed, size: stageSize(doc), edits };
  const terrain = spec ? createTerrain(spec) : null;

  // pass 2: final heights
  const models: ResolvedModel[] = [], bases = new Map<string, number>();
  const place = (f: Flat, parentT: Transform, inherited: string[]): void => {
    const n = f.node, t = f.frame && base ? { ...f.frame, position: [...f.frame.position] as Vec3 } : local(n, parentT, terrain), tags = [...inherited, ...(n.tags ?? [])];
    const base0 = n.on === undefined ? undefined : bases.get(f.parent ? `${f.parent.path}/${n.on}` : n.on);
    if (base0 !== undefined) t.position[1] = base0 + n.position[1] * parentT.scale;
    for (const c of f.children) place(c, t, tags);
    if (n.children) return;
    try {
      if (n.blueprint) {
        const bp = doc.blueprints?.[n.blueprint];
        if (!bp) throw new Error(`blueprint "${n.blueprint}" does not exist in the document`);
        const seed = typeof n.params?.seed === 'number' ? n.params.seed : 1;
        models.push({ path: f.path, key: `bp:${n.blueprint}:${seed}:${hashString(stable(bp))}${n.edits?.length ? stable(n.edits) : ''}`, transform: t, seed, edits: n.edits ?? [], tags, blueprint: () => bp });
      } else if (n.asset) {
        const def = getGenerator(n.asset);
        if (def.kind === 'composer') return;
        const r = resolveGeneratorParams(def, n.params);
        // a ready-made pond is for dry land: where the site met a real lake, the lake takes its place
        if (def.id === 'pond' && n.snap && terrain?.isWater(t.position[0], t.position[2])) return;
        let drape: Drape | null = null;
        if (n.snap && terrain && def.followsGround === 'area') {
          const f = def.footprint(r.values), c = carpetOver(terrain, t, f.width, f.depth, pads);
          if (!c) return;
          drape = c.drape; t.position[1] = c.y + n.position[1] * parentT.scale;
        } else if (n.snap && terrain && def.followsGround) { const d = drapeOver(terrain, t, def.footprint(r.values).width); drape = d.drape; t.position[1] = d.y + n.position[1] * parentT.scale; }
        else if (n.snap && terrain) t.position[1] = seatHeight(terrain, t, def.id, def.category, () => def.footprint(r.values)) + n.position[1] * parentT.scale;
        bases.set(f.path, t.position[1]);
        warnings.push(...r.warnings.map((w) => `${f.path} (${def.id}): ${w}`));
        models.push({
          path: f.path, asset: def.id, key: `${def.id}:${r.seed}:${stable(r.values)}${n.edits?.length ? stable(n.edits) : ''}${drape ? drapeKey(drape) : ''}`,
          transform: t, seed: r.seed, edits: n.edits ?? [], tags,
          blueprint: () => { const bp = def.build(r.values, { seed: r.seed, rng: new Rng(hashString(`${def.id}:${r.seed}`)) }); return drape ? { ...bp, drape } : bp; },
        });
      }
    } catch (e) { warnings.push(`${f.path}: ${(e as Error).message}`); }
  };
  for (const r of roots) place(r, IDENTITY, []);
  return { models, terrain, warnings: [...new Set(warnings)] };
}

/** World map dioramas bring their own base. */
const standsAlone = (n: SceneNode): boolean => !!n.asset && hasGenerator(n.asset) && getGenerator(n.asset).category === 'worldmap';

/** Square stage that fits the top-level nodes, centred on the origin. */
function stageSize(doc: WorldDocument): [number, number] {
  let hx = 4, hz = 4;
  for (const n of doc.nodes) {
    const f = n.asset ? safeFootprint(n.asset, n.params) : null, s = n.scale ?? 1;
    const w = ((f?.width ?? 4) / 2) * s, d = ((f?.depth ?? 4) / 2) * s;
    for (const [cx, cz] of [[w, d], [-w, d]] as const) {
      const [x, z] = rotate2(cx, cz, n.rotation ?? 0);
      hx = Math.max(hx, Math.abs(n.position[0]) + Math.abs(x) + 2); hz = Math.max(hz, Math.abs(n.position[2]) + Math.abs(z) + 2);
    }
    for (const c of n.children ?? []) { hx = Math.max(hx, Math.abs(n.position[0]) + Math.abs(c.position[0]) + 6); hz = Math.max(hz, Math.abs(n.position[2]) + Math.abs(c.position[2]) + 6); }
  }
  return [Math.ceil(hx) * 2, Math.ceil(hz) * 2];
}
function safeFootprint(asset: string, params?: Record<string, JsonValue>): ReturnType<typeof footprintOf> {
  try { return footprintOf(asset, params); } catch { return null; }
}
