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
      // away from the ends, where a pillar covers the wall
      const x = rng.int(4 - w, Math.max(4 - w, w - 8)), y = rng.int(6, h - 6), side = rng.chance(0.5) ? 1 : -1;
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
  presets: { closed: { description: 'Closed wooden door', params: { state: 'closed' } }, portcullis: { description: 'Half raised iron grille: crouch to pass (1.3 m free)', params: { state: 'portcullis' } } },
  footprint: () => ({ width: 2, depth: 2.4, height: 2.7 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Dungeon door'), h = b.v(p.height), s = SKIN[p.style], top = Math.min(21, h - 4), wood = 'dark_oak_boards', frame = p.style === 'stone' ? 'limestone' : s.trim;
    b.part('frame').box([-10, 0, -2], [10, h, 2], s.wall).box([-10, h - 2, -3], [10, h, 3], s.trim)
      // the frame stands out from the walls and pillars beside it and the sill from the floor: faces on the same plane would flicker
      .box([-9, 0, -5], [9, top + 2, 5], frame).carve([-6, 0, -5], [6, top, 5]).box([5, 0, -5], [6, 5, 5], frame, { mirror: 'x' }).box([-5, top - 1, -4], [5, top, 4], frame, { mode: 'fill' }).carve([-4, top - 1, -5], [4, top, 5]).box([-6, 0, -4], [6, 2, 4], s.edge);
    b.part('door');
    const leaf = (x0: number, z0: number, x1: number, z1: number, along: 'x' | 'z'): void => {
      b.box([x0, 2, z0], [x1, top - 1, z1], wood);
      for (const y of [4, top - 6]) b.box(along === 'x' ? [x0, y, z0] : [x0 - 1, y, z0], along === 'x' ? [x1, y + 2, z1 + 1] : [x1, y + 2, z1], 'dark_iron');
    };
    if (p.state === 'open') { leaf(6, 5, 7, 11, 'z'); leaf(-6, 5, -5, 11, 'z'); }
    if (p.state === 'closed') { leaf(-6, 0, 6, 1, 'x'); b.box([-1, 2, 0], [1, top - 1, 1], 'dark_iron', { mode: 'paint' }).box([2, 9, 1], [4, 11, 2], 'gold'); }
    if (p.state === 'portcullis') { for (let x = -5; x < 6; x += 3) b.box([x, top - 4, 0], [x + 1, top, 1], 'iron').box([x, top - 6, 0], [x + 1, top - 4, 1], 'dark_iron'); b.box([-6, top - 3, 0], [6, top - 2, 1], 'dark_iron'); }
    if (p.state === 'broken') { b.box([-6, 1, 5], [-5, top - 5, 11], wood).box([-1, 1, 5], [6, 2, 11], wood).box([1, 1, 5], [2, 3, 11], 'dark_iron').line([2, 1, 4], [6, 6, 4], 0.7, 0.7, wood); }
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
    for (let i = 0; i < n; i++) { const z = z0 + Math.round((i * l) / n), high = Math.round(((i + 1) * h) / n), y = high === 3 ? 2 : high; /* 3 = top of the wall base */ b.box([-w, 0, z], [w, y, z0 + Math.round(((i + 1) * l) / n)], s.wall).box([-w, y - 1, z], [w, y, z + 1], s.trim, { mode: 'paint' }).box([-w, y - 1, z + 1], [w, y, z0 + Math.round(((i + 1) * l) / n)], s.edge, { mode: 'paint' }); }
    return b.anchor('top', 'entrance', [0, h, z0 + l], 0).anchor('bottom', 'entrance', [0, 0, z0], 180).done();
  },
});

/** Inner radius of the stair tower, its newel and its outer half width, in voxels of 0.1 m. */
const SHAFT = 15, NEWEL = 3, OUTER = 21;
/** Turns of the spiral, in degrees: one and a half, so people enter at +Z and leave at -Z. The landing takes `LANDING` on each side of the door. */
const SPIRAL = 540, LANDING = 27, EXIT = 32;
/** Height of the spiral in metres at `turn` degrees from the door; `n` steps down to the floor (0.1 m). */
export function spiralHeight(turn: number, drop: number): number {
  const n = Math.round(drop / 0.25), i = Math.floor(((turn - LANDING) / (SPIRAL - EXIT - LANDING)) * n) + 1;
  return turn <= LANDING ? drop : i >= n ? 0.1 : Math.round((drop * (n - i) * 10) / n) / 10;
}
export const dungeonEntranceModel = defineModel({
  id: 'dungeon-entrance', name: 'Dungeon entrance', category: 'prop', tags: ['dungeon', 'entrance', 'stairs', 'spiral', 'crypt', 'modular'],
  description: 'Round stair tower mostly under the ground: a door at +Z on the surface, a spiral of one and a half turns around a pillar and a way out at the bottom, at -Z. Its origin is the lower floor: place it at y = -drop, over a shaft of 3.8 x 3.8 m.',
  params: { drop: { type: 'number', default: 5.5, min: 3.5, max: 8, description: 'Metres from the lower floor to the surface' }, clearance: { type: 'number', default: 4.5, min: 2.5, max: 7, description: 'Height of the corridor at the bottom in metres: over it the tower is wider and covers the edge of the shaft' }, style },
  footprint: (p) => ({ width: 4.8, depth: 4.8, height: p.drop + 4.4 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Dungeon entrance'), s = SKIN[p.style], frame = p.style === 'stone' ? 'limestone' : s.trim, g = b.v(p.drop), top = g + 27, wide = Math.min(g - 2, b.v(p.clearance) + 4);
    b.part('walls').box([-OUTER, 0, -18], [OUTER, wide, OUTER], s.wall).box([-OUTER, wide, -OUTER], [OUTER, top, OUTER], s.wall).box([-OUTER - 1, g - 2, -OUTER - 1], [OUTER + 1, g + 4, OUTER + 1], s.edge);
    b.part('roof');
    for (let i = 0; i < 7; i++) b.box([-24 + i * 3, top + i * 2, -24 + i * 3], [24 - i * 3, top + 2 + i * 2, 24 - i * 3], i === 6 ? s.trim : s.edge);
    b.part('shaft');
    const half = (z: number, r: number): number => Math.round(Math.sqrt(Math.max(0, r * r - (z + 0.5) ** 2)));
    for (let z = -SHAFT; z < SHAFT; z++) b.carve([-half(z, SHAFT), 1, z], [half(z, SHAFT), top - 2, z + 1]);
    // ways in and out; the lower one leaves room for the frame of a dungeon-door
    b.carve([-8, g, 8], [8, g + 22, OUTER + 2]).carve([-9, 1, -18], [9, 23, -8]);
    b.box([-SHAFT, 0, -SHAFT], [SHAFT, 1, SHAFT], s.floor, { mode: 'paint' });
    b.part('steps');
    // rows of voxels with the same height become one box
    for (let z = -SHAFT; z < SHAFT; z++) for (const turn of [-360, 0, 360]) {
      const w = half(z, SHAFT), level = (x: number): number | null => {
        if (Math.hypot(x + 0.5, z + 0.5) < NEWEL - 0.5) return null;
        let a = (Math.atan2(x + 0.5, z + 0.5) * 180) / Math.PI; if (a < 0) a += 360;
        const at = a + turn; // the landing goes on to the other side of the door, over the steps of the first turn
        if (at < -LANDING || at > SPIRAL) return null;
        const h = Math.round(spiralHeight(at, p.drop) * 10); return h > 1 ? h : null;
      };
      for (let x = -w; x < w;) { const h = level(x); let to = x + 1; while (to < w && level(to) === h) to++; if (h !== null) b.box([x, Math.max(1, h - 3), z], [to, h, z + 1], s.wall).box([x, h - 1, z], [to, h, z + 1], s.edge, { mode: 'paint' }); x = to; }
    }
    b.part('newel').op({ op: 'cylinder', base: [0, 0, 0], height: g + 11, radius: NEWEL, tex: s.trim });
    // parapet where the landing ends over the drop
    for (let r = NEWEL - 1; r < SHAFT; r++) { const a = ((-LANDING - 3) * Math.PI) / 180, x = Math.round(Math.sin(a) * r), z = Math.round(Math.cos(a) * r); b.box([x - 1, g - 3, z - 1], [x + 1, g + 10, z + 1], s.trim, { mode: 'fill' }); }
    b.part('lamps');
    for (const turn of [90, 270, 450]) {
      const a = (turn * Math.PI) / 180, side = Math.sin(a) > 0 ? 1 : -1, y = Math.round(spiralHeight(turn, p.drop) * 10) + 22, x = side * (SHAFT - 1);
      b.box([side > 0 ? x - 1 : x, y, -1], [side > 0 ? x + 1 : x + 2, y + 3, 1], 'lamp_light').box([side > 0 ? x - 1 : x, y - 1, -1], [side > 0 ? x + 1 : x + 2, y, 1], 'dark_iron').anchor(`lamp-${turn}`, 'light', [x - side * 3, y + 1, 0]);
    }
    b.part('frame').box([8, g, 16], [12, g + 26, OUTER + 3], frame, { mirror: 'x' }).box([-12, g + 22, 16], [12, g + 27, OUTER + 3], frame).box([-3, g + 26, OUTER], [3, g + 33, OUTER + 4], frame).box([-1, g + 28, OUTER + 3], [1, g + 31, OUTER + 5], '#2A2224');
    b.part('moss');
    for (let i = 0; i < 8; i++) b.ellipsoid([ctx.rng.int(-22, 22), g + ctx.rng.int(18, 40), ctx.rng.int(-22, 18)], [ctx.rng.int(4, 9), ctx.rng.int(3, 6), ctx.rng.int(4, 9)], p.style === 'ice' ? 'snow' : 'moss', { mode: 'paint', noise: 0.9, noiseSeed: i + 1 });
    return b.anchor('entrance', 'entrance', [0, g, OUTER + 2], 0).anchor('bottom', 'entrance', [0, 1, -18], 180).done();
  },
});
