import { BlueprintBuilder } from './prop-builder.js';
import { defineModel } from '../../core/registry.js';
import { GOODS, pile, tilted, vault, wheel, type Goods } from './util.js';

const CONTENTS = ['closed', 'empty', ...GOODS] as const;

export const barrelProp = defineModel({
  id: 'barrel', name: 'Barrel', category: 'prop',
  description: 'Wooden barrel with iron hoops, closed, full of water or goods, or broken. Filler for taverns, docks, markets and camps.',
  tags: ['storage', 'container', 'tavern', 'dock', 'market'],
  params: {
    height: { type: 'number', default: 0.95, min: 0.5, max: 1.6, description: 'Height in metres' },
    contents: { type: 'enum', default: 'closed', options: ['water', ...CONTENTS], description: 'What is seen from above; closed = with a lid' },
    broken: { type: 'boolean', default: false, description: 'Smashed staves and missing lid' },
  },
  presets: { water: { description: 'Rain barrel', params: { contents: 'water' } }, broken: { description: 'Smashed barrel', params: { broken: true, contents: 'empty' } } },
  footprint: (p) => ({ width: p.height * 0.85, depth: p.height * 0.85, height: p.height }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Barrel'), h = b.v(p.height), r = h * 0.38, half = Math.floor(h / 2), open = p.broken || p.contents !== 'closed';
    b.part('staves').cylinder([0, 0, 0], half, r * 0.8, 'oak_boards', { radiusTop: r }).cylinder([0, half, 0], h - half, r, 'oak_boards', { radiusTop: r * 0.8 });
    if (open) b.cylinder([0, 2, 0], h, r * 0.8 - 1.5, 'dark_oak_boards', { mode: 'carve' });
    else b.part('lid').cylinder([0, h - 1, 0], 1, r * 0.8 - 1.5, 'dark_oak_planks', { mode: 'carve' }).box([-1, h - 1, -1], [1, h, 1], 'dark_iron');
    b.part('hoops');
    for (const t of [0.12, 0.3, 0.68, 0.86]) b.cylinder([0, Math.round(h * t), 0], 1, r + 2, 'dark_iron', { mode: 'paint' });
    if (open && !p.broken && p.contents !== 'empty') {
      const top = h - 3, i = Math.floor(r * 0.8 - 2);
      b.part('contents').cylinder([0, 2, 0], top - 2, r * 0.8 - 1.5, p.contents === 'water' ? 'water' : 'dark_oak_boards');
      if (p.contents !== 'water') pile(b, ctx.rng, p.contents as Goods, [-i, -i], [i + 1, i + 1], top, 1);
    }
    if (p.broken) {
      b.part('damage').carve([1, half, 0], [h, h + 1, h]).carve([-h, h - 4, -h], [0, h + 1, h]).box([3, 0, 5], [5, 1, 5 + half], 'oak_boards').box([-6, 0, 4], [-4, 1, 3 + half], 'oak_boards');
    }
    return b.done();
  },
});

export const crateProp = defineModel({
  id: 'crate', name: 'Crate', category: 'prop',
  description: 'Framed wooden crate, closed or open with visible goods. Stack two with position y for warehouses, docks and markets.',
  tags: ['storage', 'container', 'box', 'dock', 'warehouse'],
  params: {
    size: { type: 'number', default: 0.9, min: 0.4, max: 1.6, description: 'Edge in metres' },
    contents: { type: 'enum', default: 'closed', options: CONTENTS, description: 'closed = with a lid; otherwise what is inside' },
    wood: { type: 'texture', default: 'oak_planks', description: 'Panel texture' },
  },
  presets: { fruit: { description: 'Open crate of apples', params: { contents: 'apples', size: 0.8 } }, old: { description: 'Weathered crate', params: { wood: 'old_planks' } } },
  footprint: (p) => ({ width: p.size, depth: p.size, height: p.size }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Crate'), s = Math.max(4, Math.round(b.v(p.size) / 2)), open = p.contents !== 'closed', H = open ? Math.round(s * 1.3) : s * 2, f = 'dark_oak_beam';
    b.part('panels').box([1 - s, 0, 1 - s], [s - 1, H - 1, s - 1], p.wood);
    if (open) b.carve([2 - s, 2, 2 - s], [s - 2, H, s - 2]);
    b.part('frame').box([-s, 0, -s], [2 - s, H, 2 - s], f, { mirror: 'xz' });
    for (const y of [0, H - 2]) b.box([-s, y, -s], [s, y + 2, 2 - s], f, { mirror: 'z' }).box([-s, y, -s], [2 - s, y + 2, s], f, { mirror: 'x' });
    b.line([2 - s, 2, s - 1], [s - 3, H - 3, s - 1], 0.7, 0.7, f, { mirror: 'z' }).line([s - 1, 2, 2 - s], [s - 1, H - 3, s - 3], 0.7, 0.7, f, { mirror: 'x' });
    if (open && p.contents !== 'empty') {
      b.part('contents').box([2 - s, 2, 2 - s], [s - 2, H - 3, s - 2], 'dark_oak_boards');
      pile(b, ctx.rng, p.contents as Goods, [2 - s, 2 - s], [s - 2, s - 2], H - 3, 2);
    }
    return b.done();
  },
});

export const sackProp = defineModel({
  id: 'sack', name: 'Sacks', category: 'prop',
  description: 'One to four tied canvas sacks leaning together, or an open sack showing its grain. For mills, farms, barns and markets.',
  tags: ['storage', 'grain', 'farm', 'mill', 'market'],
  params: {
    count: { type: 'int', default: 1, min: 1, max: 4, description: 'Number of sacks' },
    open: { type: 'boolean', default: false, description: 'The first sack is open and shows grain' },
    cloth: { type: 'texture', default: 'canvas', description: 'Sack texture' },
  },
  presets: { heap: { description: 'Four sacks', params: { count: 4 } }, open: { description: 'Open sack of grain', params: { open: true } } },
  footprint: (p) => ({ width: p.count > 1 ? 1.3 : 0.65, depth: p.count > 2 ? 1.2 : 0.6, height: 0.8 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Sacks');
    const spots = p.count === 1 ? [[0, 0]] : p.count === 2 ? [[-6, 0], [6, 0]] : [[-6, 5], [6, 5], [0, -6], [0, 6]];
    spots.slice(0, p.count).forEach(([x, z], i) => {
      const y = i === 3 ? 9 : 0, h = ctx.rng.int(11, 13), px = x!, pz = z!;
      b.part(`sack-${i + 1}`).ellipsoid([px, y + h * 0.4, pz], [6.2, h * 0.55, 5.4], p.cloth).cylinder([px, y, pz], 3, 5.2, p.cloth);
      if (y === 0) b.carve([px - 8, -3, pz - 8], [px + 8, 0, pz + 8]);
      if (p.open && i === 0) b.cylinder([px, h - 3, pz], 3, 5, p.cloth, { hollow: 1.2 }).cylinder([px, h - 3, pz], 1, 4, 'wheat').ellipsoid([px, h - 2, pz], [3, 1.4, 3], 'wheat');
      else b.cylinder([px, y + h - 2, pz], 3, 2, p.cloth).cylinder([px, y + h, pz], 1, 2.4, 'leather').cylinder([px, y + h + 1, pz], 2, 1.6, p.cloth, { radiusTop: 3 });
    });
    return b.done();
  },
});

export const cartProp = defineModel({
  id: 'cart', name: 'Cart', category: 'prop',
  description: 'Two-wheeled wooden cart with shafts pointing to +Z, empty or loaded, or broken down with a lost wheel.',
  tags: ['vehicle', 'transport', 'farm', 'market', 'road'],
  params: {
    load: { type: 'enum', default: 'empty', options: ['empty', 'hay', 'crates', 'barrels', 'logs', ...GOODS], description: 'Cargo' },
    broken: { type: 'boolean', default: false, description: 'Tilted, with one wheel on the ground' },
    covered: { type: 'boolean', default: false, description: 'Canvas hood of a travelling merchant' },
  },
  presets: {
    hay: { description: 'Hay cart', params: { load: 'hay' } }, merchant: { description: 'Covered merchant cart', params: { covered: true, load: 'crates' } },
    broken: { description: 'Abandoned wreck', params: { broken: true } },
  },
  footprint: (p) => ({ width: p.broken ? 3.4 : 1.9, depth: 4.2, height: p.covered ? 2.4 : 1.6 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Cart'), t = p.broken ? 14 : 0, y = p.broken ? 4 : 7, z0 = -18, z1 = 6, wood = p.broken ? 'old_planks' : 'oak_planks';
    const rect = (u0: number, w0: number, u1: number, w1: number) => tilted(u0, w0, u1, w1, t, [0, y]);
    b.part('bed').extrude('z', rect(-7, y, 7, y + 1.5), z0, z1, wood).extrude('z', rect(-7, y, -6, y + 6), z0, z1, wood).extrude('z', rect(6, y, 7, y + 6), z0, z1, wood)
      .extrude('z', rect(-6, y, 6, y + 6), z0, z0 + 1, wood);
    if (!p.broken) b.extrude('z', rect(-6, y, 6, y + 4), z1 - 1, z1, wood);
    b.part('shafts').line([-5, y, z1], [-4, p.broken ? 0 : y + 1, 20], 0.7, 0.6, 'oak_beam', { mirror: 'x' });
    if (!p.broken) b.box([-5, y + 1, 18], [5, y + 2, 19], 'oak_beam');
    b.part('wheels').box([-8, y - 1, -7], [8, y, -5], 'dark_oak_beam');
    if (p.broken) { wheel(b, [12, 0, 4], 6, 'y'); wheel(b, [-9, 5, -6], 6, 'x'); } else { wheel(b, [7, 6, -6], 6, 'x'); wheel(b, [-8, 6, -6], 6, 'x'); }
    b.part('cargo');
    const g = y + 1;
    if (p.broken) b.box([9, 0, -15], [15, 5, -9], 'oak_planks').box([-15, 0, 10], [-12, 2, 14], 'canvas');
    else if (p.load === 'hay') b.ellipsoid([0, g + 4, -6], [7.5, 6.5, 12], 'hay', { noise: 0.3 });
    else if (p.load === 'crates') b.box([-5, g, -17], [1, g + 6, -11], 'oak_boards').box([-3, g, -9], [4, g + 5, -3], 'pine_planks').box([-5, g, -1], [0, g + 4, 4], 'oak_boards').box([1, g, -16], [5, g + 4, -11], 'canvas');
    else if (p.load === 'barrels') b.cylinder([-3, g, -13], 7, 2.6, 'oak_boards').cylinder([3, g, -11], 7, 2.6, 'oak_boards').cylinder([-3, g, -6], 7, 2.6, 'oak_boards').cylinder([3, g, -4], 7, 2.6, 'oak_boards').box([-6, g + 3, -16], [6, g + 4, 0], 'dark_iron', { mode: 'paint' });
    else if (p.load === 'logs') for (const [x, h] of [[-4, 1], [0, 1], [4, 1], [-2, 4], [2, 4]] as const) b.cylinder([x, g + h, -19], 26, 2, 'oak_bark', { axis: 'z' }).box([x - 2, g + h - 2, 6], [x + 3, g + h + 3, 7], '#C9A063', { mode: 'paint' });
    else if (p.load !== 'empty') { b.box([-6, g, z0 + 1], [6, g + 3, z1 - 1], 'dark_oak_boards'); pile(b, ctx.rng, p.load as Goods, [-6, z0 + 1], [6, z1 - 1], g + 3, 3); }
    if (p.covered && !p.broken) b.part('hood').extrude('z', vault(0, g + 4, 8, 1.5, 10), z0, z1, 'canvas').extrude('z', vault(0, g + 4, 6.6, 6.6, 8.6), z0, z0 + 1, 'canvas');
    return b.anchor('cargo', 'storage', [0, g, z0 - 4], 0).done();
  },
});

export const treasureChestProp = defineModel({
  id: 'treasure-chest-open', name: 'Open treasure chest', category: 'prop',
  description: 'Open chest overflowing with gold and gems, or looted and empty. Reward for dungeons, camps and shipwrecks.',
  tags: ['treasure', 'loot', 'gold', 'dungeon', 'reward'],
  params: {
    looted: { type: 'boolean', default: false, description: 'Empty chest' },
    wood: { type: 'texture', default: 'dark_oak_planks', description: 'Wood texture' },
  },
  presets: { looted: { description: 'Already emptied', params: { looted: true } } },
  footprint: () => ({ width: 1.2, depth: 1.1, height: 1 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Treasure chest'), iron = 'bronze';
    b.part('box').box([-10, 0, -6], [10, 9, 6], p.wood).carve([-8, 2, -4], [8, 9, 4]);
    b.part('lid').extrude('x', [[-6, 9], [-8, 10], [-13, 17], [-11, 19], [-7, 19], [-4, 10]], -10, 10, p.wood).extrude('x', [[-5, 10], [-6, 11], [-10, 17], [-8, 17], [-5, 12]], -8, 8, p.wood, { mode: 'carve' });
    b.part('bands').box([-8, 0, -14], [-6, 20, 7], iron, { mode: 'paint', mirror: 'x' }).box([-10, 0, 5], [-9, 9, 6], iron, { mirror: 'x' }).box([-1, 5, 6], [1, 9, 7], iron);
    if (!p.looted) {
      b.part('gold').ellipsoid([0, 7, 0], [8, 4.5, 4.4], 'gold', { noise: 0.4 });
      for (const c of ['#D0405A', '#4FA8D8', '#5FBF6A', '#E8E3F5']) b.cells([[ctx.rng.int(-6, 6), 11, ctx.rng.int(-2, 2)], [ctx.rng.int(-6, 6), 10, 3]], c);
      b.cells([[-7, 0, 8], [-4, 0, 9], [3, 0, 8], [6, 0, 9], [8, 0, 7], [2, 0, 9]], 'gold');
    }
    return b.anchor('loot', 'storage', [0, 0, 14], 180).done();
  },
});
