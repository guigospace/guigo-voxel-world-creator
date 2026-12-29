import type { BlueprintBuilder } from '../core/builder.js';
import type { Rng } from '../core/rng.js';
import type { TextureParam, TextureRef, Vec3 } from '../core/types.js';
import './textures.js';

/** Edge of every furniture voxel, in metres. */
export const VOXEL = 0.05;
export const vox = (metres: number): number => Math.max(1, Math.round(metres / VOXEL));
/** Half size in voxels; furniture spans [-half, half). */
export const half = (metres: number): number => Math.max(1, Math.round(metres / 2 / VOXEL));

const use = (tex: TextureRef): Exclude<TextureRef, string> => (typeof tex === 'string' ? { id: tex } : tex);
/** Same texture, darker (< 1) or lighter (> 1). */
export const shade = (tex: TextureRef, k: number): TextureRef => ({ ...use(tex), shade: (use(tex).shade ?? 1) * k });
/** Same texture projected from above: table tops, seats, shelves. */
export const flat = (tex: TextureRef): TextureRef => ({ ...use(tex), mapping: 'top' });

export const woodParam = (value: TextureRef = 'polished_oak'): TextureParam & { default: TextureRef } => ({
  type: 'texture', default: value, description: 'Wood texture: polished_oak, polished_walnut, polished_pine, polished_mahogany, worn_wood, painted_white, painted_blue, painted_green or any other',
});
export const clothParam = (value: TextureRef = 'cloth_red', what = 'Fabric'): TextureParam & { default: TextureRef } => ({
  type: 'texture', default: value, description: `${what} texture, for example cloth_red, cloth_blue, cloth_green, cloth_purple, leather`,
});

export const IRON = '#4A4F58';
export const STEEL = '#A9B0BA';
export const GOLD = '#E0B03A';
export const WAX = '#EFE6CF';
export const FLAME = '#FFC94D';
export const FLAME_TIP = '#FFF0B0';
const BOOKS = ['#8A2E2E', '#2E4F7E', '#3B6B3F', '#9A7430', '#5B3A78', '#4A3628', '#B0583A', '#2F6B6B', '#C9BC98'];
const POTS = ['#B5673F', '#C98A55', '#8C9AA6', '#DCD3C0', '#6E7F5C', '#4F6E8C'];
const POTIONS = ['#D8433B', '#4FA3E0', '#58C06B', '#B46BE0', '#E8B23C'];

/** Four square legs at the corners of [-w, w) x [-d, d). */
export function legs(b: BlueprintBuilder, w: number, d: number, height: number, tex: TextureRef, thick = 1): void {
  b.box([w - thick, 0, d - thick], [w, height, d], tex, { mirror: 'xz' });
}
/** Framed panel painted flush on the front layer `z`, for doors and drawers. */
export function panel(b: BlueprintBuilder, x0: number, y0: number, x1: number, y1: number, z: number, frame: TextureRef, face: TextureRef): void {
  b.box([x0, y0, z], [x1, y1, z + 1], frame);
  if (x1 - x0 > 2 && y1 - y0 > 2) b.box([x0 + 1, y0 + 1, z], [x1 - 1, y1 - 1, z + 1], face);
}
/** Drawer: framed panel plus a knob one voxel in front. */
export function drawer(b: BlueprintBuilder, x0: number, y0: number, x1: number, y1: number, z: number, frame: TextureRef, face: TextureRef, knob: TextureRef = GOLD): void {
  panel(b, x0, y0, x1, y1, z, frame, face);
  const y = Math.floor((y0 + y1 - 1) / 2), c = (x0 + x1) / 2;
  b.box([Math.floor(c - 0.5), y, z + 1], [Math.ceil(c + 0.5), y + 1, z + 2], knob);
}
/** Soft block: the vertical edges of its upper layer are trimmed. */
export function cushion(b: BlueprintBuilder, from: Vec3, to: Vec3, tex: TextureRef): void {
  b.box(from, to, tex);
  if (to[0] - from[0] < 5 || to[2] - from[2] < 5) return;
  for (const x of [from[0], to[0] - 1]) for (const z of [from[2], to[2] - 1]) b.carve([x, to[1] - 1, z], [x + 1, to[1], z + 1]);
}
/** Row of books on a shelf, spines towards +Z. Leaves random gaps when `fill` < 1. */
export function books(b: BlueprintBuilder, rng: Rng, x0: number, x1: number, y: number, z: number, maxHeight: number, fill = 1): void {
  let x = x0;
  while (x < x1) {
    const w = Math.min(x1 - x, rng.chance(0.35) ? 2 : 1);
    if (rng.chance(fill)) {
      const h = Math.max(2, maxHeight - rng.int(0, 2)), color = rng.pick(BOOKS), deep = rng.int(3, 4);
      b.box([x, y, z - deep], [x + w, y + h, z], color);
      if (h > 4 && rng.chance(0.4)) b.box([x, y + h - 2, z - 1], [x + w, y + h - 1, z], GOLD);
    }
    x += w;
  }
}
export type Trinket = 'pottery' | 'food' | 'potions' | 'books' | 'tools' | 'mixed';
/** Small object standing at (x, y, z) inside a 4 x h x 4 space. */
export function trinket(b: BlueprintBuilder, rng: Rng, x: number, y: number, z: number, h: number, kind: Trinket): void {
  const k = kind === 'mixed' ? rng.pick(['pottery', 'food', 'potions', 'books', 'tools'] as const) : kind;
  if (k === 'pottery') {
    const c = rng.pick(POTS), t = Math.min(h, rng.int(3, 5));
    b.box([x, y, z], [x + 3, y + t - 1, z + 3], c).box([x + 1, y + t - 1, z + 1], [x + 2, y + t, z + 2], shadeHex(c));
  } else if (k === 'potions') {
    b.box([x, y, z], [x + 2, y + 2, z + 2], rng.pick(POTIONS), { glow: true }).box([x, y + 2, z], [x + 1, y + Math.min(h, 4), z + 1], '#CFE3E8');
    if (rng.chance(0.6)) b.box([x + 3, y, z + 1], [x + 4, y + Math.min(h, 3), z + 2], rng.pick(POTIONS), { glow: true });
  } else if (k === 'books') {
    const c = rng.shuffle(BOOKS);
    for (let i = 0; i < Math.min(3, h); i++) b.box([x + (i % 2), y + i, z], [x + 4 - (i === 2 ? 1 : 0), y + i + 1, z + 3], c[i]!);
  } else if (k === 'tools') {
    b.box([x, y, z], [x + 4, y + 2, z + 3], '#7A5230').box([x + 1, y + 2, z + 1], [x + 2, y + Math.min(h, 5), z + 2], '#A47A48').box([x + 3, y + 2, z + 1], [x + 4, y + Math.min(h, 4), z + 2], STEEL);
  } else {
    const style = rng.int(0, 3);
    if (style === 0) b.box([x, y, z], [x + 4, y + 2, z + 3], '#C98F4A').box([x + 1, y + 2, z], [x + 3, y + 3, z + 3], '#D9A45E'); // bread
    else if (style === 1) { b.box([x, y, z], [x + 4, y + 1, z + 3], '#8A5F37'); b.cells([[x, y + 1, z], [x + 1, y + 1, z + 2], [x + 2, y + 1, z + 1], [x + 3, y + 1, z + 2]], '#C23B30').cells([[x + 1, y + 1, z + 1], [x + 3, y + 1, z]], '#8FB34A'); } // fruit
    else if (style === 2) b.box([x, y, z], [x + 3, y + 2, z + 3], '#E7C65A').carve([x + 2, y + 1, z + 2], [x + 3, y + 2, z + 3]); // cheese
    else b.box([x, y, z], [x + 3, y + Math.min(h, 4), z + 3], '#D8CBA8').box([x, y + 1, z], [x + 3, y + 2, z + 3], '#8A6A4A'); // jar
  }
}
const shadeHex = (hex: string): TextureRef => ({ id: hex, shade: 0.6 });
/** Candle of `height` voxels (flame excluded). */
export function candleStick(b: BlueprintBuilder, x: number, y: number, z: number, height: number): void {
  b.box([x, y, z], [x + 1, y + height, z + 1], WAX);
  b.cells([[x, y + height, z]], FLAME, { glow: true }).cells([[x, y + height + 1, z]], FLAME_TIP, { glow: true });
}
/** Pile of burning logs, about 12 x 7 x 6 voxels, centred on x = 0. */
export function logFire(b: BlueprintBuilder, y: number, z: number, lit: boolean): void {
  b.cylinder([-6, y + 1, z + 1], 12, 1, 'oak_bark', { axis: 'x' }).cylinder([-6, y + 1, z + 4], 12, 1, 'oak_bark', { axis: 'x' }).cylinder([-4, y + 3, z + 2], 9, 1, 'oak_bark', { axis: 'x' });
  if (!lit) return;
  b.box([-5, y, z], [5, y + 1, z + 6], 'ember', { mode: 'fill' });
  b.cylinder([-3, y + 2, z + 3], 6, 2, '#F2661F', { radiusTop: 0.5, glow: true }).cylinder([2, y + 2, z + 3], 7, 2, '#F2661F', { radiusTop: 0.5, glow: true });
  b.cylinder([-3, y + 2, z + 4], 4, 1, FLAME, { glow: true }).cylinder([2, y + 2, z + 4], 5, 1, FLAME, { glow: true }).cylinder([0, y + 3, z + 4], 6, 1, FLAME_TIP, { radiusTop: 0.5, glow: true });
}
