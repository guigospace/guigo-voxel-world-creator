import { Group, type Mesh } from 'three';
import { getGenerator } from '../core/registry.js';
import { createWorld } from '../scene/editor.js';
import { resolveScene } from '../scene/index.js';
import type { Blueprint, JsonValue, WorldDocument } from '../core/types.js';
import { GeometryStore } from './geometry-store.js';
import { modelMesh } from './model-batch.js';

export interface ObjectOptions { castShadow?: boolean; /** Share it between calls to reuse equal geometries. Then you free it with `store.clear()`. */ store?: GeometryStore }

function build(doc: WorldDocument, options: ObjectOptions): Mesh[] {
  const store = options.store ?? new GeometryStore(), scene = resolveScene(doc);
  return scene.models.map((m) => { const mesh = modelMesh(store.build(m), m, options.castShadow ?? true); mesh.name = m.path; return mesh; });
}
/**
 * One piece for a game, without a world: a Mesh for models, a Group of meshes for composers (their roads and yards need a
 * WorldView). Stands on y = 0, front at +Z. `userData.anchors` holds doors, seats, lights... in metres.
 */
export function createAssetObject(asset: string, params: Record<string, JsonValue> = {}, options: ObjectOptions = {}): Mesh | Group {
  const composer = getGenerator(asset).kind === 'composer', doc = createWorld({ name: asset });
  doc.nodes.push({ id: asset, asset, params, position: [0, 0, 0] });
  const meshes = build(doc, options);
  if (!composer) return meshes[0]!;
  const group = new Group();
  group.name = asset; group.userData = { asset };
  if (meshes.length) group.add(...meshes);
  return group;
}
/** Mesh of a blueprint. */
export function createBlueprintObject(blueprint: Blueprint, options: ObjectOptions & { seed?: number } = {}): Mesh {
  const doc = createWorld({ name: blueprint.name ?? 'model' });
  doc.blueprints = { model: blueprint };
  doc.nodes.push({ id: 'model', blueprint: 'model', params: { seed: options.seed ?? 1 }, position: [0, 0, 0] });
  const mesh = build(doc, options)[0]!;
  mesh.name = blueprint.name ?? 'model';
  return mesh;
}
