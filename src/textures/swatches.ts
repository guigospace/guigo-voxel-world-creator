import { hasTexture, listTextures } from './registry.js';
import type { Blueprint, WorldDocument } from '../core/types.js';

export interface SwatchOptions { columns?: number; /** Block edge in metres (2.4) */ size?: number; voxelSize?: number; gap?: number }

/** One block of a texture: sides with the `wall` mapping and a lid with the `top` mapping. */
export function swatchBlueprint(id: string, options: Pick<SwatchOptions, 'size' | 'voxelSize'> = {}): Blueprint {
  const s = options.voxelSize ?? 0.1, n = Math.max(4, Math.round((options.size ?? 2.4) / s)), h = Math.floor(n / 2);
  return { name: id, voxelSize: s, parts: [{ name: 'block', ops: [{ op: 'box', from: [-h, 0, -h], to: [n - h, n - 1, n - h], tex: { id, mapping: 'wall' }, hollow: 1 }] }, { name: 'top', ops: [{ op: 'box', from: [-h, n - 1, -h], to: [n - h, n, n - h], tex: { id, mapping: 'top' } }] }] };
}
/** Document with one block per texture in rows (default: all of them), ready for previews and the editor. */
export function textureSwatches(ids: readonly string[] = listTextures().map((t) => t.id), options: SwatchOptions = {}): WorldDocument {
  const columns = options.columns ?? Math.ceil(Math.sqrt(ids.length * 1.6)), step = (options.size ?? 2.4) + (options.gap ?? 0.8), rows = Math.ceil(ids.length / columns);
  const unknown = ids.filter((id) => !hasTexture(id));
  if (unknown.length) throw new Error(`Unknown textures: ${unknown.join(', ')}`);
  const key = (id: string): string => id.replace('#', 'color_');
  return {
    format: 'guigo-voxel-world', version: 1, name: 'Texture samples', seed: 1,
    blueprints: Object.fromEntries(ids.map((id) => [key(id), swatchBlueprint(id, options)])),
    nodes: ids.map((id, i) => ({
      id: `${String(i + 1).padStart(3, '0')}-${key(id)}`, name: id, blueprint: key(id),
      position: [((i % columns) - (columns - 1) / 2) * step, 0, (Math.floor(i / columns) - (rows - 1) / 2) * step],
    })),
    meta: { textures: [...ids], columns },
  };
}
