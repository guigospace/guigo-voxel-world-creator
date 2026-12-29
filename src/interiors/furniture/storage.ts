import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import { books, drawer, flat, GOLD, half, IRON, legs, panel, shade, STEEL, trinket, VOXEL, vox, woodParam, type Trinket } from '../helpers.js';

export const wardrobe = defineModel({
  id: 'wardrobe', name: 'Wardrobe', category: 'furniture', tags: ['bedroom', 'storage', 'clothes'],
  description: 'Tall two-door wardrobe for bedrooms, back against a wall.',
  params: { width: { type: 'number', default: 1.2, min: 0.7, max: 2, description: 'Width in metres' }, height: { type: 'number', default: 2, min: 1.5, max: 2.6, description: 'Height in metres' }, wood: woodParam(), noble: { type: 'boolean', default: false, description: 'Cornice and gold details' } },
  presets: { noble: { description: 'Mahogany with gold', params: { wood: 'polished_mahogany', noble: true, width: 1.4, height: 2.2 } }, blue: { description: 'Painted farmhouse wardrobe', params: { wood: 'painted_blue' } } },
  footprint: (p) => ({ width: p.width, depth: 0.6, height: p.height }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Wardrobe'), w = half(p.width), h = vox(p.height), trim = shade(p.wood, 0.72), light = shade(p.wood, 1.12);
    b.part('feet'); legs(b, w - 1, 4, 2, trim, 2);
    b.part('body').box([-w + 1, 2, -6], [w - 1, h - 2, 5], p.wood);
    b.part('cornice').box([-w, h - 2, -6], [w, h - 1, 6], trim).box([-w, h - 1, -6], [w, h, 6], flat(trim)).box([-w, 2, -6], [w, 4, 6], trim);
    b.part('doors');
    for (const [x0, x1] of [[-w + 1, 0], [0, w - 1]] as const) { panel(b, x0, 10, x1, h - 2, 4, trim, p.wood); panel(b, x0 + 2, Math.round(h * 0.55), x1 - 2, h - 4, 4, light, light); panel(b, x0 + 2, 12, x1 - 2, Math.round(h * 0.55) - 2, 4, light, light); }
    drawer(b, -w + 1, 4, w - 1, 10, 4, trim, p.wood, p.noble ? GOLD : IRON);
    b.box([1, Math.round(h * 0.52), 5], [2, Math.round(h * 0.52) + 2, 6], p.noble ? GOLD : IRON, { mirror: 'x' });
    if (p.noble) b.part('gold').box([-w, h - 2, 5], [w, h - 1, 6], GOLD).box([-w, 3, 5], [w, 4, 6], GOLD);
    b.anchor('open', 'storage', [0, 0, 12], 180);
    return b.done();
  },
});

export const dresser = defineModel({
  id: 'dresser', name: 'Dresser', category: 'furniture', tags: ['bedroom', 'storage', 'drawers', 'nightstand'],
  description: 'Chest of drawers, or a nightstand when narrow (preset nightstand). Objects can stand on top at y = height.',
  params: { width: { type: 'number', default: 1, min: 0.4, max: 1.8, description: 'Width in metres' }, height: { type: 'number', default: 0.85, min: 0.45, max: 1.2, description: 'Height in metres' }, wood: woodParam() },
  presets: { nightstand: { description: 'Bedside table', params: { width: 0.45, height: 0.55 } }, noble: { description: 'Wide mahogany dresser', params: { width: 1.4, wood: 'polished_mahogany' } } },
  footprint: (p) => ({ width: p.width, depth: 0.5, height: p.height }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Dresser'), w = half(p.width), h = vox(p.height), trim = shade(p.wood, 0.72), rows = Math.max(1, Math.round((h - 3) / 5)), cols = p.width > 0.9 ? 2 : 1;
    b.part('feet'); legs(b, w, 4, 2, trim, w > 5 ? 2 : 1);
    b.part('body').box([-w, 2, -5], [w, h - 1, 4], p.wood);
    b.part('drawers');
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
      drawer(b, Math.round(-w + (c * 2 * w) / cols), 2 + Math.round((r * (h - 3)) / rows), Math.round(-w + ((c + 1) * 2 * w) / cols), 2 + Math.round(((r + 1) * (h - 3)) / rows), 3, trim, p.wood);
    b.part('top').box([-w, h - 1, -5], [w, h, 5], flat(shade(p.wood, 1.1)));
    b.anchor('open', 'storage', [0, 0, 11], 180);
    return b.done();
  },
});

export const chest = defineModel({
  id: 'chest', name: 'Chest', category: 'furniture', tags: ['loot', 'treasure', 'storage', 'dungeon'],
  description: 'Chest with iron bands and a rounded lid; the classic loot container. Open it to show gold.',
  params: {
    width: { type: 'number', default: 0.9, min: 0.6, max: 1.4, description: 'Width in metres' }, wood: woodParam(),
    metal: { type: 'texture', default: IRON, description: 'Bands and lock texture' },
    open: { type: 'boolean', default: false, description: 'Lid raised' }, content: { type: 'enum', default: 'gold', options: ['empty', 'gold', 'clothes'], description: 'What is inside when open' },
  },
  presets: { treasure: { description: 'Open and full of gold', params: { open: true, metal: 'gold', wood: 'polished_mahogany' } }, plain: { description: 'Old trunk', params: { wood: 'worn_wood' } } },
  footprint: (p) => ({ width: p.width, depth: 0.6, height: p.open ? 0.95 : 0.65 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(VOXEL, 'Chest'), w = half(p.width), bands = [-w + 2, w - 4];
    b.part('body').box([-w, 0, -5], [w, 8, 5], p.wood).box([-w, 0, -5], [w, 1, 5], shade(p.wood, 0.7));
    for (const x of bands) b.box([x, 0, -5], [x + 2, 8, 5], p.metal, { mode: 'paint' });
    b.box([-w, 7, -5], [w, 8, 5], p.metal, { mode: 'paint' });
    const lid = (y: number, z0: number, z1: number): void => { for (const [x0, x1, t] of [[-w, w, p.wood], [bands[0]!, bands[0]! + 2, p.metal], [bands[1]!, bands[1]! + 2, p.metal]] as const) b.box([x0, y, z0], [x1, y + 1, z1], t); };
    b.part('lid');
    if (!p.open) { lid(8, -5, 5); lid(9, -5, 5); lid(10, -4, 4); lid(11, -3, 3); }
    else {
      b.carve([-w + 1, 3, -4], [w - 1, 8, 4]);
      for (const [x0, x1, t] of [[-w, w, p.wood], [bands[0]!, bands[0]! + 2, p.metal], [bands[1]!, bands[1]! + 2, p.metal]] as const) b.box([x0, 8, -6], [x1, 17, -4], t).box([x0, 9, -4], [x1, 16, -3], shade(t, 0.75));
      b.part('content');
      if (p.content === 'gold') {
        b.box([-w + 1, 3, -4], [w - 1, 6, 4], 'gold').ellipsoid([0, 6, 0], [w * 0.6, 2, 3], 'gold');
        for (let i = 0; i < 5; i++) b.cells([[rng.int(-w + 2, w - 3), 7, rng.int(-2, 3)]], rng.pick(['#D8433B', '#4FA3E0', '#58C06B', '#FCE38A']), { glow: true });
      } else if (p.content === 'clothes') b.box([-w + 1, 3, -4], [0, 7, 4], 'cloth_blue').box([0, 3, -4], [w - 1, 6, 4], 'cloth_red');
    }
    b.part('lock').box([-1, 5, 5], [1, p.open ? 8 : 9, 6], GOLD).cells([[0, 6, 5]], '#26262B', { mode: 'paint' });
    b.anchor('open', 'storage', [0, 0, 11], 180);
    return b.done();
  },
});

type Wood = Parameters<typeof shade>[0];
/** Case with shelves; `level` fills each one. Returns the builder for extra details. */
function rack(name: string, width: number, height: number, depth: number, wood: Wood, back: boolean, level: (b: BlueprintBuilder, y: number, space: number, w: number, d: number) => void): BlueprintBuilder {
  const b = new BlueprintBuilder(VOXEL, name), w = half(width), h = vox(height), d = half(depth), trim = shade(wood, 0.72), rows = Math.max(1, Math.floor((h - 3) / 8)), gap = (h - 3) / rows;
  b.part('case').box([w - 1, 0, -d], [w, h, d], trim, { mirror: 'x' }).box([-w, h - 1, -d], [w, h, d], flat(wood));
  if (back) b.box([-w + 1, 1, -d], [w - 1, h - 1, -d + 1], shade(wood, 0.6));
  const ys = Array.from({ length: rows }, (_, i) => 1 + Math.round(i * gap));
  b.part('shelves');
  for (const y of ys) b.box([-w + 1, y, -d + (back ? 1 : 0)], [w - 1, y + 1, d], flat(wood)).box([-w + 1, y, d - 1], [w - 1, y + 1, d], shade(wood, 0.85));
  if (w > 15) b.box([-1, 1, -d], [1, h - 1, d], trim);
  b.part('items');
  ys.forEach((y, i) => level(b, y + 1, (ys[i + 1] ?? h - 1) - y - 1, w, d));
  b.anchor('take', 'storage', [0, 0, d + 7], 180);
  return b;
}
/** Splits the inside of a rack in bays, avoiding the middle post of wide ones. */
const bays = (w: number): [number, number][] => (w > 15 ? [[-w + 1, -1], [1, w - 1]] : [[-w + 1, w - 1]]);
const fillTrinkets = (kinds: readonly Trinket[], fill: number, rng: Parameters<typeof trinket>[1]) => (b: BlueprintBuilder, y: number, space: number, w: number, d: number): void => {
  for (const [x0, x1] of bays(w)) for (let x = x0 + rng.int(0, 1); x + 4 <= x1; x += rng.int(4, 6)) if (rng.chance(fill)) trinket(b, rng, x, y, d - 5, space, rng.pick(kinds));
};

export const bookshelf = defineModel({
  id: 'bookshelf', name: 'Bookshelf', category: 'furniture', tags: ['library', 'books', 'study', 'storage'],
  description: 'Bookcase full of colourful books, back against a wall or in library rows. Change the seed for another arrangement.',
  params: { width: { type: 'number', default: 1.2, min: 0.5, max: 2.6, description: 'Width in metres' }, height: { type: 'number', default: 2, min: 0.8, max: 3.4, description: 'Height in metres' }, wood: woodParam(), fill: { type: 'number', default: 0.9, min: 0, max: 1, description: 'How full of books, 0 to 1' } },
  presets: { library: { description: 'Tall dark library case', params: { height: 2.6, wood: 'polished_walnut', width: 1.4 } }, abandoned: { description: 'Old and half empty', params: { wood: 'worn_wood', fill: 0.35 } }, low: { description: 'Low bookcase', params: { height: 1 } } },
  footprint: (p) => ({ width: p.width, depth: 0.4, height: p.height }),
  build: (p, { rng }) => rack('Bookshelf', p.width, p.height, 0.4, p.wood, true, (b, y, space, w, d) => {
    for (const [x0, x1] of bays(w)) {
      if (x1 - x0 > 9 && rng.chance(0.25)) { books(b, rng, x0, x1 - 5, y, d - 1, space - 1, p.fill); trinket(b, rng, x1 - 4, y, d - 4, space - 1, 'mixed'); } else books(b, rng, x0, x1, y, d - 1, space - 1, p.fill);
    }
  }).done(),
});

export const shelf = defineModel({
  id: 'shelf', name: 'Storage shelf', category: 'furniture', tags: ['storage', 'shop', 'warehouse', 'goods'],
  description: 'Open standing shelf with goods for shops, storage rooms, workshops and laboratories; choose what it holds with "content".',
  params: {
    width: { type: 'number', default: 1.2, min: 0.5, max: 2.6, description: 'Width in metres' }, height: { type: 'number', default: 1.8, min: 0.8, max: 3, description: 'Height in metres' },
    content: { type: 'enum', default: 'mixed', options: ['empty', 'mixed', 'pottery', 'food', 'potions', 'tools', 'books'], description: 'Kind of goods' }, wood: woodParam('polished_pine'),
  },
  presets: { potions: { description: 'Glowing potion shelf', params: { content: 'potions', wood: 'polished_walnut' } }, pottery: { description: 'Pots and jars', params: { content: 'pottery' } }, empty: { description: 'Without goods', params: { content: 'empty' } } },
  footprint: (p) => ({ width: p.width, depth: 0.45, height: p.height }),
  build: (p, { rng }) => rack('Storage shelf', p.width, p.height, 0.45, p.wood, false, p.content === 'empty' ? () => undefined : fillTrinkets([p.content], 0.85, rng)).done(),
});

export const pantryShelf = defineModel({
  id: 'pantry-shelf', name: 'Pantry shelf', category: 'furniture', tags: ['kitchen', 'food', 'storage'],
  description: 'Kitchen shelf with bread, cheese, jars and hanging sausages and garlic.',
  params: { width: { type: 'number', default: 1.2, min: 0.7, max: 2.4, description: 'Width in metres' }, wood: woodParam('polished_pine') },
  presets: { wide: { description: 'For big kitchens', params: { width: 1.8 } }, old: { description: 'Tavern cellar', params: { wood: 'worn_wood' } } },
  footprint: (p) => ({ width: p.width, depth: 0.45, height: 1.9 }),
  build(p, { rng }) {
    const b = rack('Pantry shelf', p.width, 1.9, 0.45, p.wood, true, fillTrinkets(['food', 'food', 'pottery'], 0.92, rng)), w = half(p.width);
    b.part('hanging');
    for (let x = -w + 3; x < w - 3; x += rng.int(4, 7)) if (rng.chance(0.5)) b.box([x, 31, 3], [x + 1, 36, 4], '#9E4630'); else b.box([x, 32, 3], [x + 2, 35, 4], '#EFE6D8');
    return b.done();
  },
});

export const kitchenCabinet = defineModel({
  id: 'kitchen-cabinet', name: 'Kitchen cabinet', category: 'furniture', tags: ['kitchen', 'storage', 'dishes'],
  description: 'Lower cupboard with a worktop and an open upper rack of plates and cups. Back against a kitchen wall.',
  params: { width: { type: 'number', default: 1.2, min: 0.7, max: 2.4, description: 'Width in metres' }, wood: woodParam('painted_green'), upper: { type: 'boolean', default: true, description: 'Upper dish rack' } },
  presets: { oak: { description: 'Plain oak', params: { wood: 'polished_oak' } }, worktop: { description: 'Only the lower cupboard', params: { upper: false } } },
  footprint: (p) => ({ width: p.width, depth: 0.6, height: p.upper ? 1.9 : 1.15 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(VOXEL, 'Kitchen cabinet'), w = half(p.width), trim = shade(p.wood, 0.75), n = Math.max(2, Math.round(p.width / 0.5));
    b.part('lower').box([-w, 0, -6], [w, 2, 4], trim).box([-w, 2, -6], [w, 17, 5], p.wood);
    for (let i = 0; i < n; i++) { const x0 = Math.round(-w + (i * 2 * w) / n), x1 = Math.round(-w + ((i + 1) * 2 * w) / n); panel(b, x0, 2, x1, 12, 4, trim, p.wood); drawer(b, x0, 12, x1, 17, 4, trim, p.wood, STEEL); b.box([x1 - 2, 8, 5], [x1 - 1, 10, 6], STEEL); }
    b.part('worktop').box([-w, 17, -6], [w, 19, 6], flat('polished_pine'));
    if (p.upper) {
      b.part('upper').box([-w, 19, -6], [w, 38, -5], trim).box([w - 1, 19, -6], [w, 38, -1], p.wood, { mirror: 'x' }).box([-w, 37, -6], [w, 38, 0], p.wood).box([-w + 1, 27, -5], [w - 1, 28, -1], p.wood);
      b.part('dishes');
      for (let x = -w + 2; x + 4 < w; x += 5) b.box([x, 28, -5], [x + 4, 32, -4], rng.pick(['#DDE3E6', '#8FB0C4', '#E3D6B8'])).box([x + 1, 29, -5], [x + 3, 31, -4], '#F4F6F6');
      for (let x = -w + 2; x + 2 < w; x += 4) b.box([x, 19, -4], [x + 2, 21, -2], rng.pick(['#B5673F', '#DDE3E6', '#6E7F5C']));
    } else trinket(b, rng, -w + 2, 19, -4, 4, 'pottery');
    b.anchor('cook', 'work', [0, 0, 13], 180).anchor('open', 'storage', [0, 6, 6], 0);
    return b.done();
  },
});

export const wallShelf = defineModel({
  id: 'wall-shelf', name: 'Wall shelf', category: 'furniture', tags: ['wall', 'decoration', 'storage'],
  description: 'Small shelf hung on a wall (back at -Z). Mount it at y = 1.3 to 1.5 m, above low furniture.',
  params: { width: { type: 'number', default: 0.9, min: 0.4, max: 2, description: 'Width in metres' }, content: { type: 'enum', default: 'mixed', options: ['empty', 'mixed', 'pottery', 'food', 'potions', 'tools', 'books'], description: 'Kind of objects' }, wood: woodParam() },
  presets: { potions: { description: 'Potions', params: { content: 'potions' } }, books: { description: 'A few books', params: { content: 'books' } } },
  footprint: (p) => ({ width: p.width, depth: 0.25, height: 0.5 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(VOXEL, 'Wall shelf'), w = half(p.width), trim = shade(p.wood, 0.7);
    b.part('board').box([-w, 3, -3], [w, 4, 2], flat(p.wood)).box([w - 3, 0, -3], [w - 2, 3, -2], trim, { mirror: 'x' }).box([w - 3, 2, -2], [w - 2, 3, 1], trim, { mirror: 'x' });
    b.part('items');
    if (p.content === 'books') books(b, rng, -w + 1, w - 1, 4, 1, 5, 0.85);
    else if (p.content !== 'empty') for (let x = -w; x + 4 <= w; x += rng.int(5, 6)) trinket(b, rng, x, 4, -2, 5, p.content);
    return b.done();
  },
});

export const displayCase = defineModel({
  id: 'display-case', name: 'Display case', category: 'furniture', tags: ['shop', 'museum', 'treasure', 'jewel'],
  description: 'Low glass-topped case showing jewels, a weapon or a relic: jewellers, museums and treasure rooms.',
  params: { width: { type: 'number', default: 1.2, min: 0.7, max: 2.4, description: 'Width in metres' }, content: { type: 'enum', default: 'jewels', options: ['jewels', 'sword', 'relic'], description: 'Exhibited object' }, wood: woodParam('polished_walnut') },
  presets: { sword: { description: 'Legendary sword', params: { content: 'sword', width: 1.4 } }, relic: { description: 'Glowing relic', params: { content: 'relic', width: 0.7 } } },
  footprint: (p) => ({ width: p.width, depth: 0.6, height: 1.2 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(VOXEL, 'Display case'), w = half(p.width), trim = shade(p.wood, 0.72);
    b.part('base').box([-w, 0, -6], [w, 2, 6], trim).box([-w + 1, 2, -5], [w - 1, 15, 5], p.wood).box([-w, 15, -6], [w, 17, 6], trim).box([-w + 1, 16, -5], [w - 1, 17, 5], 'cloth_red');
    panel(b, -w + 2, 4, w - 2, 13, 4, GOLD, p.wood);
    b.part('frame').box([w - 1, 17, 5], [w, 23, 6], GOLD, { mirror: 'xz' }).box([-w, 23, -6], [w, 24, 6], GOLD).carve([-w + 1, 23, -5], [w - 1, 24, 5]);
    b.part('content');
    if (p.content === 'jewels') for (let x = -w + 3; x < w - 3; x += 3) b.box([x, 17, -2], [x + 2, 18, 0], GOLD).cells([[x, 18, -1]], rng.pick(['#D8433B', '#4FA3E0', '#58C06B', '#B46BE0']), { glow: true }).box([x, 17, 2], [x + 1, 18, 4], rng.pick([GOLD, STEEL]));
    else if (p.content === 'sword') b.box([-w + 3, 18, 0], [w - 7, 19, 2], STEEL).box([w - 7, 18, -2], [w - 6, 19, 4], GOLD).box([w - 6, 18, 0], [w - 3, 19, 2], '#6E4427').box([-w + 5, 17, 0], [-w + 6, 18, 2], trim).box([w - 9, 17, 0], [w - 8, 18, 2], trim);
    else b.box([-2, 17, -2], [2, 18, 2], GOLD).box([-1, 18, -1], [1, 22, 1], 'magic_glow').box([-2, 19, -1], [2, 21, 1], 'magic_glow');
    b.anchor('look', 'interact', [0, 0, 13], 180);
    return b.done();
  },
});

export const barrelRack = defineModel({
  id: 'barrel-rack', name: 'Barrel rack', category: 'furniture', tags: ['tavern', 'cellar', 'wine', 'storage'],
  description: 'Wooden rack of lying wine barrels with taps, for taverns, cellars and storage rooms.',
  params: { columns: { type: 'int', default: 2, min: 1, max: 5, description: 'Barrels side by side (0.7 m each)' }, rows: { type: 'int', default: 2, min: 1, max: 3, description: 'Stacked rows (0.7 m each)' }, wood: woodParam() },
  presets: { cellar: { description: 'Large cellar rack', params: { columns: 4, rows: 2, wood: 'worn_wood' } }, single: { description: 'One barrel on a stand', params: { columns: 1, rows: 1 } } },
  footprint: (p) => ({ width: p.columns * 0.7 + 0.1, depth: 0.9, height: p.rows * 0.7 + 0.2 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Barrel rack'), w = half(p.columns * 0.7 + 0.1), trim = shade(p.wood, 0.65);
    for (let r = 0; r < p.rows; r++) {
      const y = r * 14;
      b.part('frame').box([-w, y + 1, -7], [w, y + 3, -5], trim).box([-w, y + 1, 4], [w, y + 3, 6], trim);
      for (let c = 0; c < p.columns; c++) {
        const x = -w + 8 + c * 14, cy = y + 9;
        b.part('barrels').cylinder([x, cy, -8], 4, 5, p.wood, { axis: 'z', radiusTop: 6 }).cylinder([x, cy, -4], 7, 6, p.wood, { axis: 'z' }).cylinder([x, cy, 3], 4, 6, p.wood, { axis: 'z', radiusTop: 5 });
        b.cylinder([x, cy, -6], 1, 6, IRON, { axis: 'z' }).cylinder([x, cy, 4], 1, 6, IRON, { axis: 'z' }).cylinder([x, cy, 6], 1, 4, shade(p.wood, 0.85), { axis: 'z' });
        b.part('taps').box([x, cy - 3, 7], [x + 1, cy - 2, 9], GOLD).box([x, cy - 4, 8], [x + 1, cy - 3, 9], GOLD);
      }
    }
    b.part('frame').box([w - 1, 0, -7], [w, p.rows * 14 + 3, -5], trim, { mirror: 'x' }).box([w - 1, 0, 4], [w, p.rows * 14 + 3, 6], trim, { mirror: 'x' });
    b.anchor('tap', 'interact', [0, 0, 15], 180);
    return b.done();
  },
});
