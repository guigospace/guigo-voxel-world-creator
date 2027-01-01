import { BufferGeometry, Mesh, type Group, type Vector3 } from 'three';
import type { ResolvedModel } from '../scene/index.js';
import type { BatchLayer, Copy } from './batch-layer.js';
import { Chunks } from './chunks.js';
import type { ModelGeometry } from './geometry-store.js';
import { glassMesh } from './glass.js';
import { lodLevels, type LODOptions } from './lod.js';
import { modelMaterials, motionDepthMaterial } from './motion.js';
import { modelMatrix } from './picking.js';

export interface BatchOptions extends LODOptions { castShadow: boolean; /** Metres per block and metres of full detail, for models drawn in blocks. */ blocks?: { size: number; reach: number } }
const DEG = Math.PI / 180;
/** Furniture is drawn up to this distance in metres: from further away nobody sees it behind the windows. */
export const INTERIOR_REACH = 32;
/** Inside a building, placed there by a composer. */
export const isInterior = (m: ResolvedModel): boolean => m.tags.includes('interior');

/** Every copy of one model: plain meshes when there are few, copies in the shared layer when there are many (`factors`). */
export class ModelBatch {
  readonly meshes: Mesh[] = [];
  private copies: Copy[] = [];
  private readonly chunks: Chunks[] = [];
  constructor(readonly signature: string, readonly geometry: ModelGeometry, readonly models: ResolvedModel[], group: Group, private readonly layer: BatchLayer, factors: readonly number[] | null, o: BatchOptions) {
    if (!factors) { for (const m of models) { const mesh = modelMesh(geometry, m, o.castShadow); if (o.blocks) { mesh.geometry = new BufferGeometry(); this.chunks.push(new Chunks(mesh, geometry, o.blocks.size, o.blocks.reach)); } group.add(mesh); this.meshes.push(mesh); } return; }
    this.copies = models.map((m) => {
      const { scale } = m.transform, inside = isInterior(m), levels = inside ? [{ geometry: geometry.levels.get(1)!, maxDistance: INTERIOR_REACH, shadow: false }] : lodLevels(geometry, factors, scale, o);
      return layer.add(levels.map((l, i) => ({ geometry: l.geometry!, voxelSize: geometry.voxelSize * (inside ? 1 : factors[i]!), end: l.maxDistance ?? Infinity, shadow: l.shadow ?? true })),
        { matrix: modelMatrix(m), scale, windy: isWindy(m), castShadow: o.castShadow, field: geometry.layered, glass: geometry.glass });
    });
  }
  get instanced(): boolean { return this.copies.length > 0; }
  setVisible(index: number, visible: boolean): void { if (this.copies.length) this.layer.setVisible(this.copies[index]!, visible); else this.meshes[index]!.visible = visible; }
  /** Level of detail of each block. `eye` in world metres. */
  update(eye: Vector3): void { for (const c of this.chunks) c.update(eye); }
  dispose(): void { for (const c of this.chunks) c.dispose(); for (const c of this.copies) this.layer.remove(c); for (const m of this.meshes) m.removeFromParent(); this.copies = []; this.meshes.length = 0; }
}
/** Plants that bend. Decided by the model itself: tags are free text and are inherited from groups ("street" is not a tree). */
const WINDY = new Set(['tree', 'bush', 'bamboo', 'grass-tuft', 'flowers', 'fern', 'reeds', 'crop-field']);
const isWindy = (m: ResolvedModel): boolean => (m.asset ? WINDY.has(m.asset) : m.tags.includes('windy'));

/** Plain mesh for one placed model, sharing the geometry. */
export function modelMesh(g: ModelGeometry, model: ResolvedModel, castShadow = true): Mesh {
  const geometry = g.levels.get(1)!, mesh = new Mesh(geometry, modelMaterials(geometry, g.voxelSize)), shadow = motionDepthMaterial(geometry), t = model.transform;
  if (shadow) mesh.customDepthMaterial = shadow;
  if (g.glass) mesh.add(glassMesh(g.glass));
  mesh.name = model.path; mesh.castShadow = castShadow; mesh.receiveShadow = true;
  mesh.position.set(...t.position); mesh.rotation.y = t.rotation * DEG; mesh.scale.setScalar(t.scale);
  mesh.userData = { path: model.path, asset: model.asset, tags: model.tags, anchors: g.anchors };
  return mesh;
}
