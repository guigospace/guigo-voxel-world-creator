import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import type { TextureRef } from '../../core/types.js';
import { shade, flat } from '../helpers.js';
import { readWindows, type Side } from './geometry.js';

const WALL = 2; // voxels of 0.1 m
export const OPEN_SIDES = ['front-right', 'front-left', 'front', 'top'] as const;
const open: Record<(typeof OPEN_SIDES)[number], Side[]> = { 'front-right': ['front', 'right'], 'front-left': ['front', 'left'], front: ['front'], top: [] };

/** Floor level of the shell above its base, in metres. */
export const FLOOR_LEVEL = 0.2;
export const shellParams = {
  walls: { type: 'texture', default: 'plaster_cream', description: 'Inner wall texture: plaster_*, stone_bricks, oak_planks, castle_stone...' },
  floor: { type: 'texture', default: 'oak_floor', description: 'Floor texture: oak_floor, dark_oak_floor, flagstone, paving_stone, marble...' },
  open: { type: 'enum', default: 'front-right', options: OPEN_SIDES, description: 'Walls left out to look inside: two (front-right, front-left), only the front, or none (top = seen from above, with a doorway)' },
} as const;

export const roomShell = defineModel({
  id: 'room-shell', name: 'Room shell', category: 'interior', tags: ['walls', 'floor', 'diorama', 'isometric', 'cutaway'],
  description: 'Floor slab with two, three or four walls, windows and skirting around a free inner rectangle; the floor surface is 0.2 m above the base. Use with "room", or alone as a stage.',
  params: {
    width: { type: 'number', default: 5, min: 1, max: 24, description: 'Inner width in metres (x)' }, depth: { type: 'number', default: 4, min: 1, max: 24, description: 'Inner depth in metres (z)' }, height: { type: 'number', default: 2.8, min: 0.5, max: 10, description: 'Wall height above the floor in metres' },
    ...shellParams,
    trim: { type: 'texture', default: 'dark_oak_beam', description: 'Skirting, wall caps, window frames and slab border' },
    windows: { type: 'json', default: [], description: 'Windows: [{"side":"back|left|right|front","at":0,"width":1.2,"sill":0.9,"top":2.1}]' },
  },
  presets: { stone: { description: 'Castle room', params: { walls: 'castle_stone', floor: 'flagstone', trim: 'dark_stone' } }, dollhouse: { description: 'Three walls', params: { open: 'front', walls: 'plaster_blue' } } },
  footprint: (p) => ({ width: p.width + 0.4, depth: p.depth + 0.4, height: p.height + 0.3 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Room shell'), w = Math.ceil(p.width * 5 - 0.01), d = Math.ceil(p.depth * 5 - 0.01), y = Math.round(FLOOR_LEVEL * 10), h = y + b.v(p.height), missing = open[p.open];
    const has = (s: Side): boolean => !missing.includes(s), x0 = has('left') ? -w - WALL : -w - 1, x1 = has('right') ? w + WALL : w + 1, z0 = -d - WALL, z1 = has('front') ? d + WALL : d + 1;
    b.part('slab').box([x0, 0, z0], [x1, y, z1], p.trim);
    b.part('floor').box([-w, y - 1, -d], [w, y, d], flat(p.floor));
    const wall = (from: [number, number], to: [number, number]): void => {
      b.box([from[0], y, from[1]], [to[0], h, to[1]], p.walls).box([from[0], h, from[1]], [to[0], h + 1, to[1]], p.trim);
    };
    b.part('walls');
    wall([x0, z0], [x1, -d]);
    if (has('left')) wall([-w - WALL, z0], [-w, z1]);
    if (has('right')) wall([w, z0], [w + WALL, z1]);
    if (has('front')) wall([x0, d], [x1, d + WALL]);
    // skirting is painted on the wall, so furniture can touch it
    b.part('skirting').box([-w, y, -d - 1], [w, y + 1, -d], p.trim, { mode: 'paint' });
    if (has('left')) b.box([-w - 1, y, -d], [-w, y + 1, d], p.trim, { mode: 'paint' });
    if (has('right')) b.box([w, y, -d], [w + 1, y + 1, d], p.trim, { mode: 'paint' });
    if (has('front')) { b.part('door').carve([-6, y, d], [6, Math.min(h - 1, y + 21), d + WALL]).box([-7, y, d], [-6, Math.min(h, y + 22), d + WALL], p.trim).box([6, y, d], [7, Math.min(h, y + 22), d + WALL], p.trim).box([-7, Math.min(h - 1, y + 21), d], [7, Math.min(h, y + 22), d + WALL], p.trim); }
    b.part('windows');
    for (const win of readWindows(p.windows)) {
      if (!has(win.side)) continue;
      const a0 = Math.round((win.at - win.width / 2) * 10), a1 = Math.round((win.at + win.width / 2) * 10), s0 = y + Math.round(win.sill * 10), s1 = Math.min(h - 1, y + Math.round(win.top * 10));
      const slab = (a: number, bb: number, lo: number, hi: number, t0: number, t1: number, tex: TextureRef): void => {
        const back = win.side === 'back' || win.side === 'left', base = win.side === 'back' || win.side === 'front' ? d : w, n0 = back ? -base - t1 : base + t0, n1 = back ? -base - t0 : base + t1;
        if (win.side === 'back' || win.side === 'front') b.box([a, lo, n0], [bb, hi, n1], tex); else b.box([n0, lo, a], [n1, hi, bb], tex);
      };
      slab(a0 - 1, a1 + 1, s0 - 1, s1 + 1, 0, WALL, p.trim); slab(a0, a1, s0, s1, 0, WALL, 'glass');
      const mid = Math.round((a0 + a1) / 2), my = Math.round((s0 + s1) / 2);
      slab(mid, mid + 1, s0, s1, 0, WALL, shade(p.trim, 1.1)); slab(a0, a1, my, my + 1, 0, WALL, shade(p.trim, 1.1));
    }
    b.anchor('door', 'door', [0, y, d], 0);
    return b.done();
  },
});
