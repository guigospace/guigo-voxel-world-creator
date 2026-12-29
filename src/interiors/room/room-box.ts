import { defineComposer } from '../../core/registry.js';
import type { TextureRef } from '../../core/types.js';
import { roomParams } from './room.js';
import type { RoomType } from './recipes.js';
import { FLOOR_LEVEL, OPEN_SIDES, shellParams } from './shell.js';

interface Finish { walls: TextureRef; floor: TextureRef; trim: TextureRef; windows: boolean }
const finish = (walls: TextureRef, floor: TextureRef, trim: TextureRef, windows = true): Finish => ({ walls, floor, trim, windows });
/** Default look of each kind of room. */
const FINISHES: Record<RoomType, Finish> = {
  'bedroom': finish('plaster_cream', 'oak_floor', 'dark_oak_beam'), 'kitchen': finish('plaster_white', 'flagstone', 'oak_beam'), 'living-room': finish('plaster_ochre', 'oak_floor', 'dark_oak_beam'), 'dining-room': finish('plaster_rose', 'dark_oak_floor', 'dark_oak_beam'),
  'study': finish('dark_oak_planks', 'oak_floor', 'dark_oak_beam'), 'library': finish('plaster_cream', 'dark_oak_floor', 'dark_oak_beam'), 'bathroom': finish('plaster_blue', 'paving_stone', 'dark_oak_beam'), 'children-room': finish('plaster_blue', 'oak_floor', 'oak_beam'),
  'tavern-hall': finish('plaster_cream', 'old_planks', 'dark_oak_beam'), 'shop': finish('plaster_white', 'oak_floor', 'dark_oak_beam'), 'smithy': finish('cobblestone', 'gravel', 'dark_oak_beam'), 'workshop': finish('oak_planks', 'dark_oak_floor', 'dark_oak_beam'),
  'storage': finish('cobblestone', 'flagstone', 'dark_oak_beam', false), 'alchemy-lab': finish('dark_stone_bricks', 'dark_oak_floor', 'dark_stone'), 'stable-stalls': finish('oak_planks', 'dirt_path', 'dark_oak_beam'),
  'barracks': finish('stone_bricks', 'oak_floor', 'dark_oak_beam'), 'armory': finish('castle_stone', 'flagstone', 'dark_stone', false), 'throne-room': finish('castle_stone', { id: 'marble', shade: 0.72 }, 'dark_stone'), 'great-hall': finish('castle_stone', 'dark_oak_floor', 'dark_oak_beam'),
  'chapel': finish('limestone', 'paving_stone', 'dark_stone'), 'dungeon-cell': finish('dark_stone_bricks', 'flagstone', 'dark_stone', false), 'crypt': finish('mossy_stone_bricks', 'flagstone', 'dark_stone', false), 'treasury': finish('castle_stone', { id: 'marble', shade: 0.72 }, 'gold', false),
};

/** Rooms whose main piece stands on the back wall, which gets no windows. */
const FOCAL_BACK = new Set<RoomType>(['tavern-hall', 'shop', 'smithy', 'throne-room', 'chapel', 'library', 'alchemy-lab', 'great-hall']);

export const furnishedRoomBox = defineComposer({
  id: 'furnished-room-box', name: 'Room diorama', category: 'interior', tags: ['diorama', 'isometric', 'cutaway', 'dollhouse', 'furniture'],
  description: 'A furnished room as a cutaway diorama: floor, two or three walls with windows, and the furniture of "room". Ideal for isometric games, menus and showcases. The front (+Z) is open.',
  params: { ...roomParams, walls: { ...shellParams.walls, default: '', description: `${shellParams.walls.description} Empty = suited to the room type` }, floor: { ...shellParams.floor, default: '', description: `${shellParams.floor.description} Empty = suited to the room type` }, open: { type: 'enum', default: 'front-right', options: OPEN_SIDES, description: shellParams.open.description } },
  presets: {
    'cosy-living-room': { description: 'Living room with a fire', params: { type: 'living-room', width: 6, depth: 5 } },
    tavern: { description: 'Tavern hall', params: { type: 'tavern-hall', width: 9, depth: 8, height: 3.2 } },
    library: { description: 'Rich library', params: { type: 'library', width: 8, depth: 7, height: 3.4, wealth: 'rich' } },
    dungeon: { description: 'Prison block', params: { type: 'dungeon-cell', width: 7.5, depth: 5.5, wealth: 'poor' } },
  },
  footprint: (p) => ({ width: p.width + 0.4, depth: p.depth + 0.4, height: p.height + 0.3 }),
  compose(p, ctx) {
    const look = FINISHES[p.type], rng = ctx.rng.fork('shell');
    // windows about every 3 m on the walls that are standing
    const windows = !look.windows || p.height < 2.3 ? [] : ([...(FOCAL_BACK.has(p.type) ? [] : (['back'] as const)), ...(p.open === 'front-left' ? [] : ['left']), ...(p.open === 'front-right' ? [] : ['right'])] as const).flatMap((side) => {
      const length = side === 'back' ? p.width : p.depth, n = Math.floor(length / 3.2);
      return Array.from({ length: n }, (_, i) => ({ side, at: Math.round(((i + 0.5) / n - 0.5) * length * 10 + (n === 1 ? rng.pick([-1, 1]) * length * 2.2 : 0)) / 10, width: 1, sill: 1, top: Math.min(2.1, p.height - 0.3) }));
    });
    // nothing tall or hanging on the sides without a wall
    const missing = [...(p.open === 'front-left' ? ['left'] : p.open === 'front-right' ? ['right'] : []), ...(p.open === 'top' ? [] : ['front'])].map((side) => ({ side, at: 0, width: 30, sill: p.type === 'stable-stalls' ? 1.7 : 1.1, top: 20 }));
    const size = { width: p.width, depth: p.depth, height: p.height }, seed = ctx.seed;
    return {
      nodes: [
        { id: 'shell', asset: 'room-shell', params: { ...size, walls: (p.walls || look.walls) as string, floor: (p.floor || look.floor) as string, trim: look.trim as string, open: p.open, windows, seed }, position: [0, 0, 0] },
        { id: 'room', asset: 'room', params: { ...size, type: p.type, wealth: p.wealth, clutter: p.clutter, wood: p.wood as string, cloth: p.cloth as string, windows: [...windows, ...missing], seed }, position: [0, FLOOR_LEVEL, 0] },
      ],
    };
  },
});
