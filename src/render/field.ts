/** Geometry of the fields of grass. */
import { Float32BufferAttribute, type BufferGeometry } from 'three';
import type { VoxelGrid } from '../core/grid.js';

/** Vertices know how high they are on their own blade, so the wind moves tips and never feet. */
export function fieldGeometry(grid: VoxelGrid, size: number): BufferGeometry {
  const geo = grid.geometry(size), feet = new Map<number, number>(), key = (x: number, z: number): number => (x + 4096) * 8192 + z + 4096;
  grid.each((x, y, z) => { const k = key(x, z), f = feet.get(k); if (f === undefined || y < f) feet.set(k, y); });
  const p = geo.getAttribute('position'), n = geo.getAttribute('normal'), sway = new Float32Array(p?.count ?? 0);
  // four vertices per quad, all of the same blade
  for (let i = 0; i < sway.length; i += 4) {
    const cx = (p.getX(i) + p.getX(i + 2)) / 2 / size - n.getX(i) * 0.5, cz = (p.getZ(i) + p.getZ(i + 2)) / 2 / size - n.getZ(i) * 0.5, foot = (feet.get(key(Math.floor(cx), Math.floor(cz))) ?? 0) * size;
    for (let k = 0; k < 4; k++) sway[i + k] = Math.max(0, p.getY(i + k) - foot);
  }
  geo.setAttribute('sway', new Float32BufferAttribute(sway, 1));
  return geo;
}
