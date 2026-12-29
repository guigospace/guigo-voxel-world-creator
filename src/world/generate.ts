import { footprintOf, getGenerator, hasGenerator, resolveGeneratorParams } from '../core/registry.js';
import { rotate2, roundedArea } from '../core/math.js';
import { Rng } from '../core/rng.js';
import type { Footprint, JsonValue, SceneNode, TerrainEdit, TerrainSpec, Vec2, WorldDocument } from '../core/types.js';
import { createTerrain, listTerrainPresets, type Terrain } from '../terrain/index.js';
import { findCaves } from './caves.js';
import { placeName } from './names.js';
import { NavGrid } from './nav-grid.js';
import { normalizeOptions, type GenerateWorldOptions, type NormalizedOptions, type PlaceRequest } from './options.js';
import { RoadPlanner, type RoadPlan } from './roads.js';
import { SITE_RULES, STYLE_BY_BIOME } from './site-rules.js';
import { faceTowards, findSite, siteExtent, survey, type Site } from './sites.js';

const SETTLEMENTS = new Set(['village', 'town', 'city', 'fortress', 'harbor']);
/** Settlements follow the gate order of `src/settlements`: +Z, -Z, +X, -X. Everything else has one entrance at +Z. */
function gatesOf(asset: string, values: Record<string, unknown>, f: Footprint): Site['gates'] {
  const count = ['village', 'town', 'city'].includes(asset) && typeof values.gates === 'number' ? (values.layout === 'organic' ? Math.min(2, values.gates) : values.gates) : 1, blocked = values.waterside;
  const all = [{ x: 0, z: f.depth / 2, rotation: 0, side: 'front' }, { x: 0, z: -f.depth / 2, rotation: 180, side: 'back' }, { x: f.width / 2, z: 0, rotation: 90, side: 'right' }, { x: -f.width / 2, z: 0, rotation: 270, side: 'left' }];
  return all.slice(0, Math.max(1, count)).filter((g, i) => i === 0 || g.side !== blocked).map(({ x, z, rotation }) => ({ x, z, rotation }));
}

class WorldPlanner {
  readonly rng: Rng;
  readonly warnings: string[] = [];
  readonly sites: Site[] = [];
  private readonly names = new Set<string>();
  private readonly counts = new Map<string, number>();
  constructor(readonly o: NormalizedOptions, readonly grid: NavGrid) { this.rng = new Rng(o.seed).fork('world'); }

  /** Params with seed, local style and a size that fits the map. */
  private prepare(req: PlaceRequest, settlement: boolean, biome: string): Record<string, JsonValue> {
    const def = getGenerator(req.id), params: Record<string, JsonValue> = { ...(req.params ?? {}) }, schema = def.params as Record<string, { type: string; options?: string[] }>;
    if (params.seed === undefined) params.seed = this.rng.childSeed();
    const style = STYLE_BY_BIOME[biome];
    if (settlement && style && params.style === undefined && params.preset === undefined && schema.style?.options?.includes(style)) params.style = style;
    const f = footprintOf(req.id, params)!, limit = Math.min(...this.o.size) * 0.5;
    for (const side of ['width', 'depth'] as const) if (settlement && schema[side] && params[side] === undefined && f[side] > limit) params[side] = Math.round(limit);
    return params;
  }
  place(req: PlaceRequest, expected: number, forceSettlement = false): boolean {
    const { grid, rng } = this, settlement = forceSettlement || SETTLEMENTS.has(req.id), field = grid.terrain.columns.field;
    if (!hasGenerator(req.id)) { this.warnings.push(`"${req.id}" skipped: generator not registered`); return false; }
    const n = (this.counts.get(req.id) ?? 0) + 1, fixed = req.x !== undefined && req.z !== undefined;
    let params = this.prepare(req, settlement, fixed ? field.biome(req.x!, req.z!, 5) : ''), f = footprintOf(req.id, params)!;
    const search = (size: Footprint): ReturnType<typeof findSite> => findSite(grid, this.sites, { asset: req.id, footprint: size, settlement, first: settlement && !this.sites.length, expected, ...(req.rotation === undefined ? {} : { rotation: req.rotation }) }, rng.fork(`site:${req.id}:${n}`));
    let found = fixed ? null : search(f);
    if (!fixed && (!found || found.survey.relief > 9) && settlement && req.params?.width === undefined && req.params?.depth === undefined && 'width' in getGenerator(req.id).params) {
      // no room or too steep: try a smaller version of the settlement
      const smaller = { width: Math.round(f.width * 0.72), depth: Math.round(f.depth * 0.72) };
      const small = footprintOf(req.id, { ...params, ...smaller })!, other = search(small);
      if (other && (!found || other.survey.relief < found.survey.relief - 2)) { found = other; f = small; params = { ...params, ...smaller }; }
      if (found && f === small) req = { ...req, params: { ...(req.params ?? {}), width: Math.round(f.width), depth: Math.round(f.depth) } };
    }
    if (fixed) { const [w, d] = siteExtent({ width: f.width, depth: f.depth, rotation: req.rotation ?? 0 }); found = { x: req.x!, z: req.z!, rotation: req.rotation ?? 0, survey: survey(grid, req.x!, req.z!, w, d) }; }
    if (!found) { this.warnings.push(`"${req.id}" skipped: no free place of ${Math.round(f.width)} x ${Math.round(f.depth)} m found (use a larger or drier map)`); return false; }
    if (!fixed && settlement) { params = this.prepare({ ...req, params: { ...(req.params ?? {}), seed: params.seed! } }, settlement, field.biome(found.x, found.z, found.survey.level)); f = footprintOf(req.id, params)!; }
    const def = getGenerator(req.id), r = resolveGeneratorParams(def, params), name = req.name ?? (settlement ? placeName(rng, this.names) : undefined);
    this.warnings.push(...r.warnings.map((w) => `${req.id}: ${w}`));
    this.counts.set(req.id, n);
    this.sites.push({
      id: `${req.id}-${n}`, asset: req.id, ...(name ? { name } : {}), params, x: found.x, z: found.z, rotation: found.rotation, width: f.width, depth: f.depth, settlement,
      relief: found.survey.relief, wet: found.survey.wet, level: found.survey.level, gates: gatesOf(req.id, r.values, f),
    });
    return true;
  }
  /** Chooses POIs that suit the biomes of the map, avoiding repetition. */
  choosePois(count: number): PlaceRequest[] {
    const rng = this.rng.fork('pois'), { grid } = this, biomes = new Map<string, number>();
    for (let k = 0; k < 200; k++) { const i = rng.int(0, grid.height.length - 1); if (!grid.wet[i]) { const b = grid.terrain.columns.field.biome(grid.x(i), grid.z(i), grid.height[i]!); biomes.set(b, (biomes.get(b) ?? 0) + 1 / 200); } }
    const water = grid.wet.reduce((s, w) => s + w, 0) / grid.wet.length, times = new Map<string, number>(), out: PlaceRequest[] = [];
    const pool = Object.entries(SITE_RULES).filter(([id, r]) => {
      const f = r.chance && hasGenerator(id) ? footprintOf(id) : null;
      return f && Math.max(f.width, f.depth) < Math.min(...this.o.size) * 0.4 && (!r.shore || water > 0.05) && (!r.biomes || r.biomes.reduce((s, b) => s + (biomes.get(b) ?? 0), 0) > 0.08);
    });
    while (pool.length && out.length < count) {
      const id = rng.weighted(pool.map(([p, r]) => [p, r.chance! * 0.15 ** (times.get(p) ?? 0)] as const));
      times.set(id, (times.get(id) ?? 0) + 1); out.push({ id });
    }
    return out;
  }
  /** Turns entrances towards the rest of the world. */
  orient(fixed: Set<string>): void {
    const { sites, grid } = this;
    for (const s of sites) {
      if (fixed.has(s.id) || SITE_RULES[s.asset]?.shore) continue;
      const others = sites.filter((q) => q !== s).sort((p, q) => Math.hypot(p.x - s.x, p.z - s.z) - Math.hypot(q.x - s.x, q.z - s.z)), near = others.find((q) => q.settlement) ?? others[0];
      s.rotation = faceTowards(grid, s.x, s.z, s.width, s.depth, s.rotation, near ? [near.x, near.z] : [0, 0]);
    }
  }
}

/** Softens the relief of a site into a rounded, gentle place. Buildings get their own level pads when the scene is resolved. */
function siteEdit(s: Site, terrain: Terrain): TerrainEdit | null {
  const rule = SITE_RULES[s.asset] ?? {};
  if (rule.hillside || rule.shore || s.wet > 0.004 || s.relief > 20) return null;
  const v = terrain.voxelSize, height = Math.max(Math.round(s.level / v) * v, terrain.waterLevel === null ? -Infinity : terrain.waterLevel + 2 * v);
  return { type: 'flatten', area: roundedArea(s.x, s.z, s.width + 4, s.depth + 4, s.rotation, s.x * 7 + s.z * 3 + 1000), height, falloff: 'auto', keep: s.asset === 'fortress' ? 0 : 0.4 };
}

/**
 * Creates a complete world document from a few plain JSON options: terrain, settlements and points of interest on suitable sites,
 * roads with bridges between their entrances, and vegetation everywhere else. The result is ordinary editable data: move or remove nodes,
 * change params, or edit `doc.terrain.edits` afterwards. What could not be placed is explained in `doc.meta.generator.warnings`.
 *
 * @example generateWorld({ seed: 7 })                                   // green hills, a village, POIs, roads
 * @example generateWorld({ size: 400, terrain: "coast", settlements: { town: 1, harbor: 1 }, pois: 6, nature: 1.3 })
 * @example generateWorld({ size: [300, 200], terrain: { preset: "desert", params: { mesas: 0.6 } },
 *   settlements: [{ id: "village", params: { preset: "desert" }, x: 0, z: 0 }], pois: ["oasis", "ruins"], roads: { texture: "gravel" } })
 */
export function generateWorld(options: GenerateWorldOptions = {}): WorldDocument {
  const o = normalizeOptions(options), preset = listTerrainPresets().find((p) => p.id === o.terrain.preset), params = { ...o.terrain.params }, warnings: string[] = [];
  if (!preset) throw new Error(`Unknown terrain preset "${o.terrain.preset}". Available: ${listTerrainPresets().map((p) => p.id).join(', ')}`);
  if (o.rivers !== null) { if ('rivers' in preset.params) params.rivers = o.rivers; else if (o.rivers > 0) warnings.push(`terrain "${preset.id}" has no natural rivers; add a "river" edit instead`); }
  const spec: TerrainSpec = { preset: o.terrain.preset, seed: o.seed, size: o.size, ...(o.terrain.voxelSize ? { voxelSize: o.terrain.voxelSize } : {}), params, edits: o.terrain.edits };
  const terrain = createTerrain(spec), plan = new WorldPlanner(o, new NavGrid(terrain, ...o.size));
  warnings.push(...terrain.warnings);

  const fixed = new Set<string>(), poiCount = typeof o.pois === 'number' ? o.pois : o.pois.length, expected = o.settlements.length + poiCount;
  const place = (r: PlaceRequest, settlement: boolean): void => { if (plan.place(r, expected, settlement) && r.rotation !== undefined) fixed.add(plan.sites[plan.sites.length - 1]!.id); };
  // places with a fixed position reserve their ground first
  const pois = typeof o.pois === 'number' ? plan.choosePois(o.pois) : o.pois, queue = [...o.settlements.map((r) => ({ r, s: true })), ...pois.map((r) => ({ r, s: false }))];
  for (const { r, s } of [...queue.filter((q) => q.r.x !== undefined), ...queue.filter((q) => q.r.x === undefined)]) place(r, s);
  plan.orient(fixed);

  const levels = plan.sites.map((s) => siteEdit(s, terrain)).filter((e): e is TerrainEdit => e !== null), edits = [...(o.terrain.edits ?? []), ...levels];
  let roads: RoadPlan = { edits: [], bridges: [], lines: [], warnings: [] };
  if (o.roads && plan.sites.length) roads = new RoadPlanner(new NavGrid(createTerrain({ ...spec, edits }), ...o.size), plan.sites, o.roads).build(plan.sites);

  const nodes: SceneNode[] = plan.sites.map((s) => ({ id: s.id, ...(s.name ? { name: s.name } : {}), asset: s.asset, params: s.params, position: [s.x, 0, s.z], rotation: s.rotation, snap: true, tags: [s.settlement ? 'settlement' : 'poi'] }));
  nodes.push(...roads.bridges);
  // the caves come last: they need the final ground, and roads and buildings stay out of their mouths
  const caves = o.caves.count ? findCaves(new NavGrid(createTerrain({ ...spec, edits: [...edits, ...roads.edits] }), ...o.size), plan.sites, roads.lines, o.caves.count, o.caves.params, plan.rng.fork('caves')) : [];
  if (o.caves.asked && caves.length < o.caves.count) warnings.push(`${caves.length} of ${o.caves.count} caves placed: not enough steep hillsides (use the terrain "mountains" or a larger map)`);
  nodes.push(...caves);
  if (o.nature) nodes.push(wildernessNode(o, plan, roads, caves));
  return {
    format: 'guigo-voxel-world', version: 1, name: o.name, seed: o.seed, terrain: { ...spec, edits: [...edits, ...roads.edits] }, nodes, ...(o.backdrop ? { backdrop: o.backdrop } : {}), ...(o.weather ? { weather: o.weather } : {}),
    meta: { generator: { options: JSON.parse(JSON.stringify(options)) as JsonValue, warnings: [...warnings, ...plan.warnings, ...roads.warnings] } },
  };
}

function wildernessNode(o: NormalizedOptions, plan: WorldPlanner, roads: RoadPlan, caves: readonly SceneNode[]): SceneNode {
  const [w, d] = o.size, round = (v: number): number => Math.round(v * 10) / 10;
  const avoid: JsonValue[] = [
    ...plan.sites.map((s) => ({ x: s.x, z: s.z, width: s.width + 3, depth: s.depth + 3, rotation: s.rotation })),
    // the mouth and the cut that leads to it
    ...caves.map((n) => { const [x, z] = rotate2(0, -2, n.rotation ?? 0); return { x: round(n.position[0] + x), z: round(n.position[2] + z), width: 9, depth: 15, rotation: n.rotation ?? 0 }; }),
    ...roads.lines.map((l) => ({ points: l.points.filter((_: Vec2, i: number) => i % 2 === 0 || i === l.points.length - 1), width: round(l.width + 1.6) })),
  ];
  return { id: 'wilderness', asset: 'wilderness', position: [0, 0, 0], params: { width: Math.min(2000, w - 2), depth: Math.min(2000, d - 2), limit: Math.round(Math.min(12_000, Math.max(200, (w * d) / 22))), seed: plan.rng.fork('nature').childSeed(), ...o.nature, avoid: [...avoid, ...(Array.isArray(o.nature?.avoid) ? o.nature.avoid : [])] } };
}
