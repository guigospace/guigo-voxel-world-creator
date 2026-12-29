import type { JsonValue } from '../../core/types.js';
import { rectAt } from '../paths.js';
import type { RoomSide, RoomStage } from './room-stage.js';

export const DUNGEON_ROOMS = ['entrance', 'treasure', 'prison', 'crypt', 'library', 'guardroom', 'shrine', 'alchemy', 'storage', 'forge', 'pool', 'traps', 'cavern'] as const;
export type DungeonRoomType = (typeof DUNGEON_ROOMS)[number];
export interface FurnishOptions { danger: number; pillars: () => void }
type Furnish = (s: RoomStage, o: FurnishOptions) => void;
const times = (n: number, f: (i: number) => unknown): void => { for (let i = 0; i < n; i++) f(i); };
const fire = { style: 'brazier' };

/** Row of barred cells along a wall without doors. */
function cells(s: RoomStage): boolean {
  const deep = 2.3, turn: Record<RoomSide, number> = { N: 0, W: 90, S: 180, E: 270 };
  for (const side of s.freeSides()) {
    const span = s.span(side), n = Math.floor(span / 2.2), w = span / n, [cx, cz] = s.at(side, 0, deep / 2), across = side === 'N' || side === 'S';
    if (!n || !s.reserve(rectAt(cx, cz, across ? span : deep, across ? deep : span))) continue;
    const add = (asset: string, params: Record<string, JsonValue>, u: number, v: number, rot = 0, y = 0): void => { const [x, z] = s.at(side, u, v); s.put(asset, params, x, z, turn[side] + rot, { raw: true, y }); };
    times(n, (i) => {
      const u = (i + 0.5) * w - span / 2, open = s.rng.chance(0.4);
      add('cell-bars', { width: Math.floor(w * 10) / 10, height: 2.2, door: open ? 'open' : 'closed' }, u, deep);
      if (i) add('cell-bars', { width: deep, height: 2.2, door: 'none' }, u - w / 2, deep / 2, 90);
      if (s.rng.chance(0.5)) add('bed', { style: 'straw' }, u - w / 2 + 0.6, 1.1); else add('skeleton-remains', {}, u - 0.2, 1.1);
      add('shackles', {}, u + w / 2 - 0.6, 0.12, 0, 1.3);
    });
    return true;
  }
  return false;
}
/** Grid of equal things with aisles, all facing the same way. */
function rows(s: RoomStage, asset: string, params: () => Record<string, JsonValue>, gapX: number, gapZ: number, chance = 1): void {
  const f = s.size(asset, params()); if (!f) return;
  const px = f.width + gapX, pz = f.depth + gapZ, nx = Math.max(1, Math.floor((s.width - 1.4 + gapX) / px)), nz = Math.max(1, Math.floor((s.depth - 1.6 + gapZ) / pz));
  times(nz, (k) => times(nx, (i) => { if (s.rng.chance(chance)) s.put(asset, params(), (i - (nx - 1) / 2) * px, (k - (nz - 1) / 2) * pz); }));
}

export const FURNISH: Record<DungeonRoomType, Furnish> = {
  entrance(s, o) {
    o.pillars(); s.corner('lamp-post', fire); s.corner('lamp-post', fire);
    s.wall('statue', { style: 'guardian', stone: 'stone' }); s.wall('bench', { style: 'stone' }); s.corner('barrel', { broken: true, contents: 'empty' });
    if (s.rng.chance(o.danger)) s.loose('skeleton-remains');
  },
  treasure(s, o) {
    const back = s.wall('throne', { style: 'stone', height: 2.6 }, { sides: s.freeSides(), u: 0 }) ?? s.wall('altar', { style: 'dark' });
    o.pillars();
    if (back) s.put('rug', { width: 1.8, depth: 2.6, color: 'carpet_red' }, ...s.at(back, 0, 3.2), back === 'E' || back === 'W' ? 90 : 0, { flat: true });
    s.wall('treasure-chest-open', {}, { tags: ['loot'] }); s.corner('treasure-chest-open', {}, { tags: ['loot'] }); s.wall('chest', {}, { tags: ['loot'] });
    times(2, () => s.corner('lamp-post', fire)); times(2, () => s.wall('armor-stand')); s.wall('barrel', { contents: 'gold' });
    if (s.rng.chance(0.3 + o.danger)) s.loose('skeleton-remains', { style: 'heap' });
  },
  prison(s, o) {
    if (!cells(s)) times(2, () => s.loose('cage', { bones: s.rng.chance(0.5) }, {}, false));
    s.wall('table', { style: 'rustic', width: 1.1, depth: 0.7 }); s.wall('stool'); s.wall('weapon-rack', { width: 1.1 }); s.corner('barrel');
    if (s.rng.chance(o.danger)) s.loose('cage', { bones: true }, {}, false);
  },
  crypt(s, o) {
    s.wall('altar', { style: 'dark' }, { sides: s.freeSides(), u: 0 });
    rows(s, 'coffin', () => ({ style: 'stone', open: s.rng.chance(0.25 + o.danger * 0.3) }), 0.9, 0.9, 0.85);
    times(3, () => s.corner('candle', { style: 'floor-stand' })); if (s.rng.chance(0.7)) s.loose('skeleton-remains');
  },
  library(s) {
    times(Math.floor((s.width + s.depth) / 2.6), () => s.wall('bookshelf', { width: 1.4, fill: s.rng.pick([0.5, 0.8, 0.9]) }));
    s.put('rug', { width: 2.4, depth: 1.8, style: 'medallion' }, 0, 0, 0, { flat: true });
    s.put('table', { width: 1.6, depth: 0.8 }, 0, 0) && s.put('candle', { style: 'candlestick' }, 0.4, 0, 0, { raw: true, y: 0.75 });
    s.put('chair', {}, 0, 0.8, 180); s.wall('lectern', { book: 'magic' }); times(3, () => s.wall('book-stack')); s.corner('candle', { style: 'floor-stand' });
  },
  guardroom(s) {
    times(Math.min(4, Math.floor(s.width / 2)), () => s.wall('bunk-bed'));
    if (s.put('table', { width: 1.6, depth: 0.9, style: 'rustic' }, 0, 0)) { s.put('table-setting', { style: 'tavern', width: 1.2 }, 0, 0, 0, { raw: true, y: 0.75 }); for (const [x, z] of [[-0.4, -0.75], [0.4, -0.75], [-0.4, 0.75], [0.4, 0.75]] as const) s.put('stool', {}, x, z); }
    s.wall('weapon-rack'); s.wall('armor-stand'); s.wall('chest'); s.corner('barrel'); s.corner('lamp-post', fire);
  },
  shrine(s, o) {
    const side = s.wall('altar', { style: 'dark', width: 2 }, { sides: [...s.freeSides(), 'N', 'E'], u: 0 });
    if (side) { const rot = { N: 180, S: 0, W: 270, E: 90 }[side], across = s.span(side === 'N' || side === 'S' ? 'E' : 'N'); for (let v = 2.6; v < across - 1.4; v += 1.3) for (const u of [-1.35, 1.35]) s.put('pew', { width: 1.5 }, ...s.at(side, u, v), rot); s.put('rug', { width: 1, depth: 2.4, color: 'carpet_red' }, ...s.at(side, 0, 2.6), rot, { flat: true }); }
    else s.loose('totem', { style: 'skulls' }, {}, false);
    times(4, () => s.corner('candle', { style: 'floor-stand' })); if (s.rng.chance(o.danger)) s.loose('skeleton-remains');
  },
  alchemy(s) {
    s.wall('alchemy-table'); s.wall('alchemy-table', { liquid: 'crystal_purple' }); times(2, () => s.wall('shelf', { content: 'potions' })); s.wall('bookshelf');
    s.put('cauldron', { lit: true, radius: 0.55 }, 0, 0); s.corner('crystal-cluster', { height: 0.9, color: 'green', count: 5 }); s.wall('crate', { contents: 'potions' }); s.wall('book-stack'); s.wall('barrel', { contents: 'water' });
  },
  storage(s) {
    s.wall('barrel-rack'); s.wall('pantry-shelf'); s.wall('shelf');
    times(Math.round((s.width * s.depth) / 7), () => { const a = s.rng.pick(['barrel', 'crate', 'crate', 'sack']); return s.rng.chance(0.65) ? s.wall(a) : s.loose(a, {}, {}, false); });
    s.wall('chest', {}, { tags: ['loot'] });
  },
  forge(s) {
    s.wall('forge', { height: 2.4 }); s.put('anvil', { hot: true }, 0, 0); s.wall('workbench'); times(2, () => s.wall('weapon-rack')); s.wall('armor-stand'); s.wall('barrel', { contents: 'water' }); s.wall('crate', { contents: 'ore' }); s.corner('ore-pile', { ore: 'iron', size: 1.2, tool: 'none' });
  },
  pool(s, o) {
    s.put('fountain', { style: 'basin', radius: Math.min(2, Math.min(s.width, s.depth) / 2 - 1.5) }, 0, 0) || s.loose('fountain', { style: 'basin', radius: 1 }, {}, false);
    o.pillars(); times(2, () => s.wall('statue', { style: s.rng.pick(['sage', 'guardian']) })); times(2, () => s.wall('bench', { style: 'stone' })); s.corner('mushroom', { style: 'glowing', height: 0.5 });
  },
  traps(s, o) {
    s.wall('treasure-chest-open', {}, { sides: s.freeSides(), tags: ['loot'] }) ?? s.corner('chest', {}, { tags: ['loot'] });
    const n = Math.floor((s.width - 0.8) / 1.7), m = Math.floor((s.depth - 0.8) / 1.7);
    times(m, (k) => times(n, (i) => { if ((i + k) % 2 === 0 && s.rng.chance(0.4 + o.danger * 0.5)) s.put('trap', { style: 'spikes', size: 1.2 }, (i - (n - 1) / 2) * 1.7, (k - (m - 1) / 2) * 1.7, 0, { flat: true, tags: ['trap'] }); }));
    s.corner('skeleton-remains'); s.wall('statue', { style: 'lion' });
  },
  cavern(s) {
    times(3, () => s.corner('stalagmites', { height: 1.3, width: 1.3 })); times(3, () => s.wall('mushroom', { style: 'glowing', height: 0.7 })); times(2, () => s.loose('crystal-cluster', { height: 1.3, color: s.rng.pick(['blue', 'purple', 'green']) }));
    s.loose('rock', { size: 1, style: 'dark' }); s.loose('skeleton-remains', { style: 'beast' });
  },
};
/** Smallest inner side in metres for a room type (default 5). */
export const ROOM_MIN: Partial<Record<DungeonRoomType, number>> = { pool: 7, shrine: 6, crypt: 5.5 };
