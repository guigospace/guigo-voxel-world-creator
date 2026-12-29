import { Box3, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Ray, Vector3, type Group, type Intersection, type Raycaster } from 'three';
import type { ResolvedModel } from '../scene/index.js';
import type { ModelGeometry } from './geometry-store.js';

export interface PickResult {
  /** Path of the node, or null when the terrain was hit. */
  path: string | null;
  kind: 'model' | 'ground' | 'water';
  /** World coordinates. */
  point: Vector3; normal: Vector3; distance: number;
}
export interface Pickable { model: ResolvedModel; geometry: ModelGeometry; visible: boolean }

const UP = new Vector3(0, 1, 0), proxy = new Mesh(undefined, new MeshBasicMaterial());
proxy.matrixAutoUpdate = false;

/** Matrix of a model relative to the group of the view. */
export function modelMatrix(m: ResolvedModel, out = new Matrix4()): Matrix4 {
  const t = m.transform;
  return out.compose(new Vector3(...t.position), new Quaternion().setFromAxisAngle(UP, (t.rotation * Math.PI) / 180), new Vector3(t.scale, t.scale, t.scale));
}
/**
 * Closest hit. Models are tested one by one with the full geometry (instanced meshes hold only what the camera sees, in
 * an order of their own), after a cheap box test.
 */
export function pick(raycaster: Raycaster, group: Group, models: Iterable<Pickable>, terrain: Group, water: boolean): PickResult | null {
  group.updateWorldMatrix(true, true);
  let best: PickResult | null = null;
  const take = (hit: Intersection | undefined, path: string | null, kind: PickResult['kind']): void => {
    if (!hit || (best && hit.distance >= best.distance)) return;
    best = { path, kind, point: hit.point.clone(), distance: hit.distance, normal: hit.face!.normal.clone().transformDirection(hit.object.matrixWorld) };
  };
  if (terrain.visible) for (const h of raycaster.intersectObjects(terrain.children, false)) {
    const kind = h.object.userData.terrain as 'ground' | 'water';
    if (kind === 'water' && !water) continue;
    take(h, null, kind); break;
  }
  const local = new Ray(), inverse = new Matrix4(), entry = new Vector3(), world = new Matrix4();
  for (const p of models) {
    const geometry = p.geometry.levels.get(1)!, box = geometry.boundingBox;
    if (!p.visible || !box || box.isEmpty()) continue;
    world.multiplyMatrices(group.matrixWorld, modelMatrix(p.model));
    local.copy(raycaster.ray).applyMatrix4(inverse.copy(world).invert());
    if (!local.intersectBox(box, entry)) continue;
    if (best && entry.applyMatrix4(world).distanceTo(raycaster.ray.origin) > (best as PickResult).distance && !box.containsPoint(local.origin)) continue;
    proxy.geometry = geometry; proxy.matrixWorld.copy(world);
    const hits: Intersection[] = [];
    proxy.raycast(raycaster, hits);
    hits.sort((a, b) => a.distance - b.distance);
    take(hits[0], p.model.path, 'model');
  }
  return best;
}
/** Box around the given models, relative to the group. */
export function boundsOf(models: Iterable<Pickable>): Box3 {
  const out = new Box3(), box = new Box3(), m = new Matrix4();
  for (const p of models) { const b = p.geometry.levels.get(1)!.boundingBox; if (b && !b.isEmpty()) out.union(box.copy(b).applyMatrix4(modelMatrix(p.model, m))); }
  return out;
}
