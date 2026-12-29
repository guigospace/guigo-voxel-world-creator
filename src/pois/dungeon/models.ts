import { defineModel } from '../../core/registry.js';
import type { TextureRef } from '../../core/types.js';
import { BlueprintBuilder } from '../props/prop-builder.js';

export const DUNGEON_STYLES = ['stone', 'crypt', 'cave', 'ice', 'royal'] as const;
export type DungeonStyle = (typeof DUNGEON_STYLES)[number];
const SKIN: Record<DungeonStyle, { wall: TextureRef; trim: TextureRef; floor: TextureRef; edge: TextureRef }> = {
  stone: { wall: 'stone_bricks', trim: 'dark_stone', floor: 'floor_slabs', edge: 'cobblestone' },
  crypt: { wall: 'dark_stone_bricks', trim: 'limestone', floor: 'flagstone', edge: 'mossy_cobblestone' },
  cave: { wall: 'cave_rock', trim: 'dark_oak_beam', floor: 'cave_floor', edge: 'gravel' },
  ice: { wall: 'snowy_stone_bricks', trim: 'ice', floor: { id: 'ice', shade: 0.85 }, edge: 'packed_snow' },
  royal: { wall: 'ashlar_limestone', trim: 'marble', floor: 'checker_marble', edge: 'marble' },
};
const style = { type: 'enum', default: 'stone', options: DUNGEON_STYLES, description: 'Material set' } as const;
const height = { type: 'number', default: 2.7, min: 1, max: 6, description: 'Height in metres' } as const;

export const dungeonFloorModel = defineModel({
  id: 'dungeon-floor', name: 'Dungeon floor', category: 'prop', tags: ['dungeon', 'floor', 'tile'],
  description: 'Thin floor slab (0.1 m) with a worn border for dungeon rooms and corridors. Combine with dungeon-wall on a 2 m grid.',
  params: { width: { type: 'number', default: 4, min: 1, max: 16, description: 'Width in metres' }, depth: { type: 'number', default: 4, min: 1, max: 16, description: 'Depth in metres' }, style, border: { type: 'boolean', default: true, description: 'Frame along the edges' } },
  footprint: (p) => ({ width: p.width, depth: p.depth, height: 0.1 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Dungeon floor'), w = Math.round(p.width * 5), d = Math.round(p.depth * 5), s = SKIN[p.style];
    b.part('slab').box([-w, 0, -d], [w, 1, d], s.floor);
    if (p.border) b.part('border').box([-w, 0, -d], [w, 1, 5 - d], s.edge, { mode: 'paint' }).box([-w, 0, d - 5], [w, 1, d], s.edge, { mode: 'paint' }).box([-w, 0, -d], [5 - w, 1, d], s.edge, { mode: 'paint' }).box([w - 5, 0, -d], [w, 1, d], s.edge, { mode: 'paint' });
    b.part('stains');
    for (let i = Math.round(p.width * p.depth / 10); i > 0; i--) b.ellipsoid([ctx.rng.int(-w, w), 0, ctx.rng.int(-d, d)], [ctx.rng.int(3, 8), 2, ctx.rng.int(3, 7)], p.style === 'ice' ? 'snow' : p.style === 'royal' ? 'marble' : p.style === 'cave' ? 'gravel' : { id: 'mossy_cobblestone', mapping: 'top' }, { mode: 'paint', noise: 0.8, noiseSeed: i });
    return b.done();
  },
});

export const dungeonWallModel = defineModel({
  id: 'dungeon-wall', name: 'Dungeon wall', category: 'prop', tags: ['dungeon', 'wall', 'modular'],
  description: 'Straight dungeon wall, 0.4 m thick, seen well from both sides, with base course, cap and cracks. Length along X.',
  params: { length: { type: 'number', default: 4, min: 1, max: 16, description: 'Length in metres' }, height, style },
  footprint: (p) => ({ width: p.length, depth: 0.6, height: p.height }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Dungeon wall'), w = Math.round(p.length * 5), h = b.v(p.height), s = SKIN[p.style], rng = ctx.rng;
    b.part('wall').box([-w, 0, -2], [w, h, 2], s.wall);
    if (p.style === 'cave') { b.part('bulges'); for (let x = 4 - w; x < w - 2; x += 5) b.ellipsoid([x, rng.int(3, h - 6), 0], [rng.int(3, 5), rng.int(4, 7), 3], s.wall, { noise: 0.8, noiseSeed: x + 99 }); }
    else b.part('base').box([-w, 0, -3], [w, 3, 3], s.edge).part('cap').box([-w, h - 2, -3], [w, h, 3], s.trim);
    b.part('damage');
    for (let i = Math.floor(p.length / 2); i > 0; i--) {
      const x = rng.int(3 - w, w - 3), y = rng.int(6, h - 6), side = rng.chance(0.5) ? 1 : -1;
      if (rng.chance(0.5)) b.ellipsoid([x, y, side * 2], [rng.int(2, 5), rng.int(2, 4), 1.2], 'moss', { mode: 'paint', noise: 1, noiseSeed: i });
      else b.box([x, y, side > 0 ? 1 : -2], [x + rng.int(2, 4), y + 2, side > 0 ? 2 : -1], s.wall, { mode: 'carve' });
    }
    return b.done();
  },
});

export const dungeonPillarModel = defineModel({
  id: 'dungeon-pillar', name: 'Dungeon pillar', category: 'prop', tags: ['dungeon', 'pillar', 'column', 'modular'],
  description: 'Square pillar with base and capital; hides the corners of dungeon walls and holds the ceiling of large rooms.',
  params: { height, style, wide: { type: 'boolean', default: false, description: 'Thicker free-standing version' } },
  footprint: (p) => ({ width: p.wide ? 1 : 0.8, depth: p.wide ? 1 : 0.8, height: p.height }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Dungeon pillar'), h = b.v(p.height), s = SKIN[p.style], r = p.wide ? 4 : 3;
    b.part('shaft').box([-r, 0, -r], [r, h, r], p.style === 'cave' ? 'dark_oak_beam' : s.wall);
    b.part('base').box([-r - 1, 0, -r - 1], [r + 1, 4, r + 1], s.edge).part('capital').box([-r - 1, h - 3, -r - 1], [r + 1, h + 1, r + 1], s.trim);
    return b.done();
  },
});

export const dungeonDoorModel = defineModel({
  id: 'dungeon-door', name: 'Dungeon door', category: 'prop', tags: ['dungeon', 'door', 'gate', 'prison'],
  description: 'Doorway that fills one 2 m opening of a dungeon wall: open arch, wooden door, iron portcullis or a broken door.',
  params: { state: { type: 'enum', default: 'open', options: ['arch', 'open', 'closed', 'portcullis', 'broken'], description: 'arch = no door; open door swings to +Z' }, height, style },
  presets: { closed: { description: 'Closed wooden door', params: { state: 'closed' } }, portcullis: { description: 'Half raised iron grille', params: { state: 'portcullis' } } },
  footprint: () => ({ width: 2, depth: 2.4, height: 2.7 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Dungeon door'), h = b.v(p.height), s = SKIN[p.style], top = Math.min(21, h - 4), wood = 'dark_oak_boards', frame = p.style === 'stone' ? 'limestone' : s.trim;
    b.part('frame').box([-10, 0, -2], [10, h, 2], s.wall).box([-9, 0, -3], [9, top + 2, 3], frame).box([-10, h - 2, -3], [10, h, 3], s.trim).carve([-7, 1, -3], [7, top, 3]).box([-6, top - 1, -2], [6, top, 2], frame, { mode: 'fill' }).carve([-5, top - 1, -3], [5, top, 3]).box([-7, 0, -3], [7, 1, 3], s.edge);
    b.part('door');
    const leaf = (x0: number, z0: number, x1: number, z1: number, along: 'x' | 'z'): void => {
      b.box([x0, 1, z0], [x1, top - 1, z1], wood);
      for (const y of [4, top - 6]) b.box(along === 'x' ? [x0, y, z0] : [x0 - 1, y, z0], along === 'x' ? [x1, y + 2, z1 + 1] : [x1, y + 2, z1], 'dark_iron');
    };
    if (p.state === 'open') { leaf(6, 2, 7, 11, 'z'); leaf(-7, 2, -6, 11, 'z'); }
    if (p.state === 'closed') { leaf(-7, 0, 7, 1, 'x'); b.box([-1, 1, 0], [1, top - 1, 1], 'dark_iron', { mode: 'paint' }).box([2, 9, 1], [4, 11, 2], 'gold'); }
    if (p.state === 'portcullis') { for (let x = -6; x < 7; x += 3) b.box([x, top - 9, 0], [x + 1, top, 1], 'iron').box([x, top - 11, 0], [x + 1, top - 9, 1], 'dark_iron'); b.box([-7, top - 5, 0], [7, top - 4, 1], 'dark_iron'); }
    if (p.state === 'broken') { b.box([-7, 1, 3], [-6, top - 5, 9], wood).box([-1, 1, 5], [6, 2, 11], wood).box([1, 1, 5], [2, 3, 11], 'dark_iron').line([2, 1, 4], [6, 6, 4], 0.7, 0.7, wood); }
    return b.anchor('door', 'door', [0, 1, 4], 0).done();
  },
});

export const dungeonStairsModel = defineModel({
  id: 'dungeon-stairs', name: 'Dungeon stairs', category: 'prop', tags: ['dungeon', 'stairs', 'entrance'],
  description: 'Solid stairs that go down from the ground (+Z end, at `height`) to the dungeon floor (-Z end, y = 0).',
  params: { height: { type: 'number', default: 2.5, min: 0.5, max: 5, description: 'Height of the top step in metres' }, length: { type: 'number', default: 4, min: 1.5, max: 8, description: 'Horizontal length in metres' }, width: { type: 'number', default: 1.6, min: 1, max: 4, description: 'Width in metres' }, style },
  footprint: (p) => ({ width: p.width, depth: p.length, height: p.height }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Dungeon stairs'), h = b.v(p.height), l = b.v(p.length), w = Math.round(p.width * 5), n = Math.max(2, Math.round(h / 2.5)), s = SKIN[p.style], z0 = -Math.floor(l / 2);
    b.part('steps');
    for (let i = 0; i < n; i++) { const z = z0 + Math.round((i * l) / n), y = Math.round(((i + 1) * h) / n); b.box([-w, 0, z], [w, y, z0 + Math.round(((i + 1) * l) / n)], s.wall).box([-w, y - 1, z], [w, y, z + 1], s.trim, { mode: 'paint' }).box([-w, y - 1, z + 1], [w, y, z0 + Math.round(((i + 1) * l) / n)], s.edge, { mode: 'paint' }); }
    return b.anchor('top', 'entrance', [0, h, z0 + l], 0).anchor('bottom', 'entrance', [0, 0, z0], 180).done();
  },
});
