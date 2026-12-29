import type { EnumParam, TextureRef } from '../core/types.js';

/** Architectural families: every fortress piece of one style matches the others. */
export const FORTRESS_STYLES = ['castle', 'dark', 'desert', 'nordic', 'elven', 'ruined'] as const;
export type FortressStyleId = (typeof FORTRESS_STYLES)[number];

export interface FortressStyle {
  wall: TextureRef;
  /** Upper part of the walls when it differs from the lower one (timber over stone). */
  upper: TextureRef;
  /** Battered foot of the walls. */
  base: TextureRef;
  /** String courses, corbels, arch rings. */
  trim: TextureRef;
  floor: TextureRef;
  roof: TextureRef;
  timber: TextureRef;
  boards: TextureRef;
  metal: TextureRef;
  cloth: TextureRef;
  /** Emblems, finials. */
  accent: TextureRef;
  /** Seen inside arrow slits. */
  slit: TextureRef;
  window: TextureRef;
  /** Merlon silhouette: voxels removed from each side, one entry per layer above the parapet. */
  merlon: readonly number[];
  towerShape: 'round' | 'square' | 'octagon';
  towerTop: 'battlement' | 'cone' | 'dome';
  /** Cone height relative to its radius. */
  roofRise: number;
  /** Ground colour of yards and streets. */
  yard: TextureRef;
  street: TextureRef;
  /** 0 intact, 1 collapsed. */
  decay: number;
}

// one object for `wall` and `upper`: they are compared by identity
const DARK_BRICKS: TextureRef = { id: 'dark_stone_bricks', scale: 2 };
const STYLES: Record<FortressStyleId, FortressStyle> = {
  castle: {
    wall: 'castle_stone', upper: 'castle_stone', base: { id: 'castle_stone', shade: 0.84 }, trim: 'limestone', floor: 'flagstone',
    roof: 'blue_roof_tiles', timber: 'dark_oak_beam', boards: 'oak_planks', metal: 'dark_iron', cloth: 'cloth_red', accent: 'gold',
    slit: '#1B1A1E', window: 'window_lit', merlon: [0, 0, 0, 0], towerShape: 'round', towerTop: 'battlement', roofRise: 2.1,
    yard: 'dirt_path', street: 'cobbled_street', decay: 0,
  },
  dark: {
    wall: DARK_BRICKS, upper: DARK_BRICKS, base: { id: 'dark_stone', shade: 0.72 }, trim: { id: 'obsidian', shade: 1.15, scale: 2 }, floor: 'dark_stone',
    roof: { id: 'slate_roof', shade: 0.72 }, timber: 'dark_oak_beam', boards: 'dark_oak_planks', metal: 'dark_iron', cloth: 'cloth_purple', accent: 'bone',
    slit: 'ember', window: 'ember', merlon: [0, 0, 0, 1, 1, 2, 2], towerShape: 'octagon', towerTop: 'cone', roofRise: 3,
    yard: 'ash', street: 'dark_stone', decay: 0,
  },
  desert: {
    wall: 'sandstone', upper: 'sandstone', base: { id: 'sandstone', shade: 0.86 }, trim: 'limestone', floor: { id: 'sandstone', mapping: 'top' },
    roof: 'copper', timber: 'oak_beam', boards: 'oak_planks', metal: 'bronze', cloth: 'cloth_blue', accent: 'gold',
    slit: '#2B2018', window: 'window_lit', merlon: [0, 0, 1, 1, 2], towerShape: 'square', towerTop: 'battlement', roofRise: 1.2,
    yard: 'sand', street: 'dirt_path', decay: 0,
  },
  nordic: {
    wall: 'cobblestone', upper: 'log_wall', base: { id: 'cobblestone', shade: 0.85 }, trim: 'dark_oak_beam', floor: 'oak_floor',
    roof: 'wood_shingles', timber: 'dark_oak_beam', boards: 'pine_planks', metal: 'iron', cloth: 'cloth_red', accent: 'bone',
    slit: '#1A1512', window: 'window_lit', merlon: [0, 0, 0, 1, 2], towerShape: 'square', towerTop: 'cone', roofRise: 2.2,
    yard: 'dirt_path', street: 'gravel', decay: 0,
  },
  elven: {
    wall: 'limestone', upper: 'limestone', base: 'marble', trim: 'marble', floor: 'marble',
    roof: 'green_roof_tiles', timber: 'birch_planks', boards: 'birch_planks', metal: 'gold', cloth: 'cloth_green', accent: 'gold',
    slit: '#33464A', window: 'crystal_blue', merlon: [0, 0, 0, 1, 1, 2], towerShape: 'round', towerTop: 'cone', roofRise: 3.4,
    yard: 'grass', street: 'paving_stone', decay: 0,
  },
  ruined: {
    wall: 'mossy_stone_bricks', upper: 'mossy_stone_bricks', base: 'mossy_cobblestone', trim: 'stone', floor: { id: 'mossy_cobblestone', mapping: 'top' },
    roof: 'slate_roof', timber: 'dead_wood', boards: 'old_planks', metal: 'rusty_iron', cloth: { id: 'cloth_red', shade: 0.65 }, accent: 'rusty_iron',
    slit: '#1B1A1E', window: '#1B1A1E', merlon: [0, 0, 0, 0], towerShape: 'round', towerTop: 'battlement', roofRise: 2,
    yard: 'forest_floor', street: 'gravel', decay: 0.7,
  },
};
export const fortressStyle = (id: string): FortressStyle => STYLES[id as FortressStyleId] ?? STYLES.castle;

/** Shared `style` param of the module. */
export const styleParam = (def: FortressStyleId = 'castle'): EnumParam<FortressStyleId> => ({
  type: 'enum', default: def, options: FORTRESS_STYLES,
  description: 'Family of materials and silhouettes: castle (grey medieval), dark (evil citadel), desert (sandstone), nordic (stone and logs), elven (white and slender), ruined (mossy, broken)',
});

/** Same texture with another brightness. */
export const shaded = (ref: TextureRef, shade: number): TextureRef =>
  (typeof ref === 'string' ? { id: ref, shade } : { ...ref, shade: (ref.shade ?? 1) * shade });

/** Bigger pattern: fewer triangles on surfaces seen from afar or from inside. */
export const scaled = (ref: TextureRef, scale: number): TextureRef =>
  (typeof ref === 'string' ? { id: ref, scale } : { ...ref, scale: (ref.scale ?? 1) * scale });
/** Same texture laid on the ground (planks and tiles run straight on floors). */
export const flat = (ref: TextureRef): TextureRef => (typeof ref === 'string' ? { id: ref, mapping: 'top' } : { ...ref, mapping: 'top' });
