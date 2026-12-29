import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import { books, candleStick, clothParam, drawer, FLAME, flat, GOLD, half, IRON, legs, shade, STEEL, trinket, VOXEL, vox, WAX, woodParam } from '../helpers.js';

export const table = defineModel({
  id: 'table', name: 'Table', category: 'furniture', tags: ['dining', 'wood', 'surface'],
  description: 'Dining or side table, rectangular or round, 0.75 m high by default. Combine with chairs and a "table-setting" on top (y = height).',
  params: {
    width: { type: 'number', default: 1.4, min: 0.5, max: 6, description: 'Size along x in metres (diameter when round)' },
    depth: { type: 'number', default: 0.8, min: 0.5, max: 3, description: 'Size along z in metres (ignored when round)' },
    height: { type: 'number', default: 0.75, min: 0.35, max: 1.1, description: 'Top height in metres: 0.75 dining, 0.45 coffee table' },
    shape: { type: 'enum', default: 'rect', options: ['rect', 'round'], description: 'Shape of the top' },
    style: { type: 'enum', default: 'simple', options: ['rustic', 'simple', 'noble'], description: 'rustic = trestles, simple = four legs, noble = thick legs and gold trim' },
    wood: woodParam(),
    cloth: { type: 'boolean', default: false, description: 'Table runner' }, clothTexture: clothParam('cloth_red', 'Runner'),
  },
  presets: {
    tavern: { description: 'Round tavern table', params: { shape: 'round', width: 1.1, wood: 'worn_wood' } },
    banquet: { description: 'Long noble table with a runner', params: { width: 3.6, depth: 1.1, style: 'noble', wood: 'polished_walnut', cloth: true } },
    coffee: { description: 'Low table for a sofa', params: { width: 1, depth: 0.6, height: 0.45 } },
  },
  footprint: (p) => ({ width: p.width, depth: p.shape === 'round' ? p.width : p.depth, height: p.height }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Table'), w = half(p.width), h = vox(p.height), trim = shade(p.wood, 0.72);
    if (p.shape === 'round') {
      b.part('legs').cylinder([0, 0, 0], 1, w * 0.55, trim).cylinder([0, 1, 0], h - 3, 1.5, trim).cylinder([0, h - 3, 0], 1, w * 0.4, trim);
      b.part('top').cylinder([0, h - 2, 0], 1, w - 0.5, trim).cylinder([0, h - 1, 0], 1, w - 0.5, flat(p.wood));
      if (p.cloth) b.part('cloth').cylinder([0, h - 1, 0], 1, w * 0.6, p.clothTexture);
    } else {
      const d = half(p.depth);
      b.part('legs');
      if (p.style === 'rustic') {
        const x = Math.max(2, w - 5), n = w > 30 ? 3 : 2;
        for (let i = 0; i < n; i++) {
          const c = Math.round(-x + (2 * x * i) / (n - 1));
          b.box([c - 1, 0, -d + 1], [c + 1, 2, d - 1], trim).box([c - 1, 2, -2], [c + 1, h - 2, 2], trim).box([c - 1, h - 3, -d + 1], [c + 1, h - 2, d - 1], trim);
        }
        b.box([-x, 5, -1], [x, 7, 1], trim);
      } else {
        const t = p.style === 'noble' ? 2 : p.width > 1.8 ? 2 : 1;
        legs(b, w - 1, d - 1, h - 2, trim, t);
        if (w > 30) b.box([-t, 0, d - 1 - t], [t, h - 2, d - 1], trim, { mirror: 'z' });
        b.box([-w + 1, h - 4, -d + 1], [w - 1, h - 2, d - 1], trim).carve([-w + 2, h - 4, -d + 2], [w - 2, h - 2, d - 2]);
        if (p.style === 'noble') b.box([-w + 1, h - 4, d - 2], [w - 1, h - 3, d - 1], GOLD, { mirror: 'z', mode: 'paint' });
      }
      b.part('top').box([-w, h - 2, -d], [w, h, d], flat(p.wood)).box([-w, h - 2, -d], [w, h - 1, d], trim);
      const r = Math.max(2, Math.floor(d * 0.4));
      if (p.cloth) b.part('cloth').box([-w, h - 1, -r], [w, h, r], p.clothTexture).box([-w, h - 1, r - 1], [w, h, r], GOLD, { mirror: 'z' });
    }
    b.anchor('top', 'work', [0, h, 0]);
    return b.done();
  },
});

export const desk = defineModel({
  id: 'desk', name: 'Desk', category: 'furniture', tags: ['study', 'office', 'writing', 'storage'],
  description: 'Writing desk with drawers, open book, inkwell and candle. The user sits on the +Z side, so put it against a wall with a chair in front.',
  params: {
    width: { type: 'number', default: 1.3, min: 0.9, max: 2.2, description: 'Size along x in metres' },
    wood: woodParam(), items: { type: 'boolean', default: true, description: 'Papers, books and a candle on top' },
  },
  presets: { noble: { description: 'Dark study desk', params: { width: 1.7, wood: 'polished_mahogany' } }, clerk: { description: 'Small empty desk', params: { width: 1, items: false } } },
  footprint: (p) => ({ width: p.width, depth: 0.7, height: p.items ? 1.15 : 0.75 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(VOXEL, 'Desk'), w = half(p.width), trim = shade(p.wood, 0.72), side = Math.max(5, Math.floor(w * 0.5));
    b.part('body').box([w - side, 1, -7], [w, 13, 5], p.wood).box([-w, 0, -7], [-w + 2, 13, 5], trim).box([-w + 2, 4, -7], [w - side, 13, -6], trim).box([w - side, 0, -6], [w, 1, 5], trim);
    b.part('drawers');
    for (let i = 0; i < 3; i++) drawer(b, w - side, 1 + i * 4, w, 5 + i * 4, 5, trim, p.wood);
    b.part('top').box([-w, 13, -7], [w, 15, 6], flat(p.wood)).box([-w, 13, -7], [w, 14, 6], trim);
    if (p.items) {
      b.part('items').box([-w + 5, 15, -1], [-w + 12, 16, 4], '#EDE4CB').box([-w + 8, 15, -1], [-w + 9, 16, 4], '#C9BC98').box([-w + 6, 15, 1], [-w + 8, 16, 2], '#8B8272').box([-w + 9, 15, 0], [-w + 11, 16, 1], '#8B8272');
      b.box([-w + 14, 15, 0], [-w + 15, 17, 1], '#26262B').cells([[-w + 14, 17, 0], [-w + 15, 18, 0], [-w + 15, 19, 0]], '#F2EFE6');
      books(b, rng, w - 9, w - 3, 15, -3, 5);
      b.box([-w + 2, 15, -5], [-w + 5, 16, -2], GOLD); candleStick(b, -w + 3, 16, -4, 4);
      b.anchor('candle', 'light', [-w + 3, 21, -4]);
    }
    b.anchor('write', 'work', [-Math.floor(side / 2), 0, 12], 180).anchor('drawers', 'storage', [w - 3, 6, 6], 0);
    return b.done();
  },
});

export const counter = defineModel({
  id: 'counter', name: 'Counter', category: 'furniture', tags: ['shop', 'tavern', 'bar', 'kitchen', 'surface'],
  description: 'Shop or bar counter, 1 m high. Customers stand on the +Z side, the shelves are on the seller side (-Z); leave 0.8 m behind it.',
  params: {
    width: { type: 'number', default: 2, min: 0.8, max: 6, description: 'Length in metres (x)' },
    style: { type: 'enum', default: 'wood', options: ['wood', 'stone', 'noble'], description: 'Front finish' },
    goods: { type: 'enum', default: 'shop', options: ['none', 'shop', 'bar', 'kitchen'], description: 'What stands on top: scales and coins, mugs and a keg, or food' },
    wood: woodParam(),
  },
  presets: { bar: { description: 'Tavern bar with keg and mugs', params: { width: 3, goods: 'bar', wood: 'polished_walnut' } }, kitchen: { description: 'Stone kitchen block', params: { width: 1.4, style: 'stone', goods: 'kitchen' } } },
  footprint: (p) => ({ width: p.width, depth: 0.7, height: p.goods === 'none' ? 1 : 1.45 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(VOXEL, 'Counter'), w = half(p.width), trim = shade(p.wood, 0.7), body = p.style === 'stone' ? 'stone_bricks' : p.wood;
    b.part('body').box([-w + 1, 0, -5], [w - 1, 18, 6], body).carve([-w + 2, 2, -5], [w - 2, 9, 1]).carve([-w + 2, 11, -5], [w - 2, 17, 1]);
    if (p.style !== 'stone') {
      const n = Math.max(2, Math.round((2 * w) / 12)), step = (2 * w - 2) / n;
      b.part('front').box([-w + 1, 0, 5], [w - 1, 2, 6], trim);
      for (let i = 0; i < n; i++) {
        const x0 = Math.round(-w + 1 + i * step), x1 = Math.round(-w + 1 + (i + 1) * step);
        b.box([x0, 2, 5], [x1, 18, 6], trim).box([x0 + 1, 4, 5], [x1 - 1, 16, 6], shade(p.wood, 1.08));
        if (p.style === 'noble') b.box([x0 + 1, 15, 5], [x1 - 1, 16, 6], GOLD);
      }
    }
    b.part('top').box([-w, 18, -7], [w, 20, 7], p.style === 'stone' ? 'stone' : flat(p.wood)).box([-w, 18, -7], [w, 19, 7], p.style === 'stone' ? 'dark_stone' : trim);
    b.part('goods');
    if (p.goods === 'shop') {
      const x = -w + 4;
      b.box([x, 20, -1], [x + 7, 21, 2], IRON).box([x + 3, 21, 0], [x + 4, 27, 1], GOLD).box([x, 26, 0], [x + 7, 27, 1], GOLD).box([x - 1, 23, -1], [x + 2, 24, 2], GOLD).box([x + 5, 24, -1], [x + 8, 25, 2], GOLD);
      if (w > 12) { b.box([w - 11, 20, -3], [w - 5, 21, 3], '#EDE4CB').box([w - 4, 20, 1], [w - 3, 22, 2], GOLD).box([w - 6, 20, 4], [w - 4, 21, 5], GOLD); }
    } else if (p.goods === 'bar') {
      if (w >= 14) b.cylinder([w - 12, 23, 0], 9, 3.4, 'polished_oak', { axis: 'x' }).box([w - 11, 20, -3], [w - 10, 27, 4], IRON, { mode: 'paint' }).box([w - 5, 20, -3], [w - 4, 27, 4], IRON, { mode: 'paint' }).box([w - 12, 20, -2], [w - 3, 21, 3], trim).box([w - 8, 21, 4], [w - 7, 22, 5], GOLD);
      for (let x = -w + 3; x < w - 15; x += rng.int(6, 11)) b.box([x, 20, 1], [x + 2, 23, 3], '#9A6A3B').box([x, 22, 1], [x + 2, 23, 3], '#F2EBD8').box([x + 2, 20, 1], [x + 3, 22, 2], '#6E4A28');
    } else if (p.goods === 'kitchen') for (let x = -w + 2; x < w - 5; x += rng.int(6, 9)) trinket(b, rng, x, 20, -2, 5, rng.pick(['food', 'food', 'pottery'] as const));
    b.anchor('customer', 'interact', [0, 0, 14], 180).anchor('seller', 'work', [0, 0, -14], 0).anchor('storage', 'storage', [0, 6, -5], 180);
    return b.done();
  },
});

export const workbench = defineModel({
  id: 'workbench', name: 'Workbench', category: 'furniture', tags: ['workshop', 'crafting', 'carpenter', 'tools'],
  description: 'Carpenter bench with vise, hammer, saw and a tool board behind it. Crafting station for workshops and smithies, back to a wall.',
  params: {
    width: { type: 'number', default: 1.6, min: 1, max: 3, description: 'Length in metres (x)' }, wood: woodParam('polished_pine'),
    toolBoard: { type: 'boolean', default: true, description: 'Vertical board with hanging tools (1.9 m high)' },
  },
  presets: { plain: { description: 'Without the board', params: { toolBoard: false } }, large: { description: 'Workshop bench', params: { width: 2.4, wood: 'worn_wood' } } },
  footprint: (p) => ({ width: p.width, depth: 0.8, height: p.toolBoard ? 1.9 : 1.05 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Workbench'), w = half(p.width), trim = shade(p.wood, 0.7);
    b.part('legs').box([w - 3, 0, 4], [w - 1, 15, 6], trim, { mirror: 'x' }).box([w - 3, 0, -7], [w - 1, 15, -5], trim, { mirror: 'x' }).box([-w + 1, 4, -7], [w - 1, 5, 6], flat(trim));
    b.part('top').box([-w, 15, -8], [w, 18, 7], flat(p.wood)).box([-w, 15, -8], [w, 17, 7], trim);
    b.part('vise').box([-w + 2, 14, 7], [-w + 8, 18, 8], IRON).box([-w + 4, 12, 7], [-w + 5, 14, 8], STEEL).box([-w + 2, 18, 5], [-w + 8, 19, 7], IRON);
    b.part('tools').box([2, 18, 1], [8, 19, 2], '#8A5F37').box([7, 18, 0], [9, 20, 3], IRON).box([-3, 18, 2], [-2, 19, 6], STEEL).box([-6, 18, -4], [1, 19, -1], '#D9B87E').box([w - 5, 18, -5], [w - 2, 21, -2], '#A86B3C');
    if (p.toolBoard) {
      b.part('board').box([-w, 18, -8], [w, 38, -7], shade(p.wood, 0.88)).box([-w, 37, -8], [w, 38, -7], trim).box([w - 1, 18, -8], [w, 38, -7], trim, { mirror: 'x' });
      b.part('hanging').box([-w + 4, 25, -7], [-w + 5, 33, -6], '#8A5F37').box([-w + 3, 32, -7], [-w + 7, 34, -6], IRON); // hammer
      b.box([-3, 27, -7], [4, 31, -6], STEEL).box([4, 28, -7], [7, 32, -6], '#8A5F37').carve([-3, 27, -7], [0, 28, -6]); // saw
      b.box([w - 6, 24, -7], [w - 5, 34, -6], STEEL).box([w - 6, 31, -7], [w - 5, 34, -6], '#8A5F37').box([w - 3, 26, -7], [w - 2, 34, -6], STEEL).box([w - 3, 26, -7], [w - 2, 29, -6], '#8A5F37');
    }
    b.anchor('craft', 'work', [0, 0, 14], 180);
    return b.done();
  },
});

export const alchemyTable = defineModel({
  id: 'alchemy-table', name: 'Alchemy table', category: 'furniture', tags: ['magic', 'potion', 'laboratory', 'wizard', 'crafting'],
  description: 'Table with a distiller, flasks of glowing liquid, a skull and an open grimoire. Potion crafting station.',
  params: { width: { type: 'number', default: 1.6, min: 1.2, max: 2.6, description: 'Length in metres (x)' }, wood: woodParam('polished_walnut'), liquid: { type: 'texture', default: 'crystal_green', description: 'Main glowing liquid, for example crystal_green, crystal_purple, crystal_blue or a colour' } },
  presets: { arcane: { description: 'Purple liquids', params: { liquid: 'crystal_purple' } }, blood: { description: 'Sinister red', params: { liquid: '#D8302A', wood: 'worn_wood' } } },
  footprint: (p) => ({ width: p.width, depth: 0.8, height: 1.45 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(VOXEL, 'Alchemy table'), w = half(p.width), trim = shade(p.wood, 0.72), glass = '#BFDCE5';
    b.part('table'); legs(b, w - 1, 7, 13, trim, 2); b.box([-w + 1, 3, -6], [w - 1, 4, 6], flat(trim)).box([-w, 13, -8], [w, 15, 8], flat(p.wood)).box([-w, 13, -8], [w, 14, 8], trim);
    b.part('storage');
    for (let x = -w + 4; x < w - 6; x += 7) trinket(b, rng, x, 4, -2, 6, rng.pick(['pottery', 'books', 'pottery'] as const));
    b.part('distiller').box([-w + 3, 15, -4], [-w + 8, 16, 1], IRON).box([-w + 5, 16, -2], [-w + 6, 17, -1], FLAME, { glow: true }).cylinder([-w + 5, 18, -2], 4, 2.2, p.liquid).cylinder([-w + 5, 22, -2], 4, 0.6, glass)
      .box([-w + 5, 26, -2], [-w + 13, 27, -1], glass).box([-w + 12, 21, -2], [-w + 13, 26, -1], glass).cylinder([-w + 12, 15, -2], 5, 1.5, p.liquid).box([-w + 12, 20, -2], [-w + 13, 21, -1], glass);
    b.part('flasks').box([w - 12, 15, -5], [w - 10, 18, -3], '#E8743C', { glow: true }).box([w - 12, 18, -5], [w - 11, 20, -4], glass).box([w - 8, 15, -6], [w - 5, 17, -3], '#4FA3E0', { glow: true }).box([w - 7, 17, -5], [w - 6, 20, -4], glass);
    b.part('grimoire').box([w - 14, 15, 1], [w - 6, 16, 7], '#5B3A78').box([w - 13, 16, 1], [w - 7, 17, 6], '#EDE4CB').box([w - 11, 16, 1], [w - 10, 17, 6], '#C9BC98').box([w - 12, 16, 3], [w - 11, 17, 4], '#8A2E2E');
    b.part('skull').box([w - 4, 15, 2], [w - 1, 18, 5], 'bone').cells([[w - 4, 16, 4], [w - 2, 16, 4]], '#26262B').box([w - 3, 18, 3], [w - 2, 20, 4], WAX).cells([[w - 3, 20, 3]], FLAME, { glow: true });
    b.anchor('brew', 'work', [0, 0, 14], 180).anchor('glow', 'light', [-w + 5, 20, -2]);
    return b.done();
  },
});

export const lectern = defineModel({
  id: 'lectern', name: 'Lectern', category: 'furniture', tags: ['book', 'church', 'library', 'magic'],
  description: 'Stand with a slanted open book; the reader stands on the +Z side. Good for lore, spells and sermons.',
  params: { wood: woodParam('polished_walnut'), book: { type: 'enum', default: 'plain', options: ['none', 'plain', 'magic'], description: 'Book on the stand; magic glows' } },
  presets: { arcane: { description: 'Glowing spell book', params: { book: 'magic' } }, empty: { description: 'Without a book', params: { book: 'none' } } },
  footprint: () => ({ width: 0.6, depth: 0.6, height: 1.35 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Lectern'), trim = shade(p.wood, 0.75);
    b.part('stand').box([-5, 0, -5], [5, 1, 5], trim).box([-4, 1, -4], [4, 2, 4], p.wood).box([-2, 2, -2], [2, 18, 2], p.wood).box([-3, 16, -3], [3, 18, 3], trim);
    b.part('top').extrude('x', [[-6, 18], [6, 18], [6, 19], [-6, 25]], -6, 6, p.wood).box([-6, 18, 5], [6, 21, 6], trim);
    if (p.book !== 'none') {
      b.part('book');
      for (let i = 0; i < 9; i++) { const z = 4 - i, y = 20 + Math.floor((i + 1) / 2); b.box([-5, y, z], [5, y + 1, z + 1], p.book === 'magic' ? 'magic_glow' : '#EDE4CB').box([-1, y, z], [1, y + 1, z + 1], '#A8322F'); }
    }
    b.anchor('read', 'interact', [0, 0, 12], 180);
    return b.done();
  },
});

export const tableSetting = defineModel({
  id: 'table-setting', name: 'Table setting', category: 'furniture', tags: ['food', 'dining', 'tabletop', 'decoration'],
  description: 'Food and dishes to put ON a table: set position y to the table height (0.75). Plates along both long sides and dishes in the middle.',
  params: {
    width: { type: 'number', default: 1.1, min: 0.3, max: 5, description: 'Covered length in metres (x), a bit less than the table' },
    depth: { type: 'number', default: 0.6, min: 0.3, max: 2, description: 'Covered depth in metres (z)' },
    style: { type: 'enum', default: 'home', options: ['home', 'tavern', 'feast', 'tea', 'maps'], description: 'home = plates and bread, tavern = mugs, feast = roast and candles, tea = teapot, maps = war-table papers' },
  },
  presets: { feast: { description: 'Banquet', params: { style: 'feast', width: 3, depth: 0.9 } }, tavern: { description: 'Mugs and cards', params: { style: 'tavern', width: 0.7, depth: 0.7 } } },
  footprint: (p) => ({ width: p.width, depth: p.depth, height: p.style === 'feast' ? 0.55 : 0.4 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(VOXEL, 'Table setting'), w = half(p.width), d = half(p.depth);
    if (p.style === 'maps') {
      b.part('map').box([-w, 0, -d], [w, 1, d], '#DCCB9C').box([-w + 1, 0, -d + 1], [w - 1, 1, d - 1], '#E9DCB6');
      b.box([-w + 2, 0, -1], [Math.min(3, w - 2), 1, 0], '#4F7FA8').box([-1, 0, -d + 2], [1, 1, d - 2], '#7FA05A');
      b.part('markers').box([-3, 1, 1], [-2, 3, 2], '#B23A34').box([2, 1, -2], [3, 3, -1], '#37589F').box([w - 3, 1, -d + 1], [w - 2, 3, -d + 2], '#B23A34');
      return b.done();
    }
    if (p.style === 'tea') {
      b.part('teapot').box([-2, 0, -2], [2, 3, 2], '#DDE3E6').box([-1, 3, -1], [1, 4, 1], '#4F7FA8').box([2, 1, 0], [3, 3, 1], '#DDE3E6');
      if (w > 4) b.part('cups').box([w - 2, 0, 0], [w, 2, 2], '#DDE3E6', { mirror: 'x' }).box([w - 2, 1, 0], [w, 2, 2], '#8A5A33', { mirror: 'x' });
      return b.done();
    }
    const seats = Math.max(1, Math.round(p.width / 0.6));
    b.part('plates');
    for (let i = 0; i < seats; i++) for (const side of [-1, 1]) {
      const x = Math.round(((i + 0.5) / seats - 0.5) * 2 * w), z = side > 0 ? d - 4 : -d;
      if (p.style !== 'tavern') b.box([x - 2, 0, z], [x + 2, 1, z + 4], p.style === 'feast' ? '#D8B04A' : '#D9D4C8').box([x - 1, 0, z + 1], [x + 1, 1, z + 3], rng.pick(['#B5713C', '#8FA04A', '#D9A45E', '#EFE6CF']));
      if (x + 4 <= w && (p.style !== 'tavern' || rng.chance(0.8))) b.box([x + 2, 0, side > 0 ? z : z + 2], [x + 4, 3, side > 0 ? z + 2 : z + 4], p.style === 'feast' ? '#D8B04A' : '#8A5F37').box([x + 2, 2, side > 0 ? z : z + 2], [x + 4, 3, side > 0 ? z + 2 : z + 4], p.style === 'feast' ? '#8A2338' : '#F2EBD8');
    }
    b.part('dishes');
    if (p.style === 'tavern') { candleStick(b, 0, 0, 0, 2); return b.done(); }
    const step = p.style === 'feast' ? 12 : 16;
    for (let x = -Math.floor((2 * w - 6) / step / 2) * step, i = 0; x <= w - 4; x += step, i++) {
      if (d < 5) break;
      if (p.style === 'feast' && i % 2 === 0) b.box([x - 3, 0, -2], [x + 3, 1, 2], '#C9CDD2').box([x - 2, 1, -1], [x + 2, 3, 1], '#A85F2C').box([x + 2, 2, 0], [x + 3, 3, 1], '#EFE6CF');
      else if (p.style === 'feast') { b.box([x - 1, 0, -1], [x + 2, 1, 1], '#D8B04A'); candleStick(b, x, 1, 0, 4); }
      else trinket(b, rng, x - 2, 0, -1, 4, 'food');
    }
    return b.done();
  },
});
