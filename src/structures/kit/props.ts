import type { TextureRef } from '../../core/types.js';
import type { BuildingKit } from './building.js';

/** Small baked details for yards and terraces, in the part `details`. `x`, `z` = centre, `y` = ground. */
export function crate(k: BuildingKit, x: number, y: number, z: number, size = 8, tex: TextureRef = 'oak_boards'): void {
  const h = size >> 1, b = k.b.part('details');
  b.box([x - h, y, z - h], [x + h, y + size, z + h], 'oak_beam').box([x - h + 1, y + 1, z - h], [x + h - 1, y + size - 1, z + h], tex).box([x - h, y + 1, z - h + 1], [x + h, y + size - 1, z + h - 1], tex);
}
export function barrel(k: BuildingKit, x: number, y: number, z: number, height = 9, fill?: TextureRef): void {
  const b = k.b.part('details');
  b.cylinder([x, y, z], height, 3.4, 'oak_boards').cylinder([x, y + 1, z], 1, 3.7, 'dark_iron').cylinder([x, y + height - 2, z], 1, 3.7, 'dark_iron');
  if (fill) b.cylinder([x, y + height - 1, z], 1, 2.5, fill);
}
export function sack(k: BuildingKit, x: number, y: number, z: number, tex: TextureRef = 'canvas'): void {
  k.b.part('details').ellipsoid([x, y + 3, z], [3.2, 3.8, 2.8], tex).box([x, y + 6, z], [x + 1, y + 8, z + 1], 'hay');
}
/** Open crate full of goods, for shop fronts. */
export function goods(k: BuildingKit, x: number, y: number, z: number, colors: readonly TextureRef[]): void {
  const b = k.b.part('details');
  b.box([x - 5, y, z - 4], [x + 5, y + 6, z + 4], 'oak_boards').box([x - 4, y + 5, z - 3], [x + 4, y + 6, z + 3], '#4A3220');
  colors.forEach((c, i) => b.box([x - 4 + (i % 2) * 4, y + 5, z - 3 + Math.floor(i / 2) * 3], [x - 1 + (i % 2) * 4, y + 7 + (i % 2), z - 1 + Math.floor(i / 2) * 3], c));
}
/** Outdoor table with two benches along x. */
export function terraceTable(k: BuildingKit, x: number, y: number, z: number, length = 16): void {
  const h = length >> 1, b = k.b.part('details');
  b.box([x - h, y + 6, z - 3], [x + h, y + 7, z + 4], 'oak_planks');
  for (const dx of [-h + 2, h - 3]) b.box([x + dx, y, z - 1], [x + dx + 1, y + 6, z + 2], 'oak_beam');
  for (const dz of [-7, 6]) { b.box([x - h, y + 3, z + dz], [x + h, y + 4, z + dz + 2], 'oak_planks'); for (const dx of [-h + 1, h - 2]) b.box([x + dx, y, z + dz], [x + dx + 1, y + 3, z + dz + 2], 'oak_beam'); }
  b.box([x - 4, y + 7, z], [x - 2, y + 9, z + 2], 'oak_boards').box([x + 3, y + 7, z - 1], [x + 5, y + 9, z + 1], 'oak_boards');
  k.b.anchor(`seat-${x}-${z}`, 'seat', [x, y + 4, z + 7], 180);
}
export function hayBale(k: BuildingKit, x: number, y: number, z: number): void {
  k.b.part('details').box([x - 5, y, z - 3], [x + 5, y + 6, z + 3], 'hay').box([x - 3, y, z - 3], [x - 2, y + 6, z + 3], '#8A6A34').box([x + 2, y, z - 3], [x + 3, y + 6, z + 3], '#8A6A34');
}
export function anvil(k: BuildingKit, x: number, y: number, z: number): void {
  k.b.part('details').cylinder([x, y, z], 5, 3, 'oak_bark').box([x - 2, y + 5, z - 1], [x + 2, y + 6, z + 2], 'dark_iron').box([x - 1, y + 6, z], [x + 1, y + 8, z + 1], 'dark_iron').box([x - 4, y + 8, z - 1], [x + 4, y + 10, z + 2], 'dark_iron').box([x - 6, y + 9, z], [x - 4, y + 10, z + 1], 'dark_iron');
}
