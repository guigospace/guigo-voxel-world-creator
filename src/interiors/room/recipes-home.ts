import { against, bedside, dining, hearth, onTop, sideBed, writing } from './groups.js';
import { ceilingLights, pictures, plants, supplies, wallLights } from './details.js';
import type { Recipe } from './recipe.js';

export const bedroom: Recipe = (L, t) => {
  const { width: w, depth: d, height: h } = L.o, single = t.poor ? { style: 'straw' } : { style: 'simple' };
  L.first(
    () => t.rich && w >= 4 && d >= 4 && h >= 2.3 && L.wall(bedside(L, t, { width: 1.8, length: 2.2, style: 'canopy' }, true, true), { side: 'back', at: 'center' }),
    () => !t.poor && w >= 3 && d >= 3 && L.wall(bedside(L, t, { width: 1.6, style: t.rich ? 'noble' : 'simple' }, true, d >= 3.6), { side: ['back', 'left', 'right'], at: 'center' }),
    () => w >= 2.4 && d >= 2.8 && L.wall(bedside(L, t, single, true, false), { side: ['back', 'left', 'right'], at: 'corner' }),
    () => L.wall(sideBed(L, t, single), { side: ['back', 'left', 'right'], at: 'corner' }),
    () => L.wall(sideBed(L, t, { ...single, width: 0.8, length: 1.5 }), { at: 'corner' }),
  );
  if (L.area > 26 && t.rich) L.wall(hearth(L, t, { width: 1.6, sofa: L.area > 45, chairs: true }), { side: ['left', 'right'], at: 'center' });
  L.wall(against(L, 'wardrobe', { wood: t.wood, noble: t.rich, width: L.area < 8 ? 0.8 : 1.2, height: Math.min(2, h - 0.1) }, 0.6), { side: ['left', 'right', 'back'], at: 'corner' });
  if (L.area > 9) L.wall([against(L, 'dresser', { wood: t.wood }), { asset: 'mirror', params: { style: 'wall', frame: t.metal }, y: 1.1, z: 0.05, optional: true }, onTop('candle', { style: 'trio' }, -0.35, 0.85, 0.25)], {});
  if (L.area > 13) L.wall(writing(L, t, 1.1), {});
  if (L.area > 11) L.wall(against(L, 'wash-stand', { wood: t.wood }), {});
  L.rug(Math.min(2.2, w * 0.55), Math.min(1.6, d * 0.4), t.rug, 0, d > 3.5 ? 0.3 : 0.1);
  if (L.area > 16 && L.rng.chance(t.clutter * 0.7)) L.wall(against(L, 'cradle', { wood: t.wood, quilt: t.quilt }, 0), { at: 'any' });
  if (L.area < 6 && h > 2) L.wall({ asset: 'wall-shelf', params: { width: 0.7, wood: t.wood }, y: 1.35, z: 0.125 }, {});
  pictures(L, t, L.area > 9 ? 2 : 1); plants(L, t, L.area > 12 ? 1 : 0);
  if (L.area > 30) ceilingLights(L, t);
  if (t.rich) wallLights(L, t, 'sconce', 4);
};

export const kitchen: Recipe = (L, t) => {
  const { width: w, height: h } = L.o, cabinet = { wood: t.poor ? 'worn_wood' : t.rich ? 'painted_white' : L.rng.pick(['painted_green', 'painted_blue', 'polished_oak']) };
  L.first(
    () => L.area > 12 && h >= 2 && L.wall(against(L, 'fireplace', { width: 1.8, height: h, pot: true, stone: t.stone, wood: t.wood }, 0.7), { side: ['back', 'left', 'right'], at: 'center' }),
    () => L.wall(against(L, 'stove', { height: h }, 0.6), { side: ['back', 'left', 'right'], at: 'center' }),
    () => L.wall(against(L, 'stove', { height: h }, 0.45), {}),
  );
  if (L.area > 24) L.wall(against(L, 'stove', { style: 'brick', height: h }, 0.7), { side: ['left', 'right', 'back'], at: 'center' });
  const upper = h >= 1.95;
  L.fillWall((i) => (i === 1 ? against(L, 'pantry-shelf', { width: 1, wood: t.wood }, 0.55) : against(L, 'kitchen-cabinet', { ...cabinet, upper, width: 1 }, 0.55)), Math.round(1 + L.area / 6), { side: ['back', 'left', 'right'], at: 'center' });
  if (L.area > 9) L.first(
    () => L.area > 40 && L.rows(() => [{ asset: 'table', params: { width: 2.4, depth: 1, style: 'rustic', wood: t.wood } }, onTop('table-setting', { width: 2.1, depth: 0.8, style: 'home' }, 0, 0.75, 0)], { x: 0, z: 0.2, width: w - 3.4, depth: L.o.depth - 4 }, 3.6, 2.4) > 0,
    () => L.center([{ asset: 'table', params: { width: 1.4, depth: 0.8, style: 'rustic', wood: t.wood } }, onTop('table-setting', { width: 1.1, depth: 0.6 }, 0, 0.75, 0), { asset: 'stool', params: { wood: t.wood }, x: -0.95, optional: true }], { z: 0.1, rotations: [0, 90], within: 1.6 }),
    () => L.center([{ asset: 'table', params: { width: 0.8, depth: 0.6, wood: t.wood } }], { rotations: [0], within: 1.2 }),
  );
  if (L.area > 7) L.wall(against(L, 'wash-stand', { wood: t.wood }), { at: 'any' });
  if (L.area > 14) L.wall(against(L, 'barrel-rack', { columns: 1, rows: 2, wood: t.wood }), { at: 'corner' });
  supplies(L, t, Math.round(1 + L.area / 9), ['barrel', 'sack', 'sack', 'crate']);
  L.wall({ asset: 'wall-shelf', params: { width: 0.9, content: 'pottery', wood: t.wood }, y: 1.4, z: 0.125 }, {});
  if (L.area > 30) ceilingLights(L, t, 'wheel');
};

export const livingRoom: Recipe = (L, t) => {
  const { width: w, depth: d, height: h } = L.o, side = ['back', 'left', 'right'] as const;
  L.first(
    () => w >= 4 && d >= 4 && L.wall(hearth(L, t, { width: 1.6, sofa: true, chairs: true }), { side: [...side], at: 'center' }),
    () => L.wall(hearth(L, t, { width: 1.4, sofa: false, chairs: true }), { side: [...side], at: 'center' }),
    () => L.wall([against(L, 'fireplace', { width: 1.1, height: h, stone: t.stone, wood: t.wood }, 0.45)], { side: [...side], at: 'corner' }),
  );
  if (L.count('sofa') + L.count('armchair') === 0) L.wall(against(L, 'armchair', { cloth: t.cloth, wood: t.wood }, 0.3), { at: 'corner' });
  const extra = Math.floor(L.area / 60);
  for (let i = 0; i < extra; i++) L.wall([against(L, 'sofa', { cloth: t.cloth, pillow: t.accent, wood: t.wood }, 0), { asset: 'table', label: 'coffee-table', params: { width: 1, depth: 0.55, height: 0.45, wood: t.wood }, z: 1.65 }, { asset: 'rug', params: { ...t.rug, width: 2.2, depth: 1.5 }, z: 1.65, flat: true, optional: true }], { side: ['left', 'right'] });
  if (L.area > 9) L.wall(against(L, 'bookshelf', { wood: t.wood, height: Math.min(2, h - 0.1), fill: t.poor ? 0.4 : 0.9 }), {});
  if (L.area > 14 && !t.poor) L.wall([against(L, 'piano', { wood: t.wood }, 0), { asset: 'stool', params: { wood: t.wood, cushion: true, cloth: t.cloth }, z: 1.0 }], {});
  if (L.area > 12 && !t.poor && h >= 2.15) L.wall(against(L, 'clock', { wood: t.wood }, 0.3), {});
  if (L.area > 20) L.center(dining(t, { width: 1.1, round: true, setting: 'tea' }), { x: w * 0.25, z: d * 0.2, within: d });
  if (L.area > 10) L.wall([against(L, 'dresser', { wood: t.wood, width: 1.2 }), onTop('candle', { style: 'trio' }, 0.4, 0.85, 0.25), onTop('plant-pot', { plant: 'flowers', height: 0.35 }, -0.4, 0.85, 0.25)], {});
  pictures(L, t, 1 + Math.floor(L.area / 8)); plants(L, t, 1 + Math.floor(L.area / 14));
  if (L.area > 25) ceilingLights(L, t);
  if (!t.poor) wallLights(L, t, 'sconce', 4);
};

export const diningRoom: Recipe = (L, t) => {
  const { width: w, depth: d, height: h } = L.o, along = w >= d, long = Math.max(w, d), short = Math.min(w, d);
  const table = (width: number): (() => boolean) => () => width >= 0.8 && L.center(dining(t, { width, depth: t.rich ? 1.1 : 0.9, heads: true }), { z: -0.15, rotations: along ? [0, 90] : [90, 0], within: 1.2 });
  if (short > 7 && long > 7) L.rows(() => dining(t, { width: Math.min(3, w - 3), depth: 0.9, heads: true }), { x: 0, z: -0.3, width: w - 1.5, depth: d - 2.2 }, 5, 3.4);
  else L.first(table(Math.min(4.8, long - 2.6)), table(Math.min(2.4, long - 2.6)), table(1.4),
    () => L.center(dining(t, { width: 0.9, round: true }), { z: -0.2, within: 1 }),
    () => L.center(dining(t, { width: 0.7, round: true, seats: 'stool' }), { z: -0.4, within: 1 }),
    () => L.wall([{ asset: 'table', params: { width: 0.9, depth: 0.6, wood: t.wood }, z: 0.3 }, { asset: 'stool', params: { wood: t.wood }, z: 0.86 }, onTop('table-setting', { width: 0.7, depth: 0.5 }, 0, 0.75, 0.3)], {}));
  if (L.area > 6) L.rug(along ? Math.min(5, w * 0.7) : Math.min(2.6, w * 0.6), along ? Math.min(2.6, d * 0.55) : Math.min(5, d * 0.6), t.rug, 0, -0.15);
  if (L.area > 16) L.wall(against(L, 'fireplace', { height: h, stone: t.stone, wood: t.wood }, 0.5), { side: ['back', 'left', 'right'], at: 'center' });
  L.wall([against(L, 'dresser', { wood: t.wood, width: L.area > 14 ? 1.4 : 0.8 }, 0.45), onTop('candle', { style: 'trio' }, 0.2, 0.85, 0.25)], { side: ['left', 'right', 'back'] });
  if (L.area > 10) L.wall(against(L, 'kitchen-cabinet', { wood: t.wood, upper: h > 1.95 }), {});
  if (L.area > 30) L.fillWall(() => against(L, 'display-case', { wood: t.wood }), 2, {});
  ceilingLights(L, t); pictures(L, t, 1 + Math.floor(L.area / 8)); plants(L, t, 1 + Math.floor(L.area / 20));
};

export const study: Recipe = (L, t) => {
  const { width: w, depth: d, height: h } = L.o, shelf = { wood: t.wood, height: Math.min(2.4, h - 0.1) };
  L.first(
    () => w >= 3.4 && d >= 3.4 && L.center([{ asset: 'desk', params: { width: 1.5, wood: t.wood }, rot: 180 }, { asset: 'chair', params: { style: t.seat, wood: t.wood, cloth: t.cloth }, x: 0.3, z: -0.65 }], { z: -d * 0.12, within: 0.8 }),
    () => L.wall(writing(L, t, 1.3), { side: ['back', 'left', 'right'], at: 'center' }),
    () => L.wall(writing(L, t, 0.9, false), {}),
  );
  L.fillWall((i) => against(L, 'bookshelf', { ...shelf, width: i % 2 ? 0.9 : 1.2 }), Math.round(1 + L.area / 6), { side: ['back', 'left', 'right'], at: 'center' });
  if (L.area > 18 && h >= 2) L.wall(hearth(L, t, { width: 1.5, sofa: false, chairs: true }), { side: ['left', 'right', 'back'], at: 'center' });
  L.wall({ asset: 'globe', params: { wood: t.wood }, z: 0.45 }, { at: 'corner' });
  if (L.area > 10) L.wall({ asset: 'armchair', params: { cloth: 'leather', wood: t.wood }, z: 0.5 }, { at: 'corner' });
  if (L.area > 12 && t.rich && h > 2.15) L.wall(against(L, 'clock', { wood: t.wood }, 0.3), {});
  if (L.area > 9) L.wall({ asset: 'book-stack', params: { height: 0.5, candle: true }, z: 0.25 }, {});
  L.rug(Math.min(2.6, w * 0.6), Math.min(1.9, d * 0.5), t.rug, 0, -d * 0.1);
  pictures(L, t, 1 + Math.floor(L.area / 10)); plants(L, t, 1);
  if (L.area > 25) ceilingLights(L, t);
};

export const bathroom: Recipe = (L, t) => {
  const style = t.rich ? 'marble' : t.poor ? 'wood' : L.rng.pick(['wood', 'copper']), tub = (width: number): (() => boolean) => () => L.wall(against(L, 'bathtub', { style, width }, 0.45), { side: ['back', 'left', 'right'], at: L.area > 8 ? 'center' : 'corner' });
  L.first(tub(1.6), tub(1.2));
  for (let i = 1; i < Math.min(4, L.area / 22); i++) tub(1.6)();
  L.wall([against(L, 'wash-stand', { wood: t.rich ? 'painted_white' : t.wood }, 0.45), { asset: 'mirror', params: { style: 'wall', frame: t.metal }, y: 1.2, z: 0.05, optional: true }], { side: ['left', 'right', 'back'] });
  L.wall(against(L, 'privy', { wood: t.wood }, 0.4), { at: 'corner' });
  if (L.area > 7) L.wall(against(L, 'shelf', { width: 0.8, content: 'pottery', wood: t.wood, height: Math.min(1.8, L.o.height) }), {});
  if (L.area > 9) L.wall({ asset: 'stool', params: { wood: t.wood }, z: 0.25 }, {});
  if (L.area > 12) L.wall(against(L, 'mirror', { frame: t.wood }, 0.5), {});
  L.rug(1.2, 0.8, { color: '#8FB0C4', border: '#F0EBDD', style: 'striped' }, 0, 0);
  plants(L, t, 1 + Math.floor(L.area / 12)); wallLights(L, t, 'sconce', 4);
};

export const childrenRoom: Recipe = (L, t) => {
  const wood = t.rich ? 'painted_white' : t.poor ? t.wood : L.rng.pick(['painted_white', 'painted_blue', 'polished_pine']), quilt = t.poor ? 'canvas' : 'quilt_patchwork', beds = Math.min(6, Math.max(1, Math.round(L.area / 9)));
  if (L.area > 14 && L.o.height >= 2) L.wall(against(L, 'bunk-bed', { wood, quilt, length: 1.7 }, 0), { side: ['back', 'left', 'right'], at: 'corner' });
  for (let i = L.count('bunk-bed'); i < beds; i++) L.first(
    () => L.wall([{ asset: 'bed', params: { width: 0.8, length: 1.5, wood, quilt }, z: 0.75 }, { asset: 'dresser', label: 'nightstand', params: { width: 0.4, height: 0.5, wood }, x: 0.63, z: 0.25, optional: true }], { side: ['back', 'left', 'right'], at: 'corner' }),
    () => L.wall({ asset: 'bed', params: { width: 0.8, length: 1.5, wood, quilt }, z: 0.4, rot: 90 }, { at: 'corner' }));
  L.wall(against(L, 'chest', { wood, metal: 'cloth_blue', open: L.area > 8, content: 'clothes' }, 0.4, { label: 'toy-chest' }), {});
  L.center([{ asset: 'rocking-horse', params: { saddle: t.poor ? 'leather' : 'cloth_red', wood: t.poor ? 'worn_wood' : 'polished_pine' } }], { x: L.o.width * 0.2, z: -0.1, rotations: [270, 0, 90] });
  if (L.area > 7) L.wall(against(L, 'bookshelf', { height: 1, wood, width: 0.9 }), {});
  if (L.area > 9) L.center([{ asset: 'table', params: { width: 0.8, depth: 0.6, height: 0.5, wood } }, { asset: 'stool', params: { height: 0.3, wood }, z: 0.56, optional: true }, { asset: 'stool', params: { height: 0.3, wood }, z: -0.56, optional: true }], { x: -L.o.width * 0.2, z: 0.2 });
  if (L.area > 11) L.wall(against(L, 'wardrobe', { width: 0.9, height: 1.8, wood }), {});
  if (L.area > 13) L.wall(against(L, 'cradle', { wood }, 0), {});
  L.rug(1.7, 1.7, { style: 'round', color: '#4F86B0', border: '#F2D27A' }, 0, -0.1);
  L.wall({ asset: 'wall-shelf', params: { width: 0.8, content: 'books', wood }, y: 1.3, z: 0.125 }, {});
  pictures(L, t, 2); plants(L, t, 1);
};
