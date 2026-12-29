import type { BlueprintBuilder } from '../../core/builder.js';
import { hash2, type Rng } from '../../core/rng.js';
import type { TextureParam, TextureRef, Vec2, Vec3, EnumParam } from '../../core/types.js';

/** Voxel edge of the miniatures in metres. */
export const MINI = 0.2;

export const colorParam: TextureParam = { type: 'texture', default: '#C8402F', description: 'Colour of the owner: banners and main roofs' };
export const styleParam: EnumParam<'temperate' | 'desert' | 'snow'> = { type: 'enum', default: 'temperate', options: ['temperate', 'desert', 'snow'], description: 'Materials that match the land around it' };
export type MiniStyle = 'temperate' | 'desert' | 'snow';

export interface Palette { wall: string; stone: string; ground: string; roofs: string[] }
export const PALETTES: Record<MiniStyle, Palette> = {
  temperate: { wall: 'map_house', stone: 'map_wall_stone', ground: 'map_paving', roofs: ['map_roof_red', 'map_roof_red', 'map_timber', 'map_roof_blue'] },
  desert: { wall: 'map_wall_sand', stone: 'map_wall_sand', ground: 'map_beach', roofs: ['map_house', 'map_wall_sand', 'map_roof_red'] },
  snow: { wall: 'map_timber', stone: 'map_wall_stone', ground: 'map_snow', roofs: ['map_snow', 'map_snow', 'map_roof_blue'] },
};

/** Octagon with straight sides `r` voxels from the centre. */
export const octagon = (r: number): Vec2[] => {
  const c = Math.round(r * 0.45);
  return [[-c, -r], [c, -r], [r, -c], [r, c], [c, r], [-c, r], [-r, c], [-r, -c]];
};

/** Toy house: corner (x, z), size, wall height. Desert houses have flat roofs. */
export function house(b: BlueprintBuilder, x: number, y: number, z: number, w: number, d: number, h: number, wall: TextureRef, roof: TextureRef, flat = false): void {
  b.box([x, y, z], [x + w, y + h, z + d], wall);
  if (flat) b.box([x, y + h, z], [x + w, y + h + 1, z + d], roof).box([x + 1, y + h, z + 1], [x + w - 1, y + h + 1, z + d - 1], 'map_paving');
  else b.roof('gable', [x, z], [x + w, z + d], y + h, Math.max(2, Math.ceil(Math.min(w, d) / 2)), roof, { gableTex: wall });
  b.box([x + (w >> 1), y, z + d - 1], [x + (w >> 1) + 1, y + 2, z + d], 'map_window');
}

/** Square tower centred on (x, z) with battlements, or a steep roof when `roof` is given. `r` = half width in voxels. */
export function tower(b: BlueprintBuilder, x: number, y: number, z: number, r: number, h: number, stone: TextureRef, roof?: TextureRef, extra: { mirror?: 'x' | 'z' | 'xz' } = {}): void {
  b.box([x - r, y, z - r], [x + r, y + h, z + r], stone, extra);
  if (roof) b.box([x - r - 1, y + h - 1, z - r - 1], [x + r + 1, y + h, z + r + 1], stone, extra).roof('pyramid', [x - r - 1, z - r - 1], [x + r + 1, z + r + 1], y + h, r * 2 + 3, roof, extra);
  else b.cells([[x - r, y + h, z - r], [x + r - 1, y + h, z - r], [x - r, y + h, z + r - 1], [x + r - 1, y + h, z + r - 1]], stone, extra);
}

/** Pole with a cloth flag flying to +X. */
export function flag(b: BlueprintBuilder, x: number, y: number, z: number, h: number, color: TextureRef, size = 3): void {
  b.box([x, y, z], [x + 1, y + h, z + 1], 'map_window').box([x + 1, y + h - 2, z], [x + 1 + size, y + h, z + 1], color);
}

/** Battlements on the edge of an octagonal wall. */
export function crenels(r: number, y: number): Vec3[] {
  const out: Vec3[] = [], c = Math.round(r * 0.45);
  for (let i = -c; i < c; i += 2) out.push([i, y, r - 1], [i, y, -r], [r - 1, y, i], [-r, y, i]);
  return out;
}

export interface Lot { x: number; z: number; w: number; d: number }
/** Fills a disc with house lots, leaving what `blocked` says free. */
export function lots(rng: Rng, radius: number, wanted: number, blocked: (x0: number, z0: number, x1: number, z1: number) => boolean, gap = 1, min = 4, max = 5): Lot[] {
  const out: Lot[] = [];
  for (let tries = 0; tries < wanted * 60 && out.length < wanted; tries++) {
    const w = rng.int(min, max), d = rng.int(min, max), x = rng.int(-radius, radius - w), z = rng.int(-radius, radius - d);
    if (Math.max(Math.hypot(x, z), Math.hypot(x + w, z), Math.hypot(x, z + d), Math.hypot(x + w, z + d)) > radius || blocked(x, z, x + w, z + d)) continue;
    if (out.some((o) => x < o.x + o.w + gap && x + w + gap > o.x && z < o.z + o.d + gap && z + d + gap > o.z)) continue;
    out.push({ x, z, w, d });
  }
  return out;
}
export const overlaps = (a: [number, number, number, number], b: [number, number, number, number]): boolean => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/** Irregular rounded outline: the same `seed` keeps its ridges, so stacked layers line up. */
export function outline(cx: number, cz: number, radius: number, seed: number, rough: number, corners = 10): Vec2[] {
  return Array.from({ length: corners }, (_, i): Vec2 => {
    const a = ((i + hash2(i, 3, seed) * 0.5) / corners) * Math.PI * 2, r = Math.max(0.8, radius * (1 - rough + rough * 2 * hash2(i, 7, seed)));
    // + 0 turns -0 into 0, which JSON cannot keep
    return [Math.round((cx + Math.sin(a) * r) * 10) / 10 + 0, Math.round((cz + Math.cos(a) * r) * 10) / 10 + 0];
  });
}
