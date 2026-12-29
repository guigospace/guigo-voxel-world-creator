/** Draws the country beyond the edge of the map. Nobody can walk there. */
import { Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import type { BackdropSpec } from '../core/types.js';
import type { Terrain } from '../terrain/index.js';
import { buildBackdrop, type BackdropData, type BackdropInstances } from '../world/backdrop.js';
import { surfaceMaterials, weathered } from './surface.js';
import { createWaterMaterial } from './water.js';

export type BackdropOptions = BackdropSpec;
const UP = new Vector3(0, 1, 0);

function copies({ asset, voxelSize, geometry, items }: BackdropInstances): InstancedMesh {
  const mesh = new InstancedMesh(geometry, surfaceMaterials(voxelSize, asset !== 'rock'), items.length), m = new Matrix4(), q = new Quaternion(), tone = new Color();
  items.forEach((it, i) => {
    mesh.setMatrixAt(i, m.compose(new Vector3(...it.position), q.setFromAxisAngle(UP, (it.rotation * Math.PI) / 180), new Vector3().setScalar(it.scale)));
    mesh.setColorAt(i, tone.setScalar(it.tone));
  });
  mesh.computeBoundingSphere(); mesh.name = `backdrop/${asset}`;
  return mesh;
}
/**
 * Scenery around a terrain, only to be looked at: it has no collision and cannot be picked. `WorldView` draws it when the
 * document has `backdrop`. Use fog that ends before `distance`.
 */
export function createBackdrop(terrain: Terrain, options: BackdropOptions = {}, data: BackdropData = buildBackdrop(terrain, options)): Group {
  const group = new Group(), land = weathered(new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })), sea = createWaterMaterial(terrain.voxelSize);
  group.name = 'backdrop';
  // the same water as the map, so the surface goes on without a seam
  group.userData.setTime = sea.setTime;
  const add = (g: BufferGeometry, m: Material, name: string): Mesh => { const mesh = new Mesh(g, m); mesh.name = `backdrop/${name}`; group.add(mesh); return mesh; };
  for (const g of data.land) add(g, land, 'land').receiveShadow = true;
  for (const g of data.water) add(g, sea.material, 'water');
  for (const i of data.instances) group.add(copies(i));
  return group;
}
/** Frees what `createBackdrop` made. */
export function disposeBackdrop(group: Group): void {
  group.removeFromParent();
  for (const o of group.children) if (o instanceof Mesh) { o.geometry.dispose(); if (o instanceof InstancedMesh) o.dispose(); else (o.material as MeshStandardMaterial).dispose(); }
  group.clear();
}
