import '../textures.js';
import type { Rng } from '../../core/rng.js';
import type { TextureRef } from '../../core/types.js';
import type { RoofKind } from './roofs.js';
import type { WindowStyle } from './windows.js';

export const STYLE_IDS = ['timber', 'stone', 'brick', 'log', 'plaster', 'adobe', 'nordic', 'elegant'] as const;
export type StyleId = (typeof STYLE_IDS)[number];
export const STYLE_HELP = 'timber (half-timbered), stone (rustic masonry), brick (town house), log (forest cabin), plaster (mediterranean), adobe (desert, flat roof), nordic (dark boards, steep roof), elegant (white limestone, slate)';

/** Materials and proportions shared by every part of a building. Change any field after `makeStyle`. */
export interface Style {
  id: StyleId;
  /** Ground storey, upper storeys, room side of the walls (keep `inner` plain: it is a large surface). */
  ground: TextureRef; wall: TextureRef; inner: TextureRef;
  foundation: TextureRef;
  /** Posts, beams, barge boards. */
  frame: TextureRef;
  /** What dresses the walls: half-timbering, corner stones, crossed logs, corner boards or nothing. */
  framing: 'timber' | 'quoins' | 'logs' | 'boards' | 'none';
  /** Window and door surrounds. */
  trim: TextureRef;
  shutter: TextureRef | null;
  door: TextureRef;
  floor: TextureRef;
  roof: TextureRef; roofKind: RoofKind;
  /** Rise per voxel of half span (1 = 45 degrees). */
  pitch: number; overhang: number;
  /** Curved lower part of the roof. */
  swept: boolean;
  /** Vertical thickness of the roof in voxels (thatch is thicker). */
  roofThickness: number;
  chimney: TextureRef;
  window: WindowStyle; windowWidth: number; windowHeight: number;
  flowerBoxes: number;
  /** Cloth of awnings and banners. */
  cloth: TextureRef;
}

const tint = (id: string, color: string, shade = 1): TextureRef => ({ id, tint: color, shade });
const PLASTERS: TextureRef[] = [
  'plaster_white', 'plaster_cream', tint('plaster_cream', '#FFE3C4'), tint('plaster_white', '#F3E6C8'), 'plaster_ochre', 'plaster_rose',
  tint('plaster_white', '#DDE6D0'), 'plaster_blue', tint('plaster_white', '#F6D8C0'),
];
const SHUTTERS: TextureRef[] = ['#3F6B4A', '#35597D', '#8C3B30', '#6B4A2B', '#4A7F86', '#B08A3E', '#5A4A6E'];
const DOORS: TextureRef[] = ['oak_boards', 'dark_oak_boards', tint('oak_boards', '#8FB894'), tint('oak_boards', '#C9705A'), tint('oak_boards', '#8DAACB'), tint('oak_boards', '#D9B36A')];
const CLOTHS: TextureRef[] = ['cloth_red', 'cloth_blue', 'cloth_green', 'cloth_yellow', 'cloth_purple'];
const TILE_ROOFS: TextureRef[] = ['red_roof_tiles', 'orange_roof_tiles', 'slate_roof', 'wood_shingles', tint('red_roof_tiles', '#E8C0B0')];

type Maker = (r: Rng) => Partial<Style>;
const MAKERS: Record<StyleId, Maker> = {
  timber: (r) => {
    const dark = r.chance(0.65);
    return {
      ground: r.pick<TextureRef>(['cobblestone', 'stone_bricks', 'PLASTER', 'PLASTER']), wall: 'PLASTER', frame: dark ? 'dark_oak_beam' : 'oak_beam', framing: 'timber', trim: dark ? 'dark_oak_beam' : 'oak_beam',
      roof: r.pick(TILE_ROOFS), pitch: r.range(0.95, 1.25), swept: r.chance(0.6), window: r.pick(['cross', 'lattice']), flowerBoxes: 0.5,
    };
  },
  stone: (r) => ({
    ground: 'cobblestone', wall: r.pick<TextureRef>(['cobblestone', tint('cobblestone', '#FFF0D8'), tint('stone_bricks', '#FFF3E0')]), inner: '#CFC6B4', framing: 'quoins', trim: r.pick(['limestone', 'castle_stone']),
    frame: 'oak_beam', roof: r.pick(['slate_roof', 'thatch', 'wood_shingles', 'green_roof_tiles']), pitch: r.range(0.8, 1.05), window: 'cross', windowWidth: 8, windowHeight: 11, flowerBoxes: 0.35,
  }),
  brick: (r) => ({
    ground: 'red_brick', wall: 'red_brick', ...(r.chance(0.35) ? { ground: 'brown_brick', wall: 'brown_brick' } : {}), framing: 'quoins', trim: r.pick(['limestone', '#E4DDCD']), frame: '#E4DDCD',
    roof: r.pick(['slate_roof', 'blue_roof_tiles', 'brown_brick', 'orange_roof_tiles'].filter((t) => t !== 'brown_brick')), pitch: r.range(0.75, 1), roofKind: r.pick(['gable', 'gable', 'hip']), window: 'sash', windowHeight: 14, flowerBoxes: 0.25,
  }),
  log: (r) => ({
    ground: 'log_wall', wall: 'log_wall', inner: '#A87D4F', framing: 'logs', frame: r.pick(['oak_bark', 'dark_oak_beam']), trim: 'pine_planks', foundation: 'mossy_cobblestone',
    roof: r.pick<TextureRef>(['wood_shingles', 'thatch', tint('wood_shingles', '#C9D6B0'), 'dark_oak_planks']), pitch: r.range(0.7, 0.95), overhang: 6, window: 'cross', windowWidth: 9, windowHeight: 10,
  }),
  plaster: (r) => {
    const w = r.pick(PLASTERS);
    return { ground: w, wall: w, framing: r.pick(['none', 'quoins']), trim: r.pick(['sandstone', 'limestone', '#E9E1CF']), frame: 'oak_beam', roof: r.pick(['orange_roof_tiles', 'red_roof_tiles']), roofKind: r.pick(['gable', 'hip']), pitch: r.range(0.5, 0.65), window: r.pick(['cross', 'arched']), windowHeight: 13, flowerBoxes: 0.6 };
  },
  adobe: (r) => {
    const w = r.pick<TextureRef>(['adobe', 'adobe', tint('adobe', '#FFE6CC'), tint('plaster_cream', '#FFE9CF'), tint('adobe', '#F2C9A8')]);
    return { ground: w, wall: w, inner: '#D8B48C', foundation: 'sandstone', framing: 'none', trim: 'oak_beam', frame: 'oak_beam', roof: tint('adobe', '#F0DCC0'), roofKind: 'flat', overhang: 0, window: 'arched', windowWidth: 7, windowHeight: 10, shutter: r.chance(0.5) ? r.pick(['#3E7C8C', '#4F8F7A', '#8C5A32']) : null, floor: 'floor_terracotta', flowerBoxes: 0 };
  },
  nordic: (r) => ({
    ground: r.pick<TextureRef>(['dark_oak_boards', tint('oak_boards', '#C9A98F'), tint('oak_boards', '#C2554A')]), wall: 'GROUND', inner: '#9C7347', framing: 'boards', frame: r.pick(['pine_planks', '#D9CDB4', 'oak_beam']), trim: 'pine_planks', foundation: 'cobblestone',
    roof: r.pick<TextureRef>(['wood_shingles', 'moss', 'thatch', 'slate_roof']), pitch: r.range(1.35, 1.6), overhang: 6, swept: true, window: 'cross', windowWidth: 8, windowHeight: 10,
  }),
  elegant: (r) => {
    const w = r.pick<TextureRef>(['plaster_white', tint('plaster_blue', '#F4F6FF'), 'plaster_cream', tint('plaster_rose', '#FFF0EA')]);
    return { ground: r.chance(0.6) ? 'limestone' : w, wall: w, inner: '#E6DCC8', framing: 'quoins', trim: '#F1ECE0', frame: '#F1ECE0', foundation: 'limestone', roof: r.pick(['blue_roof_tiles', 'slate_roof', 'green_roof_tiles']), roofKind: 'hip', pitch: r.range(0.85, 1.05), window: 'tall', windowWidth: 10, windowHeight: 17, floor: 'floorboards_dark', shutter: r.chance(0.35) ? r.pick(SHUTTERS) : null, flowerBoxes: 0.2 };
  },
};

/** Materials for a style; the same style with another rng gives other colours and proportions. */
export function makeStyle(id: StyleId, rng: Rng, overrides: Partial<Style> = {}): Style {
  const r = rng.fork(`style/${id}`), plaster = r.pick(PLASTERS);
  const s: Style = {
    id, ground: 'PLASTER', wall: 'PLASTER', inner: '#DDD0B6', foundation: 'stone_bricks', frame: 'oak_beam', framing: 'none', trim: 'oak_beam', shutter: r.chance(0.75) ? r.pick(SHUTTERS) : null,
    door: r.pick(DOORS), floor: r.pick(['floorboards_oak', 'floorboards_dark']), roof: 'red_roof_tiles', roofKind: 'gable', pitch: 1, overhang: 5, swept: false, roofThickness: 3, chimney: r.pick(['cobblestone', 'red_brick', 'stone_bricks']),
    window: 'cross', windowWidth: r.int(4, 5) * 2 - 1, windowHeight: r.int(11, 13), flowerBoxes: 0.3, cloth: r.pick(CLOTHS), ...MAKERS[id](r), ...overrides,
  };
  if (s.ground === 'PLASTER') s.ground = plaster;
  if (s.wall === 'PLASTER') s.wall = plaster;
  if (s.wall === 'GROUND') s.wall = s.ground;
  if (s.roof === 'thatch') { s.roofThickness = 5; s.swept = true; }
  return s;
}
