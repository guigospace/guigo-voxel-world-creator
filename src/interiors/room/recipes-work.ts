import { against, dining, onTop, sales } from './groups.js';
import { ceilingLights, floorCandles, pictures, plants, supplies, wallLights } from './details.js';
import type { Part, Side } from './geometry.js';
import type { Recipe } from './recipe.js';

export const tavernHall: Recipe = (L, t) => {
  const { width: w, depth: d, height: h } = L.o, rack = { columns: 1, rows: h > 1.7 ? 2 : 1, wood: t.wood };
  const bar = (width: number, stools: boolean): (() => boolean) => () => width >= 1.2 && L.wall(sales(L, t, width, { goods: 'bar', back: 'barrel-rack', backParams: rack, stools }), { side: ['back', 'left', 'right'], at: w > 7 ? 'center' : 'corner' });
  L.first(() => d >= 5 && bar(Math.min(4.8, w - 2.2), true)(), () => d >= 3.6 && bar(Math.min(2.4, w - 1), true)(), () => L.area > 9 && bar(1.2, false)(), () => L.wall(against(L, 'barrel-rack', { ...rack, columns: 1 }, 0.4), { at: 'corner' }));
  if (L.area > 16) L.wall(against(L, 'fireplace', { width: L.area > 50 ? 2.2 : 1.6, height: h, stone: t.stone, wood: t.wood }, 0.6), { side: ['left', 'right', 'back'], at: 'center' });
  if (L.area > 40) L.wall([against(L, 'piano', { wood: t.wood }, 0), { asset: 'stool', params: { wood: t.wood }, z: 1.0 }], { side: ['left', 'right'] });
  const deep = d >= 5 ? 2.6 : L.count('counter') ? 1.6 : 0.4, zone = { x: 0, z: deep / 2, width: w - 0.2, depth: d - deep };
  const long = (): ReturnType<typeof dining> => dining(t, { width: 1.8, depth: 0.8, seats: 'bench', setting: 'home', style: 'rustic' }), round = (): ReturnType<typeof dining> => dining(t, { width: 1, round: true, seats: t.poor ? 'stool' : 'chair', setting: 'tavern', style: 'rustic' });
  if (L.area > 14) L.rows((i, j) => ((i + j) % 3 === 2 ? long() : round()), zone, 2.75, 2.55);
  // fill what the regular rows could not use
  for (let i = 0; i < 1 + L.area / 40; i++) L.first(() => L.center(round(), { z: d * 0.15 }), () => L.center(dining(t, { width: 0.8, round: true, seats: 'stool', setting: 'tavern' }), { z: d * 0.1 }), () => i === 0 && L.wall([{ asset: 'table', params: { width: 0.7, depth: 0.5, wood: t.wood }, z: 0.25 }, { asset: 'stool', params: { wood: t.wood }, z: 0.76 }, onTop('table-setting', { style: 'tavern', width: 0.5, depth: 0.4 }, 0, 0.75, 0.25)], {}));
  supplies(L, t, 1 + Math.floor(L.area / 20), ['barrel', 'barrel', 'crate']);
  ceilingLights(L, t, 'wheel'); pictures(L, t, 1 + Math.floor(L.area / 25)); wallLights(L, t, t.rich ? 'sconce' : 'torch', 4);
};

export const shop: Recipe = (L, t) => {
  const { width: w, depth: d, height: h } = L.o, goods = L.rng.pick(['pottery', 'potions', 'mixed', 'food', 'tools'] as const), shelf = { width: 1.2, content: goods, wood: t.wood, height: Math.min(1.9, h) };
  // the low shelf still fits under the windows of the back wall
  const till = (width: number): (() => boolean) => () => width >= 1 && [[shelf.height, ['back']], [0.85, ['back']], [shelf.height, ['left', 'right']]].some(([height, side]) =>
    L.wall(sales(L, t, width, { goods: 'shop', back: 'shelf', backParams: { ...shelf, height: height as number, width: Math.min(1.2, width) }, stools: false }), { side: side as Side[], at: 'center' }));
  L.first(till(Math.min(4.2, w - 1.4)), till(Math.min(2.4, w - 1)), till(1.2), () => L.wall([{ asset: 'counter', params: { width: 1, wood: t.wood }, z: 0.35 }], { side: 'back', at: 'corner' }));
  L.fillWall((i) => against(L, 'shelf', { ...shelf, content: i % 2 ? 'mixed' : goods }, 0.5), Math.round(L.area / 6), { side: ['left', 'right'], at: 'any' });
  if (L.area > 26) L.rows((i, j) => ((i + j) % 2 ? [{ asset: 'table', label: 'goods-table', params: { width: 1.3, depth: 0.8, wood: t.wood } }, onTop('table-setting', { style: 'home', width: 1.1, depth: 0.6 }, 0, 0.75, 0)] : [{ asset: 'display-case', params: { wood: t.wood, content: L.rng.pick(['jewels', 'sword', 'relic']) } }]), { x: 0, z: d * 0.14, width: w - 2.6, depth: d - 4.4 }, 2.6, 2);
  else if (L.area > 12) L.center([{ asset: 'display-case', params: { wood: t.wood, width: 1 } }], { z: d * 0.1, rotations: [0, 90], within: 1.6 });
  supplies(L, t, 1 + Math.floor(L.area / 10));
  if (L.area > 8) L.rug(1.4, 1.2, t.rug, 0, d / 2 - 0.9);
  if (L.area > 14) L.wall(against(L, 'mirror', { frame: t.wood }), {});
  L.wall({ asset: 'wall-shelf', params: { content: goods, wood: t.wood }, y: 1.35, z: 0.125 }, {});
  ceilingLights(L, t); pictures(L, t, 1); plants(L, t, 1);
};

export const smithy: Recipe = (L, t) => {
  const { height: h, width: w, depth: d } = L.o, forge = (bellows: boolean, front: number) => against(L, 'forge', { height: h, bellows, stone: t.rich ? 'castle_stone' : 'dark_stone_bricks' }, front);
  L.first(
    () => h >= 1.8 && L.wall([{ ...forge(true, 0) }, { asset: 'anvil', params: { hot: true }, x: -0.3, z: 2.1 }], { side: ['back', 'left', 'right'], at: 'center' }),
    () => h >= 1.8 && L.wall(forge(false, 0.45), { at: 'corner' }));
  if (!L.count('anvil')) L.center([{ asset: 'anvil', params: { hot: L.count('forge') > 0 } }], { rotations: [0, 90] });
  if (L.area > 60) L.wall([forge(true, 0), { asset: 'anvil', params: { hot: true }, x: -0.3, z: 2.1 }], {});
  L.wall(against(L, 'workbench', { wood: t.wood, toolBoard: h >= 1.95, width: L.area > 14 ? 1.6 : 1 }, 0.55), { side: ['left', 'right', 'back'], at: 'any' });
  L.fillWall((i) => against(L, 'weapon-rack', { wood: t.wood, weapons: (['mixed', 'swords', 'axes', 'spears'] as const)[i % 4]! }), Math.round(L.area / 14), {});
  if (L.area > 10) L.wall(against(L, 'shelf', { content: 'tools', wood: t.wood, height: Math.min(1.8, h) }), {});
  if (L.area > 16) L.wall(against(L, 'armor-stand', {}, 0.4), { at: 'corner' });
  if (L.area > 30) L.center([{ asset: 'table', params: { width: 1.6, depth: 0.8, style: 'rustic', wood: t.wood } }, { asset: 'stool', params: { wood: t.wood }, z: 0.66, rot: 180 }], { x: w * 0.25, z: d * 0.2, rotations: [90, 0] });
  if (L.area > 9) L.wall(against(L, 'feed-trough', { content: 'water', width: 0.9 }, 0, { label: 'quench-trough' }), {});
  supplies(L, t, 1 + Math.floor(L.area / 10), ['barrel', 'crate', 'crate']);
  if (L.area < 8) L.wall({ asset: 'wall-shelf', params: { content: 'tools', wood: t.wood }, y: 1.35, z: 0.125 }, {});
  wallLights(L, t, 'torch', 4);
};

export const workshop: Recipe = (L, t) => {
  const { height: h, width: w, depth: d } = L.o, bench = (width: number) => against(L, 'workbench', { width, toolBoard: h >= 1.95, wood: t.wood }, 0.55);
  L.first(() => L.area > 10 && L.wall(bench(2), { side: ['back', 'left', 'right'], at: 'center' }), () => L.wall(bench(1.2), { side: ['back', 'left', 'right'] }), () => L.wall(bench(1), {}));
  if (L.area > 12) L.wall([{ asset: 'loom', params: { cloth: t.cloth, wood: t.wood }, z: 0.55 }, { asset: 'stool', params: { wood: t.wood }, z: 1.45 }], {});
  L.fillWall((i) => (i % 2 ? bench(1.6) : against(L, 'shelf', { content: i % 4 ? 'mixed' : 'tools', wood: t.wood, height: Math.min(1.8, h) })), Math.round(L.area / 9), {});
  const table = (width: number) => [{ asset: 'table', params: { width, depth: 0.9, style: 'rustic', wood: t.wood } }, onTop('table-setting', { style: 'maps', width: 0.9, depth: 0.6 }, -width / 2 + 0.6, 0.75, 0), { asset: 'stool', params: { wood: t.wood }, z: 0.72, rot: 180, optional: true }];
  if (L.area > 45) L.rows(() => table(2), { x: 0, z: 0.2, width: w - 3, depth: d - 3.4 }, 3.4, 2.8); else if (L.area > 9) L.first(() => L.center(table(1.6), { rotations: [0, 90], within: 1.5 }), () => L.center(table(1.2), { rotations: [0, 90], within: 1.5 }));
  supplies(L, t, 2 + Math.floor(L.area / 10), ['crate', 'barrel', 'crate']);
  if (L.area < 9) L.wall({ asset: 'wall-shelf', params: { content: 'tools', wood: t.wood }, y: 1.35, z: 0.125 }, {});
  ceilingLights(L, t, 'wheel'); wallLights(L, t, 'torch', 5);
};

export const storage: Recipe = (L, t) => {
  const { width: w, depth: d, height: h } = L.o, height = Math.min(L.area > 40 ? 2.3 : 1.8, h), shelf = (i: number) => ({ width: 1.2, height, wood: t.wood, content: (['mixed', 'pottery', 'food', 'tools'] as const)[i % 4]! });
  if (L.area > 12) L.wall(against(L, 'barrel-rack', { columns: Math.min(4, Math.max(1, Math.floor(w / 2.2))), rows: h > 1.7 ? 2 : 1, wood: t.wood }), { side: ['back', 'left', 'right'], at: 'center' });
  if (w >= 5.5 && d >= 5.5) L.rows((i, j) => [-1, 1].map((s) => ({ asset: 'shelf', params: shelf(i + j), z: s * 0.225, rot: s < 0 ? 180 : 0 })), { x: 0, z: 0.1, width: w - 4.2, depth: d - 4 }, 1.25, 2);
  L.fillWall((i) => against(L, 'shelf', { ...shelf(i), width: L.area < 6 ? 0.9 : 1.2 }), Math.round(1 + L.area / 7), { at: L.area < 12 ? 'corner' : 'any' });
  L.wall(against(L, 'chest', { wood: t.wood }), {});
  supplies(L, t, Math.round(2 + L.area / 5));
  wallLights(L, t, 'torch', 5);
};

export const alchemyLab: Recipe = (L, t) => {
  const { height: h, width: w, depth: d } = L.o, liquid = L.rng.pick(['crystal_green', 'crystal_purple', 'crystal_blue']);
  L.first(() => L.wall(against(L, 'alchemy-table', { liquid, wood: t.wood, width: L.area > 14 ? 2 : 1.6 }, 0.55), { side: ['back', 'left', 'right'], at: 'center' }), () => L.wall(against(L, 'alchemy-table', { liquid, width: 1.2 }, 0.45), {}));
  L.first(() => L.area > 9 && L.center([{ asset: 'cauldron', params: { liquid, radius: L.area > 20 ? 0.55 : 0.4 } }], { z: 0.1, within: 1.4 }), () => L.wall({ asset: 'cauldron', params: { liquid, radius: 0.3 }, z: 0.45 }, { at: 'corner' }));
  L.fillWall((i) => against(L, i % 2 ? 'bookshelf' : 'shelf', i % 2 ? { wood: t.wood, height: Math.min(2, h) } : { content: 'potions', wood: t.wood, height: Math.min(1.8, h) }, 0.5), Math.round(1 + L.area / 8), {});
  if (L.area > 8) L.wall([{ asset: 'lectern', params: { book: 'magic', wood: t.wood }, z: 0.4, front: 0.45 }], { at: 'corner' });
  if (L.area > 16) L.wall({ asset: 'globe', params: { wood: t.wood }, z: 0.45 }, { at: 'corner' });
  if (L.area > 24) L.wall(against(L, 'mirror', { frame: 'gold', glass: 'magic_glow' }, 0.6), {});
  if (L.area > 45) L.rows((): Part[] => [{ asset: 'alchemy-table', params: { liquid, wood: t.wood } }, { asset: 'stool', params: { wood: t.wood }, z: 0.68, rot: 180 }], { x: 0, z: 0, width: w - 3, depth: d - 3 }, 3.6, 2.8);
  L.wall({ asset: 'wall-shelf', params: { content: 'potions', wood: t.wood }, y: 1.35, z: 0.125 }, {});
  for (let i = 0; i < 1 + L.area / 12; i++) L.wall({ asset: 'book-stack', params: { height: L.rng.pick([0.3, 0.5]), candle: true }, z: 0.25 }, { at: 'any' });
  L.rug(1.8, 1.8, { style: 'round', color: '#5B3A78', border: '#B79AE0' }, 0, 0.1);
  supplies(L, t, 1 + Math.floor(L.area / 25), ['sack', 'barrel']); floorCandles(L, t, L.area > 14 ? [[-1.2, -0.9], [1.2, -0.9]] : []); wallLights(L, t, 'torch', 5);
};

export const stableStalls: Recipe = (L, t) => {
  const { width: w, depth: d } = L.o, cell = 1.8;
  /** Row of stalls along one wall. */
  const row = (side: 'back' | 'left' | 'right', length: number, from: number, deep: number): void => {
    const n = Math.max(1, Math.floor(length / cell + 0.01)), step = length / n;
    for (let i = 0; i < n; i++) {
      const at = from + (i + 0.5) * step;
      L.wall([against(L, 'feed-trough', { width: Math.min(1.2, step - 0.5), content: i % 3 === 2 ? 'water' : 'hay' }, 0), { asset: 'rug', label: 'straw', params: { width: step - 0.35, depth: deep - 0.7, style: 'striped', color: 'hay', border: '#C9A548' }, z: 0.6 + (deep - 0.7) / 2, flat: true, optional: true }], { side, at });
      if (i) L.wall({ asset: 'stall-divider', params: { length: deep, wood: t.wood }, z: deep / 2 }, { side, at: from + i * step });
    }
  };
  if (w >= 6.4 && d >= 5) { row('left', d, -d / 2, 2.2); row('right', d, -d / 2, 2.2); L.wall([{ asset: 'hay-bale', params: { stack: 3 }, z: 0.28 }], { side: 'back', at: 'center' }); }
  else row('back', w, -w / 2, Math.max(1, Math.min(2.4, d - 1.4)));
  L.fillWall((i) => ({ asset: 'hay-bale', params: { stack: i % 2 ? 1 : 2 }, z: 0.28 }), Math.round(1 + L.area / 14), { side: ['back', 'front', 'left', 'right'], at: 'corner' });
  if (L.area > 20) L.wall(against(L, 'shelf', { content: 'tools', wood: t.wood, width: 0.9 }, 0.4), { side: ['back', 'front', 'left', 'right'] });
  supplies(L, t, 1 + Math.floor(L.area / 16), ['barrel', 'sack', 'crate']); wallLights(L, t, 'torch', 5);
};
