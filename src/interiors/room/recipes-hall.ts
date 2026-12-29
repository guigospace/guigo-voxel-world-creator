import { against, dining, onTop } from './groups.js';
import { ceilingLights, floorCandles, pictures, plants, supplies, tapestries, wallLights } from './details.js';
import type { Part, Side } from './geometry.js';
import type { Recipe } from './recipe.js';

const MIN_AISLE = 1.3;

export const library: Recipe = (L, t) => {
  const { width: w, depth: d, height: h } = L.o, height = Math.min(L.area > 30 ? 2.8 : 2.2, h - 0.05), shelf = (width = 1.2) => ({ width, height, wood: t.wood, fill: t.poor ? 0.55 : 0.95 });
  const zone = { x: 0, z: -d * 0.12, width: w - 2.6, depth: d * 0.55 };
  const reading = (width = 1.6) => dining(t, { width, depth: 0.9, setting: null }).concat([onTop('candle', { style: 'trio' }, 0, 0.75, 0), onTop('book-stack', { height: 0.2 }, 0.45, 0.75, 0.1), onTop('book-stack', { height: 0.15 }, -0.45, 0.75, -0.1)]);
  if (w >= 6 && d >= 6) {
    // free-standing double cases on both sides, reading tables near the door
    for (const s of [-1, 1]) L.rows(() => [0, 180].map((rot, i): Part => ({ asset: 'bookshelf', params: shelf(Math.min(2.4, zone.width / 2 - 1)), z: i ? -0.2 : 0.2, rot })), { x: (s * (zone.width / 2 + 0.6)) / 2 + 0, z: zone.z - 0.3, width: zone.width / 2 - 0.6, depth: zone.depth }, 2.2, 1.9);
    for (const s of [-1, 1]) {
      const x = s * (w > 7 ? 1.65 : 1.35), z = d / 2 - 1.75;
      if (L.tryAt(reading(1.4), x, z)) L.rug(2, 1.7, t.rug, x, z);
    }
  } else if (L.area > 11) L.first(() => L.center(reading(), { rotations: [0, 90], within: 1.3 }), () => L.center([{ asset: 'table', params: { width: 0.9, round: false, depth: 0.7, wood: t.wood } as Part['params'] }, { asset: 'chair', params: { style: t.seat, wood: t.wood }, z: -0.62 }, onTop('candle', {}, 0, 0.75, 0)], { rotations: [0, 90, 180], within: 1.3 }));
  if (L.area > 9) L.wall([{ asset: 'lectern', params: { wood: t.wood }, z: 0.4, front: 0.5 }], { side: 'back', at: 'center' });
  L.fillWall(() => against(L, 'bookshelf', shelf()), Math.round(2 + L.area / 3.5), { side: ['back', 'left', 'right'], at: 'center' });
  L.fillWall(() => against(L, 'bookshelf', shelf(0.7), 0.45), 3, { at: 'corner' });
  if (L.area > 12) { L.wall({ asset: 'globe', params: { wood: t.wood }, z: 0.45 }, { at: 'corner' }); L.wall({ asset: 'armchair', params: { cloth: 'leather', wood: t.wood }, z: 0.5 }, { side: ['front', 'left', 'right'] }); }
  for (let i = 0; i < 1 + L.area / 20; i++) L.wall({ asset: 'book-stack', params: { height: 0.5, candle: i === 0 }, z: 0.25 }, {});
  if (w < 6 || d < 6) L.rug(Math.min(2.6, w * 0.5), Math.min(1.8, d * 0.4), t.rug);
  ceilingLights(L, t);
};

export const barracks: Recipe = (L, t) => {
  const { width: w, depth: d, height: h } = L.o, bunk = h >= 2 && !t.rich, bed: Part = bunk ? { asset: 'bunk-bed', params: { wood: t.wood, quilt: t.cloth }, z: 1 } : { asset: 'bed', params: { wood: t.wood, quilt: t.cloth, style: 'simple' }, z: 1 };
  const berth: Part[] = [bed, { asset: 'chest', params: { wood: t.wood, width: 0.8 }, z: 2.35, optional: true }], want = Math.max(1, Math.round(L.area / 7.5));
  const sides = w >= 7 ? (['left', 'right', 'back'] as const) : d >= 4 ? (['back'] as const) : (['back', 'left', 'right'] as const);
  let n = 0;
  for (const side of sides) {
    const free = L.wallLength(side) - (side === 'back' ? 0 : 1.6), count = Math.max(1, Math.floor(free / 1.75));
    for (let i = 0; i < count && n < want; i++) if (L.wall(berth, { side, at: ((i + 0.5) / count - 0.5) * free - (side === 'back' ? 0 : 0.8) })) n++;
  }
  if (!n) L.first(() => L.wall({ ...bed, z: 0.5, rot: 90 }, { at: 'corner' }), () => L.wall({ asset: 'bed', params: { style: 'straw', width: 0.8 }, z: 0.4, rot: 90 }, {}));
  const table = (width: number) => dining(t, { width, depth: 0.8, seats: 'bench', setting: 'tavern', style: 'rustic' });
  if (L.area > 60) L.rows(() => table(2.2), { x: 0, z: 0.3, width: w - 5.6, depth: d - 3 }, 3.2, 2.6); else if (L.area > 14) L.first(() => L.center(table(1.8), { z: d * 0.15, rotations: [0, 90], within: 2.5 }), () => L.center(table(1), { z: d * 0.1, rotations: [0, 90], within: 2 }));
  const racks: Part['asset'][] = ['weapon-rack', 'armor-stand'];
  L.fillWall((i) => against(L, racks[i % 2]!, i % 2 ? {} : { wood: t.wood, width: L.area < 9 ? 0.8 : 1.4 }, 0.4), Math.round(1 + L.area / 12), { side: ['front', 'right', 'left', 'back'] });
  supplies(L, t, Math.floor(L.area / 14), ['barrel', 'crate']);
  if (L.area > 20) tapestries(L, t, 'tower', 5);
  wallLights(L, t, 'torch', 4);
};

export const throneRoom: Recipe = (L, t) => {
  const { width: w, depth: d } = L.o, style = t.poor ? 'stone' : 'royal', cloth = t.poor ? 'cloth_blue' : t.cloth;
  L.first(
    () => L.wall([{ asset: 'throne', params: { style, cloth, height: Math.min(2.2, Math.max(1.6, L.o.height - 0.7)) }, z: 0.9, front: 0.5 }], { side: 'back', at: 'center' }),
    () => L.wall([{ asset: 'throne', params: { style, cloth, dais: false, height: 1.6 }, z: 0.5, front: 0.4 }], { side: ['back', 'left', 'right'], at: 'center' }));
  if (d >= 3.5) L.rug(1.4, d - 2.1, { style: 'bordered', color: t.poor ? '#37589F' : t.rug.color, border: '#D9B25F' }, 0, 0.9);
  floorCandles(L, t, [[-1.45, -d / 2 + 0.5], [1.45, -d / 2 + 0.5], [-1.45, -d / 2 + 1.7], [1.45, -d / 2 + 1.7]]);
  const each = Math.floor((d - 3) / 2);
  for (const side of ['left', 'right'] as const) for (let i = 0; i < each; i++) L.wall(against(L, 'armor-stand', { metal: t.rich ? 'gold' : 'iron', plume: cloth }, 0), { side, at: -d / 2 + 2.4 + (i + 0.3) * 2 });
  // courtiers sit on both sides of the runner when the room is wide
  if (w >= 6) for (const s of [-1, 1]) L.rows(() => [{ asset: 'pew', params: { width: Math.min(3.4, w / 2 - 2.2), wood: t.wood } }], { x: s * (w / 4 + 0.05), z: 0.9, width: w / 2 - 1.9, depth: d - 4.4 }, w / 2 - 1.9, 1.5, 180);
  tapestries(L, { ...t, cloth }, 'crown', 2.4);
  if (L.area > 16) L.wall(against(L, 'chest', { open: true, metal: 'gold', wood: t.wood }), { side: 'back', at: 'corner' });
  ceilingLights(L, t, t.poor ? 'iron' : 'crystal'); wallLights(L, t, t.rich ? 'sconce' : 'torch', 3); plants(L, t, 2);
};

export const chapel: Recipe = (L, t) => {
  const { width: w, depth: d } = L.o, stone = t.rich ? 'marble' : t.poor ? 'stone' : 'limestone', altar = (width: number) => (): boolean => L.wall(against(L, 'altar', { width, stone, cloth: t.poor ? 'canvas' : 'cloth_white' }, 0.55), { side: 'back', at: 'center' });
  L.first(altar(w > 7 ? 2.4 : 1.6), altar(1.2), altar(1));
  floorCandles(L, t, [[-Math.min(1.9, w / 2 - 0.4), -d / 2 + 0.45], [Math.min(1.9, w / 2 - 0.4), -d / 2 + 0.45]]);
  if (w > 3.4 && d > 4) L.tryAt([{ asset: 'lectern', params: { wood: t.wood }, rot: 180 }], w * 0.27, -d / 2 + 1.5);
  const side = (w - MIN_AISLE) / 2, length = Math.min(4, side - (side > 2 ? 0.7 : 0.05)), front = -d / 2 + 2.3, zone = d / 2 - 0.9 - front;
  if (length >= 0.9 && zone > 0.9) for (const s of [-1, 1]) L.rows(() => [{ asset: 'pew', params: { width: length, wood: t.wood } }], { x: s * (MIN_AISLE / 2 + length / 2), z: front + zone / 2, width: length, depth: zone }, length, 1.2, 180);
  else if (L.area < 14) for (const s of [-1, 1]) L.wall({ asset: 'stool', label: 'kneeler', params: { height: 0.3, cushion: true, wood: t.wood }, z: 0.25 }, { side: s < 0 ? 'left' : 'right' });
  if (d > 3) L.rug(1, d - 2.4, { style: 'bordered', color: t.rug.color, border: '#D9B25F' }, 0, 0.9);
  tapestries(L, { ...t, cloth: t.poor ? 'canvas' : 'cloth_white' }, 'cross', 3);
  if (L.area > 14) L.wall({ asset: 'plant-pot', params: { plant: 'flowers', height: 0.9 }, z: 0.28 }, { side: 'back', at: 'corner' });
  ceilingLights(L, t, 'iron'); wallLights(L, t, 'sconce', 3);
};

export const greatHall: Recipe = (L, t) => {
  const { width: w, depth: d, height: h } = L.o, big = L.area > 45;
  const lord = (width: number): Part[] => dining(t, { width, depth: 0.9 }).filter((p) => !(p.asset === 'chair' && (p.z ?? 0) > 0)); // seats only on the wall side
  if (big) L.first(() => L.tryAt(lord(Math.min(4.8, w * 0.5)), 0, -d / 2 + 1.75), () => L.tryAt(lord(2), 0, -d / 2 + 1.75));
  const fire = (width: number, side: Side[]) => (): boolean => L.wall(against(L, 'fireplace', { width, height: h, stone: t.stone, wood: t.wood }, 0.6), { side, at: 'center' });
  if (big) L.first(fire(2.6, ['left', 'right']), fire(1.6, ['left', 'right', 'back'])); else fire(1.5, ['back', 'left', 'right'])();
  if (L.area > 100) fire(2.6, ['right', 'left'])();
  const top = big ? 2.9 : L.area > 14 ? 0.9 : 0.6, zone = d - top - 0.9, bench = (width: number) => dining(t, { width, depth: 0.9, seats: 'bench', style: t.poor ? 'rustic' : 'simple' });
  if (big) for (const s of [-1, 1]) { const half = w / 2 - 0.8, len = Math.min(3.8, zone - 0.2); L.rows(() => bench(len), { x: s * (0.65 + (half - 0.5) / 2), z: top - d / 2 + zone / 2, width: half - 0.5, depth: zone }, 2.15, len + 0.7, 90); }
  else L.first(...[3, 2.2, 1.6, 1].map((width) => () => L.center(bench(width), { z: 0, rotations: w >= d ? [0, 90] : [90, 0], within: 1.5 })), () => L.center(dining(t, { width: 0.7, round: true, seats: 'stool' }), { z: -0.3 }));
  if (big) L.rug(1.2, d - 3.2, { style: 'bordered', color: t.rug.color, border: '#D9B25F' }, 0, 1.4);
  for (let i = 0; i < Math.min(6, L.area / 16); i++) L.wall(against(L, 'armor-stand', { plume: t.cloth }, 0), { side: ['left', 'right', 'back', 'front'], at: i % 2 ? 'any' : 'corner' });
  supplies(L, t, big ? 3 : 1, ['barrel']);
  tapestries(L, t, 'crown', 3); ceilingLights(L, t, t.rich ? 'crystal' : 'iron'); wallLights(L, t, 'torch', 3);
};

export const armory: Recipe = (L, t) => {
  const { width: w, depth: d, height: h } = L.o, kinds = ['mixed', 'swords', 'spears', 'axes'] as const;
  if (L.area > 9) L.first(() => L.area > 45 && L.rows((i) => (i % 2 ? [0, 180].map((rot, k): Part => ({ asset: 'weapon-rack', params: { wood: t.wood, weapons: kinds[(i + k) % 4]! }, z: k ? -0.23 : 0.23, rot })) : [{ asset: 'display-case', params: { content: 'sword', wood: t.wood, width: 1.4 } }]), { x: 0, z: 0, width: w - 3, depth: d - 3.4 }, 2.8, 2.4) > 0,
    () => L.center([{ asset: 'display-case', params: { content: 'sword', wood: t.wood } }], { z: -0.2, rotations: [0, 90], within: 1.5 }), () => L.center([{ asset: 'table', params: { width: 1, depth: 0.6, wood: t.wood } }], { rotations: [0, 90], within: 1 }));
  L.fillWall((i) => (i % 3 === 1 ? against(L, 'armor-stand', { metal: t.rich && i % 2 ? 'gold' : 'iron', plume: t.cloth }, 0.45) : against(L, 'weapon-rack', { weapons: kinds[i % 4]!, wood: t.wood, width: L.area < 7 ? 0.9 : 1.4 }, 0.5)), Math.round(2 + L.area / 5), { side: ['back', 'left', 'right'], at: 'any' });
  if (L.area > 10) L.wall(against(L, 'workbench', { wood: t.wood, toolBoard: h > 1.95 }), {});
  L.fillWall(() => against(L, 'chest', { wood: t.wood }, 0.45), 1 + Math.floor(L.area / 25), {});
  supplies(L, t, Math.floor(L.area / 14), ['crate', 'barrel']);
  if (L.area > 12) tapestries(L, t, 'tower', 4);
  wallLights(L, t, 'torch', 3);
};

export const dungeonCell: Recipe = (L, t) => {
  const { width: w, depth: d, height: h } = L.o, cell = 2.4, deep = 2.4, barH = Math.min(2.6, h);
  const inmate = (): Part => ({ asset: 'bed', params: { style: 'straw', width: 0.8, length: 1.8, wood: 'worn_wood', quilt: 'canvas' }, z: 0.4, rot: 90 });
  const block = w >= 4.6 && d >= 4.4 && h >= 1.5;
  if (block) {
    // row of barred cells along the back wall and a guard corner in front
    const n = Math.floor(w / cell), step = w / n;
    for (let i = 0; i < n; i++) {
      const at = -w / 2 + (i + 0.5) * step;
      L.wall([{ asset: 'cell-bars', params: { width: Math.floor((step - 0.12) * 10) / 10, height: barH, door: 'closed' }, z: deep, gap: 0.9 }, { ...inmate(), x: -0.1 }, { asset: 'shackles', y: 0.9, z: 0.1, x: 0.5, optional: true }], { side: 'back', at });
      if (i) L.wall({ asset: 'cell-bars', label: 'cell-divider', params: { width: deep, height: barH, door: 'none' }, z: deep / 2, rot: 90 }, { side: 'back', at: -w / 2 + i * step });
      if (i % 2) L.tryAt([{ asset: 'book-stack', label: 'old-books', params: { height: 0.2 } }], at + step / 2 - 0.4, -d / 2 + 1.7); else L.tryAt([{ asset: 'stool', params: { height: 0.35, wood: 'worn_wood' } }], at + step / 2 - 0.4, -d / 2 + 1.7);
    }
    L.wall([{ asset: 'table', params: { width: 0.9, depth: 0.7, style: 'rustic', wood: t.wood }, z: 0.35 }, { asset: 'stool', params: { wood: t.wood }, z: 0.96 }, onTop('table-setting', { style: 'tavern', width: 0.7, depth: 0.5 }, 0, 0.75, 0.35)], { side: ['front', 'left', 'right'], at: 'corner' });
    if (L.area > 28) L.wall(against(L, 'weapon-rack', { weapons: 'spears', width: 1 }, 0.4), { side: ['front', 'left', 'right'] });
    supplies(L, t, 1 + Math.floor(L.area / 25), ['barrel', 'crate']);
  } else {
    L.wall(inmate(), { side: ['back', 'left', 'right'], at: 'corner' });
    L.wall({ asset: 'shackles', y: 0.9, z: 0.1 }, { side: ['left', 'right', 'back'] });
    L.wall({ asset: 'stool', params: { height: 0.35, wood: 'worn_wood' }, z: 0.25 }, { at: 'corner' });
    if (L.area > 5) L.wall(against(L, 'privy', { wood: 'worn_wood' }, 0.35), { at: 'corner' });
    if (L.area > 9) L.wall({ asset: 'shackles', params: { length: 0.9 }, y: 0.7, z: 0.1 }, {});
  }
  wallLights(L, t, 'torch', 4);
};

export const crypt: Recipe = (L, t) => {
  const { width: w, depth: d } = L.o, style = t.poor ? 'wood' : 'stone';
  if (L.area > 12) L.wall(against(L, 'altar', { style: 'dark', stone: 'dark_stone', cloth: 'cloth_black', width: 1.4 }), { side: 'back', at: 'center' });
  if (w >= 5 && d >= 5) for (const s of [-1, 1]) L.rows((i, j) => [{ asset: 'coffin', params: { style, open: (i + j) % 3 === 1, lining: t.cloth } }], { x: s * (w / 4 + 0.35), z: 0.6, width: w / 2 - 0.8, depth: d - 2 }, 2, 2.9);
  L.fillWall((i) => ({ asset: 'coffin', params: { style: 'wood', open: i % 2 === 1 }, z: i % 2 ? 0.65 : 0.45, rot: 90 }), Math.round(1 + L.area / 16), { side: ['left', 'right', 'back'] });
  floorCandles(L, t, L.area > 9 ? [[-1.1, -d / 2 + 0.6], [1.1, -d / 2 + 0.6]] : [[w / 2 - 0.35, -d / 2 + 0.3]]);
  if (L.area > 10) L.wall(against(L, 'chest', { wood: 'worn_wood', open: L.rng.chance(0.4) }), {});
  wallLights(L, t, 'torch', 4);
};

export const treasury: Recipe = (L, t) => {
  const { width: w, depth: d } = L.o, open = { open: true, content: 'gold', metal: 'gold', wood: t.wood } as const;
  if (L.area > 9) L.first(() => L.area > 40 && L.rows((i, j) => [{ asset: 'display-case', params: { content: (['relic', 'jewels', 'sword'] as const)[(i + j) % 3]!, width: 1.2 } }], { x: 0, z: 0, width: w - 3, depth: d - 3 }, 2.6, 2.2) > 0, () => L.center([{ asset: 'display-case', params: { content: 'relic', width: 0.8 } }], { z: -0.2, within: 1.4 }));
  L.fillWall((i) => against(L, 'chest', i % 3 === 1 ? { wood: t.wood } : open, 0.45), Math.round(2 + L.area / 6), { at: 'any' });
  if (L.area > 10) L.fillWall(() => against(L, 'armor-stand', { metal: 'gold', plume: t.cloth }, 0.3), 2, { at: 'corner' });
  if (L.area > 7) L.wall(against(L, 'shelf', { content: 'pottery', wood: t.wood }), {});
  L.rug(Math.min(2.6, w * 0.6), Math.min(1.8, d * 0.5), t.rug, 0, -0.1);
  pictures(L, t, 2); wallLights(L, t, 'torch', 3); plants(L, t, 0);
};
