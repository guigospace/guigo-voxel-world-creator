import { defineComposer } from '../../core/registry.js';
import { fillers } from './details.js';
import { readRects, readWindows } from './geometry.js';
import { RoomLayout } from './layout.js';
import { RECIPES, ROOM_TYPES } from './recipes.js';
import { makeTheme } from './theme.js';

/** Params shared by "room" and "furnished-room-box". */
export const roomParams = {
  type: { type: 'enum', default: 'bedroom', options: ROOM_TYPES, description: 'Use of the room; decides the furniture' },
  width: { type: 'number', default: 5, min: 2, max: 24, description: 'Inner size along x in metres, wall to wall' },
  depth: { type: 'number', default: 4, min: 2, max: 24, description: 'Inner size along z in metres; the door is on the +Z side' },
  height: { type: 'number', default: 2.8, min: 1.8, max: 10, description: 'Ceiling height in metres; tall furniture and chandeliers adapt to it' },
  wealth: { type: 'enum', default: 'common', options: ['poor', 'common', 'rich'], description: 'Materials and quality of the furniture' },
  clutter: { type: 'number', default: 0.7, min: 0, max: 1, description: 'Amount of small decoration (plants, pictures), 0 to 1' },
  wood: { type: 'texture', default: '', description: 'Wood of all the furniture; empty = chosen from wealth' },
  cloth: { type: 'texture', default: '', description: 'Main fabric; empty = chosen from wealth' },
} as const;

export const room = defineComposer({
  id: 'room', name: 'Furnished room', category: 'interior', tags: ['furniture', 'house', 'indoor', 'layout', ...ROOM_TYPES],
  description: 'Furnishes a rectangle for a given use WITHOUT walls or floor: place it on the floor of a building, centred in the room, rotated so that +Z points to the door. Keeps the door lane free and every piece reachable; halls repeat groups.',
  params: {
    ...roomParams,
    doorX: { type: 'number', default: 0, min: -12, max: 12, description: 'Offset of the door from the middle of the +Z side in metres' },
    blocked: { type: 'json', default: [], description: 'Rectangles to keep free (stairs, chimneys, columns), in metres from the room centre: [{"x":1,"z":-1,"width":1,"depth":2}]' },
    windows: { type: 'json', default: [], description: 'Windows, so tall pieces avoid them: [{"side":"back|left|right|front","at":0,"width":1.2,"sill":0.9,"top":2.1}] with "at" = x or z of its centre' },
  },
  presets: {
    'lord-bedroom': { description: 'Canopy bed and fireplace', params: { type: 'bedroom', wealth: 'rich', width: 6, depth: 5.5, height: 3 } },
    'peasant-bedroom': { description: 'Tiny poor bedroom', params: { type: 'bedroom', wealth: 'poor', width: 2.6, depth: 2.6, height: 2.3 } },
    tavern: { description: 'Tavern hall with a bar', params: { type: 'tavern-hall', width: 10, depth: 8, height: 3.2 } },
    'great-hall': { description: 'Castle banquet hall', params: { type: 'great-hall', width: 12, depth: 14, height: 5, wealth: 'rich' } },
    'throne-room': { description: 'Royal throne room', params: { type: 'throne-room', width: 10, depth: 14, height: 5.5, wealth: 'rich' } },
    prison: { description: 'Row of barred cells', params: { type: 'dungeon-cell', width: 8, depth: 6, wealth: 'poor' } },
  },
  footprint: (p) => ({ width: p.width, depth: p.depth, height: p.height }),
  compose(p, ctx) {
    const layout = new RoomLayout({
      width: p.width, depth: p.depth, height: p.height, doorX: p.doorX, blocked: readRects(p.blocked), windows: readWindows(p.windows),
      rng: ctx.rng.fork('layout'), footprintOf: ctx.footprintOf,
    });
    const theme = makeTheme(p.wealth, p.clutter, p.wood, p.cloth, ctx.rng.fork('theme'));
    RECIPES[p.type](layout, theme);
    fillers(layout, theme, p.width * p.depth < 6 ? 2 : 3);
    return { nodes: layout.nodes() };
  },
});
