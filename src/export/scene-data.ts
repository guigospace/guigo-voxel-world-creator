import { compileBlueprint } from '../core/compile.js';
import { isSoftAsset, solidBlueprint } from '../collision/solid.js';
import { applyTransform, rotate2 } from '../core/math.js';
import { resolveScene, type ResolvedModel } from '../scene/index.js';
import type { TerrainSampler, Vec2, Vec3, WorldDocument } from '../core/types.js';
import { worldAnchors, type AnchorPoint } from './anchors.js';
import { collisionBoxes, withoutParts, type ColliderOptions, type CollisionBox } from './colliders.js';

export interface SceneDataOptions extends ColliderOptions {
  /** Adds the walkability grid. `cell` in metres (default 1); `maxSlope` in metres of rise per metre (default 1). */
  grid?: boolean | { cell?: number; maxSlope?: number };
  /** Parts without collision, by name (default "door" and "doors": treated as open). */
  ignoreParts?: string[];
}
export interface SceneDataModel { path: string; asset?: string; tags: string[]; position: Vec3; rotation: number; scale: number; /** Key of `colliders`. */ collider: string }
export interface SceneDataAnchor extends AnchorPoint { path: string }
/** Row by row (z), then x: index = iz * width + ix. The centre of a cell is origin + (i + 0.5) * cell. */
export interface WalkGrid { cell: number; width: number; depth: number; origin: Vec2; heights: number[]; /** 1 = a person can stand there. */ walkable: number[] }
export interface SceneData {
  format: 'guigo-scene-data'; version: 1; name: string; waterLevel: number | null;
  /** Metres. */
  size: Vec2 | null;
  models: SceneDataModel[];
  /** Boxes in the local space of the models: apply scale, then rotation around Y (degrees), then position. */
  colliders: Record<string, CollisionBox[]>;
  anchors: SceneDataAnchor[];
  grid?: WalkGrid;
  warnings: string[];
}

/** Plain JSON for game logic: placements, collision boxes, anchors in world space and an optional walk grid. */
export function sceneData(doc: WorldDocument, options: SceneDataOptions = {}): SceneData {
  const scene = resolveScene(doc), ignore = options.ignoreParts ?? ['door', 'doors'], warnings = [...scene.warnings];
  const colliders: Record<string, CollisionBox[]> = {}, ids = new Map<string, string | null>(), models: SceneDataModel[] = [], anchors: SceneDataAnchor[] = [];
  const blueprints = new Map<string, ReturnType<ResolvedModel['blueprint']>>();
  for (const m of scene.models) {
    let id = ids.get(m.key);
    if (id === undefined) {
      try {
        const bp = m.blueprint(), base = m.asset ?? 'model';
        const boxes = isSoftAsset(m.asset) ? [] : collisionBoxes(compileBlueprint(withoutParts(solidBlueprint(bp), ignore), { seed: m.seed, edits: m.edits }), bp.voxelSize, options);
        let n = 1; while (`${base}-${n}` in colliders) n++;
        id = `${base}-${n}`; colliders[id] = boxes; blueprints.set(m.key, bp);
      } catch (e) { warnings.push(`${m.path}: ${(e as Error).message}`); id = null; }
      ids.set(m.key, id);
    }
    if (!id) continue;
    models.push({ path: m.path, ...(m.asset ? { asset: m.asset } : {}), tags: m.tags, position: [...m.transform.position], rotation: m.transform.rotation, scale: m.transform.scale, collider: id });
    anchors.push(...worldAnchors(m, blueprints.get(m.key)!).map((a) => ({ path: m.path, ...a })));
  }
  const data: SceneData = {
    format: 'guigo-scene-data', version: 1, name: doc.name, waterLevel: scene.terrain?.waterLevel ?? null,
    size: scene.terrain ? [...scene.terrain.spec.size] : null, models, colliders, anchors, warnings,
  };
  if (options.grid) data.grid = walkGrid(data, scene.terrain, options.grid === true ? {} : options.grid);
  return data;
}

const STEP = 0.45, HEAD = 1.8;
function walkGrid(data: SceneData, terrain: TerrainSampler | null, options: { cell?: number; maxSlope?: number }): WalkGrid {
  const cell = options.cell ?? 1, maxSlope = options.maxSlope ?? 1;
  if (!(cell > 0)) throw new Error('grid.cell must be greater than 0');
  let half: Vec2 = data.size ? [data.size[0] / 2, data.size[1] / 2] : [4, 4];
  if (!data.size) for (const m of data.models) half = [Math.max(half[0], Math.abs(m.position[0]) + 8), Math.max(half[1], Math.abs(m.position[2]) + 8)];
  const width = Math.ceil((half[0] * 2) / cell), depth = Math.ceil((half[1] * 2) / cell), origin: Vec2 = [-half[0], -half[1]];
  if (width * depth > 4_000_000) throw new Error(`Walk grid of ${width} x ${depth} cells is too large; use a bigger cell`);
  const heights: number[] = [], walkable: number[] = [];
  for (let iz = 0; iz < depth; iz++) for (let ix = 0; ix < width; ix++) {
    const x = origin[0] + (ix + 0.5) * cell, z = origin[1] + (iz + 0.5) * cell;
    heights.push(terrain ? Math.round(terrain.height(x, z) * 100) / 100 : 0);
    walkable.push(!terrain || (!terrain.isWater(x, z) && terrain.slope(x, z) <= maxSlope) ? 1 : 0);
  }
  for (const m of data.models) for (const b of data.colliders[m.collider]!) block({ cell, width, depth, origin, heights, walkable }, m, b);
  return { cell, width, depth, origin, heights, walkable };
}
/** Marks the cells whose centre is inside a box that a person cannot step over or pass under. */
function block(g: WalkGrid, m: SceneDataModel, b: CollisionBox): void {
  const xs: number[] = [], zs: number[] = [], y0 = m.position[1] + b.min[1] * m.scale, y1 = m.position[1] + b.max[1] * m.scale;
  for (const x of [b.min[0], b.max[0]]) for (const z of [b.min[2], b.max[2]]) { const p = applyTransform(m, [x, 0, z]); xs.push(p[0]); zs.push(p[2]); }
  const at = (v: number, o: number): number => Math.floor((v - o) / g.cell);
  // boxes thinner than a cell still block the cells they cross
  const pad = g.cell / 2 / m.scale;
  for (let iz = Math.max(0, at(Math.min(...zs), g.origin[1])); iz <= Math.min(g.depth - 1, at(Math.max(...zs), g.origin[1])); iz++)
    for (let ix = Math.max(0, at(Math.min(...xs), g.origin[0])); ix <= Math.min(g.width - 1, at(Math.max(...xs), g.origin[0])); ix++) {
      const i = iz * g.width + ix, ground = g.heights[i]!;
      if (!g.walkable[i] || y1 <= ground + STEP || y0 >= ground + HEAD) continue;
      const [lx, lz] = rotate2(g.origin[0] + (ix + 0.5) * g.cell - m.position[0], g.origin[1] + (iz + 0.5) * g.cell - m.position[2], -m.rotation);
      const px = Math.max(0, pad - (b.max[0] - b.min[0]) / 2), pz = Math.max(0, pad - (b.max[2] - b.min[2]) / 2), x = lx / m.scale, z = lz / m.scale;
      if (x >= b.min[0] - px && x <= b.max[0] + px && z >= b.min[2] - pz && z <= b.max[2] + pz) g.walkable[i] = 0;
    }
}
