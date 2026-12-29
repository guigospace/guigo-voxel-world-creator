import type { BufferGeometry } from 'three';
import { compileGrid, lightBlueprint } from '../core/compile.js';
import { resolveScene, type ResolvedModel } from '../scene/index.js';
import { buildTerrainMeshes } from '../terrain/index.js';
import { isTerrain } from '../terrain/sampler.js';
import { buildBackdrop } from '../world/backdrop.js';
import type { Blueprint, WorldDocument } from '../core/types.js';
import { localAnchors } from './anchors.js';
import { GLBWriter, type GLBPrimitive } from './glb-writer.js';

export interface ExportGLBOptions {
  /** Writes a brightness variation of ± this value per voxel (try 0.04). Every voxel face becomes separate: much larger files. Models only. */
  bakeNoise?: number;
  /** Anchors (doors, seats, spawns...) as empty nodes with `extras.kind`, children of their model. */
  anchors?: boolean;
  /** Include terrain and water (default true). */
  terrain?: boolean;
  /** Without a document terrain, adds a flat stage that shows roads and yards. */
  stage?: boolean;
  /** Joins blocks of 2 or 4 voxels: lighter, less detailed models. */
  reduce?: 1 | 2 | 4;
  /** Include the country around the map, when the document has one (default false: it is large). */
  backdrop?: boolean;
  /** `full` writes every blade of the grass fields. The default is a lighter version of them: files are about half the size. */
  grass?: 'light' | 'full';
  /** Receives problems found (unknown assets, adjusted params...). */
  onWarning?: (message: string) => void;
}
const GENERATOR = 'guigo-voxel-world-creator';
interface Materials { lit: number; glow: number; water: number; glass: number }

function materials(w: GLBWriter): Materials {
  const pbr = { metallicFactor: 0, roughnessFactor: 0.9 };
  return {
    lit: w.material({ name: 'voxel', pbrMetallicRoughness: pbr }),
    glow: w.material({ name: 'voxel-glow', pbrMetallicRoughness: pbr, extensions: { KHR_materials_unlit: {} } }),
    glass: w.material({ name: 'glass', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.1, baseColorFactor: [1, 1, 1, 0.35] }, alphaMode: 'BLEND' }),
    water: w.material({ name: 'water', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.25, baseColorFactor: [1, 1, 1, 0.72] }, alphaMode: 'BLEND', doubleSided: true }),
  };
}
/** Writes an engine geometry (position, normal, color, groups 0 lit / 1 glow), all with one material when `only` is given. */
function primitivesOf(w: GLBWriter, g: BufferGeometry, m: Materials, only?: number): GLBPrimitive[] {
  const index = g.getIndex(), position = g.getAttribute('position');
  if (!position?.count || !index?.count) return [];
  const color = g.getAttribute('color'), rgba = new Uint16Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    for (let c = 0; c < 3; c++) rgba[i * 4 + c] = Math.round(Math.min(1, Math.max(0, color.getComponent(i, c))) * 65535);
    rgba[i * 4 + 3] = 65535;
  }
  const attributes = {
    POSITION: w.accessor(new Float32Array(position.array), 'VEC3', { target: 34962, bounds: true }),
    NORMAL: w.accessor(new Float32Array(g.getAttribute('normal').array), 'VEC3', { target: 34962 }),
    COLOR_0: w.accessor(rgba, 'VEC4', { target: 34962, normalized: true }),
  };
  const groups = g.groups.length ? g.groups : [{ start: 0, count: index.count, materialIndex: 0 }], primitives: GLBPrimitive[] = [];
  for (const { start, count, materialIndex } of groups) {
    if (!count) continue;
    // 65535 itself is reserved (primitive restart)
    const slice = Array.prototype.slice.call(index.array, start, Math.min(index.count, start + count)) as number[];
    const data = position.count > 65535 ? new Uint32Array(slice) : new Uint16Array(slice);
    primitives.push({ attributes, indices: w.accessor(data, 'SCALAR', { target: 34963 }), material: only !== undefined ? only : materialIndex === 1 ? m.glow : m.lit });
  }
  return primitives;
}
const yaw = (degrees: number): number[] => { const a = (degrees * Math.PI) / 360; return [0, Math.sin(a), 0, Math.cos(a)]; };

/**
 * Whole document as one GLB. Models that repeat share the same mesh; each node is named with its path and
 * carries `extras: { path, asset, tags }`. Works in the browser and in Node.
 */
export function exportGLB(doc: WorldDocument, options: ExportGLBOptions = {}): Uint8Array {
  const scene = resolveScene(doc, { stage: options.stage ?? false }), w = new GLBWriter(), m = materials(w), nodes: number[] = [];
  const warn = options.onWarning ?? ((): void => {});
  scene.warnings.forEach(warn);
  if (scene.terrain && options.terrain !== false) {
    const children: number[] = [];
    buildTerrainMeshes(scene.terrain).forEach((t, i) => {
      const name = `${t.kind}-${i + 1}`, shapes = primitivesOf(w, t.geometry, m, t.kind === 'water' ? m.water : undefined);
      t.geometry.dispose();
      if (shapes.length) children.push(w.node({ name: `terrain/${name}`, mesh: w.mesh(name, shapes), translation: [...t.position] }));
    });
    if (children.length) nodes.push(w.node({ name: 'terrain', children }));
  }
  if (options.backdrop && doc.backdrop && scene.terrain && isTerrain(scene.terrain)) {
    const data = buildBackdrop(scene.terrain, doc.backdrop), children: number[] = [];
    const part = (name: string, g: BufferGeometry, only?: number): void => { const shapes = primitivesOf(w, g, m, only); g.dispose(); if (shapes.length) children.push(w.node({ name: `backdrop/${name}`, mesh: w.mesh(name, shapes) })); };
    data.land.forEach((g, i) => part(`land-${i + 1}`, g)); data.water.forEach((g, i) => part(`water-${i + 1}`, g, m.water));
    const meshes = new Map<BufferGeometry, number>();
    for (const { asset, geometry, items } of data.instances) {
      let mesh = meshes.get(geometry);
      if (mesh === undefined) { const shapes = primitivesOf(w, geometry, m); if (!shapes.length) continue; meshes.set(geometry, mesh = w.mesh(`backdrop-${asset}`, shapes)); geometry.dispose(); }
      for (const it of items) children.push(w.node({ name: `backdrop/${asset}`, mesh, translation: [...it.position], rotation: yaw(it.rotation), scale: [it.scale, it.scale, it.scale] }));
    }
    nodes.push(w.node({ name: 'backdrop', children }));
  }
  const shared = new Map<string, { mesh: number | null; blueprint: Blueprint } | null>();
  for (const model of scene.models) {
    let entry = shared.get(model.key);
    if (entry === undefined) {
      try { const blueprint = model.blueprint(); entry = { blueprint, mesh: writeModel(w, m, model, blueprint, options) }; } catch (e) { warn(`${model.path}: ${(e as Error).message}`); entry = null; }
      shared.set(model.key, entry);
    }
    if (!entry || entry.mesh === null) continue;
    const { position, rotation, scale } = model.transform;
    const children = options.anchors ? localAnchors(entry.blueprint).map((a) => w.node({ name: `${model.path}#${a.name}`, translation: a.position, rotation: yaw(a.facing), extras: { anchor: a.name, kind: a.kind } })) : [];
    nodes.push(w.node({
      name: model.path, mesh: entry.mesh, translation: [...position], rotation: yaw(rotation), scale: [scale, scale, scale],
      extras: { path: model.path, ...(model.asset ? { asset: model.asset } : {}), ...(model.tags.length ? { tags: model.tags } : {}) }, ...(children.length ? { children } : {}),
    }));
  }
  return w.finish(nodes, { name: doc.name || 'World', generator: GENERATOR, extras: { units: 'metres', front: '+Z' } });
}
function writeModel(w: GLBWriter, m: Materials, model: Pick<ResolvedModel, 'path' | 'seed' | 'edits' | 'asset'>, blueprint: Blueprint, options: ExportGLBOptions): number | null {
  const light = options.grass === 'full' ? blueprint : lightBlueprint(blueprint), f = light === blueprint ? options.reduce ?? 1 : Math.max(2, options.reduce ?? 1);
  const size = blueprint.voxelSize * f, full = compileGrid(light, { seed: model.seed, edits: model.edits }), grid = f > 1 ? full.reduce(f, light === blueprint ? undefined : 0.06) : full;
  const g = options.bakeNoise ? grid.toVoxels().geometry({ size, origin: 'none', bakeNoise: options.bakeNoise }) : grid.geometry(size, { glass: 'skip' });
  const shapes = primitivesOf(w, g, m);
  g.dispose();
  if (!options.bakeNoise && grid.hasGlass) { const panes = grid.geometry(size, { glass: 'only' }); shapes.push(...primitivesOf(w, panes, m, m.glass)); panes.dispose(); }
  return shapes.length ? w.mesh(blueprint.name ?? model.asset ?? model.path, shapes) : null;
}
/** One model as GLB, with the pivot at the origin. */
export function exportBlueprintGLB(blueprint: Blueprint, options: Omit<ExportGLBOptions, 'terrain' | 'stage'> & { seed?: number } = {}): Uint8Array {
  const name = blueprint.name ?? 'model';
  return exportGLB({
    format: 'guigo-voxel-world', version: 1, name, seed: 1, blueprints: { model: blueprint },
    nodes: [{ id: name.replace(/\//g, '-') || 'model', blueprint: 'model', params: { seed: options.seed ?? 1 }, position: [0, 0, 0] }],
  }, options);
}
