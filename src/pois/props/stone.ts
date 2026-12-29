import { BlueprintBuilder } from './prop-builder.js';
import { defineModel } from '../../core/registry.js';
import { rubble } from './util.js';

export const gravestoneProp = defineModel({
  id: 'gravestone', name: 'Gravestone', category: 'prop',
  description: 'Grave marker with an optional earth mound in front of it (+Z). Seed varies height and moss.',
  tags: ['grave', 'cemetery', 'death', 'graveyard', 'church'],
  params: {
    style: { type: 'enum', default: 'rounded', options: ['rounded', 'cross', 'celtic', 'slab', 'obelisk', 'wooden'], description: 'Marker shape' },
    mound: { type: 'boolean', default: true, description: 'Earth mound in front' },
    mossy: { type: 'boolean', default: false, description: 'Old and covered with moss' },
    flowers: { type: 'boolean', default: false, description: 'Fresh flowers on the grave' },
  },
  presets: { old: { description: 'Forgotten mossy stone', params: { mossy: true } }, poor: { description: 'Wooden cross', params: { style: 'wooden' } }, rich: { description: 'Obelisk with flowers', params: { style: 'obelisk', flowers: true } } },
  footprint: (p) => ({ width: 1.1, depth: p.mound ? 2.6 : 0.8, height: p.style === 'obelisk' ? 2 : 1.3 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Gravestone'), z = p.mound ? -20 : 0, h = ctx.rng.int(17, 22), t = 'stone', tex = p.style === 'wooden' ? 'dead_wood' : t, z0 = z - 2, z1 = z + 2;
    b.part('marker');
    if (p.style !== 'wooden' && p.style !== 'slab') b.box([-8, 0, z - 4], [8, 2, z + 4], 'cobblestone');
    if (p.style === 'rounded') b.box([-6, 2, z0], [6, h - 5, z1], tex).cylinder([-0.5, h - 6, z0], 4, 6, tex, { axis: 'z' }).box([-3, h - 9, z1 - 1], [3, h - 8, z1], 'dark_stone').box([-3, h - 7, z1 - 1], [3, h - 6, z1], 'dark_stone').box([-1, h - 5, z1 - 1], [1, h - 1, z1], 'dark_stone').box([-2, h - 4, z1 - 1], [2, h - 3, z1], 'dark_stone');
    else if (p.style === 'cross' || p.style === 'wooden') b.box([-2, 0, z - 1], [2, h + 4, z + 1], tex).box([-7, h - 5, z - 1], [7, h - 2, z + 1], tex);
    else if (p.style === 'celtic') b.box([-2, 2, z0], [2, h + 6, z1], tex).box([-8, h - 3, z0], [8, h + 1, z1], tex).cylinder([-0.5, h - 1, z - 1], 2, 6, tex, { axis: 'z', hollow: 1.6 });
    else if (p.style === 'slab') b.box([-8, 0, z - 3], [8, 4, p.mound ? 14 : 6], tex).box([-6, 4, z - 1], [6, 5, p.mound ? 12 : 4], 'marble').box([-1, 5, z + 1], [1, 6, 8], 'dark_stone').box([-3, 5, z + 5], [3, 6, z + 7], 'dark_stone');
    else b.box([-6, 2, z - 6], [6, 5, z + 6], tex).box([-4, 5, z - 4], [4, h + 12, z + 4], tex).box([-3, h + 12, z - 3], [3, h + 15, z + 3], tex).box([-1, h + 15, z - 1], [1, h + 17, z + 1], tex).box([-2, 12, z + 3], [2, 18, z + 4], 'dark_stone');
    if (p.mossy) b.part('moss').ellipsoid([ctx.rng.int(-6, 6), 3, z], [9, 7, 8], 'moss', { mode: 'paint', noise: 0.9 }).ellipsoid([ctx.rng.int(-5, 5), h, z], [6, 4, 6], 'moss', { mode: 'paint', noise: 0.9 });
    if (p.mound && p.style !== 'slab') b.part('mound').ellipsoid([-0.5, 0, 3], [8, 4, 19], p.mossy ? 'grass_dark' : 'dirt', { noise: 0.25 }).carve([-12, -6, -24], [12, 0, 26]);
    if (p.flowers) b.part('flowers').cells([[-2, 4, 4], [0, 4, 6], [2, 4, 5], [1, 4, 3], [-1, 4, 7]], '#D8425A').cells([[-1, 4, 5], [1, 4, 4], [0, 4, 8], [2, 4, 7]], '#F0E4F2').box([-2, 3, 3], [3, 4, 9], 'moss');
    return b.done();
  },
});

export const statueProp = defineModel({
  id: 'statue', name: 'Statue', category: 'prop',
  description: 'Stone figure on a pedestal: warrior with a sword, robed sage, winged guardian or a sitting lion. `broken` leaves head and arm on the ground.',
  tags: ['monument', 'square', 'ruin', 'temple', 'landmark'],
  params: {
    style: { type: 'enum', default: 'warrior', options: ['warrior', 'sage', 'guardian', 'lion'], description: 'Who is represented' },
    stone: { type: 'texture', default: 'limestone', description: 'Texture of the figure, for example marble, bronze, stone' },
    pedestal: { type: 'number', default: 0.9, min: 0.2, max: 2.5, description: 'Pedestal height in metres' },
    broken: { type: 'boolean', default: false, description: 'Ruined and mossy' },
  },
  presets: { hero: { description: 'Bronze hero of the city square', params: { stone: 'bronze', pedestal: 1.4 } }, ruined: { description: 'Fallen statue', params: { broken: true, stone: 'stone' } }, temple: { description: 'Marble winged guardian', params: { style: 'guardian', stone: 'marble' } } },
  footprint: (p) => ({ width: p.broken ? 2.8 : 1.9, depth: p.broken ? 2.8 : 1.9, height: p.pedestal + 2.5 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, 'Statue'), y = b.v(p.pedestal), s = typeof p.stone === 'string' ? { id: p.stone, scale: 3 } : p.stone;
    b.part('pedestal').box([-16, 0, -16], [16, 3, 16], 'stone_bricks').box([-13, 3, -13], [13, y - 2, 13], 'stone_bricks').box([-15, y - 2, -15], [15, y, 15], 'stone').box([-6, Math.round(y * 0.4), 13], [6, Math.round(y * 0.75), 14], 'bronze');
    b.part('figure');
    if (p.style === 'lion') {
      b.box([-7, y, -11], [7, y + 13, 1], s).ellipsoid([-0.5, y + 12, -3], [7, 9, 8], s).box([-6, y, 1], [-2, y + 15, 6], s, { mirror: 'x' }).box([-6, y, 5], [-2, y + 3, 10], s, { mirror: 'x' });
      if (!p.broken) b.ellipsoid([-0.5, y + 24, 2], [9, 9, 6], { id: 'sandstone', tint: '#C9BBA0', scale: 3 }).box([-5, y + 19, 4], [5, y + 29, 10], s).box([-3, y + 19, 10], [3, y + 24, 13], s).box([-2, y + 23, 13], [2, y + 24, 14], 'dark_stone').box([2, y + 25, 9], [4, y + 27, 11], 'dark_stone', { mirror: 'x' }).box([4, y + 29, 5], [7, y + 32, 7], s, { mirror: 'x' });
      b.curve([[8, y + 1, -10], [12, y + 3, -8], [11, y + 6, -4]], 1.3, 1.6, s);
    } else {
      const robe = p.style !== 'warrior';
      if (robe) b.cylinder([-0.5, y, -0.5], 24, 8, s, { radiusTop: 5 }).box([-1, y, 5], [1, y + 18, 8], { id: 'dark_stone', scale: 3 }, { mode: 'paint' });
      else b.box([1, y, -3], [6, y + 18, 3], s, { mirror: 'x' }).box([1, y, 2], [6, y + 3, 6], s, { mirror: 'x' }).box([-7, y + 15, -4], [7, y + 20, 4], s);
      b.box([-7, y + 20, -4], [7, y + 34, 4], s);
      if (p.style === 'warrior') b.box([-10, y + 30, -5], [10, y + 35, 5], s).box([-9, y + 8, -6], [9, y + 34, -4], s).box([-8, y + 18, -4], [8, y + 20, 5], 'dark_stone');
      if (!p.broken) {
        b.box([-2, y + 34, -2], [2, y + 36, 2], s).box([-4, y + 36, -4], [4, y + 45, 4], s).box([-1, y + 39, 4], [1, y + 41, 5], s).box([1, y + 41, 3], [3, y + 42, 4], 'dark_stone', { mirror: 'x' });
        if (p.style === 'warrior') b.box([-5, y + 41, -5], [5, y + 46, 3], s, { mode: 'fill' }).box([-1, y + 45, -5], [1, y + 49, 4], s);
        if (p.style === 'sage') b.box([-5, y + 38, -5], [5, y + 47, 2], s, { mode: 'fill' }).box([-3, y + 32, 4], [3, y + 39, 6], s);
        if (p.style === 'guardian') b.cylinder([-0.5, y + 49, -0.5], 1, 5, 'gold', { hollow: 1.2 });
      }
      if (p.style === 'guardian') b.extrude('z', [[4, y + 22], [9, y + 14], [15, y + 22], [18, y + 40], [15, y + 46], [8, y + 38], [4, y + 34]], -7, -5, s, { mirror: 'x' });
      if (p.style === 'warrior') {
        b.box([-10, y + 19, -3], [-7, y + 33, 3], s).box([-14, y + 8, 3], [-4, y + 25, 5], s).box([-10, y + 14, 5], [-8, y + 20, 6], 'dark_stone');
        if (p.broken) b.box([7, y + 26, -3], [10, y + 33, 3], s);
        else b.box([7, y + 27, -2], [11, y + 32, 9], s).box([8, y + 1, 9], [10, y + 32, 11], s).box([5, y + 28, 8], [13, y + 30, 12], s).box([8, y + 32, 9], [10, y + 36, 11], s);
      } else {
        b.box([-10, y + 20, -3], [-7, y + 33, 3], s);
        if (!p.broken) b.box([7, y + 26, -3], [10, y + 33, 3], s).box([-7, y + 22, 4], [7, y + 26, 7], s).box([-10, y + 20, 3], [-7, y + 24, 7], s).box([7, y + 22, 3], [10, y + 26, 7], s);
        if (p.style === 'sage') b.box([-4, y + 25, 6], [4, y + 27, 11], 'marble');
      }
    }
    if (p.broken) {
      b.part('fallen').box([15, 0, 14], [24, 8, 22], s).box([-24, 0, 12], [-10, 4, 16], s);
      rubble(b, ctx.rng, 8, 25, 25, 5, s);
      b.part('moss').ellipsoid([-8, 3, 8], [14, 9, 14], 'moss', { mode: 'paint', noise: 0.9 }).ellipsoid([4, y + 20, 0], [9, 12, 9], 'moss', { mode: 'paint', noise: 1 });
    }
    return b.anchor('front', 'interact', [0, 0, 26], 180).done();
  },
});

export const fountainProp = defineModel({
  id: 'fountain', name: 'Fountain', category: 'prop',
  description: 'Stone fountain with water, from a village basin to a tiered city fountain. Centrepiece of squares and gardens.',
  tags: ['water', 'square', 'plaza', 'city', 'garden', 'landmark'],
  params: {
    radius: { type: 'number', default: 2.2, min: 1, max: 6, description: 'Outer radius of the basin in metres' },
    style: { type: 'enum', default: 'tiered', options: ['tiered', 'basin', 'obelisk'], description: 'tiered = bowls, basin = low spout, obelisk = central pillar' },
    dry: { type: 'boolean', default: false, description: 'Abandoned, without water' },
    stone: { type: 'texture', default: 'limestone', description: 'Stone texture' },
  },
  presets: { village: { description: 'Small stone basin', params: { style: 'basin', radius: 1.4, stone: 'cobblestone' } }, grand: { description: 'Large city fountain', params: { radius: 3.8, stone: 'marble' } }, dry: { description: 'Dry and mossy', params: { dry: true, stone: 'mossy_stone_bricks' } } },
  footprint: (p) => ({ width: p.radius * 2 + 0.2, depth: p.radius * 2 + 0.2, height: p.style === 'basin' ? 1.6 : p.radius * 1.1 + 1 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Fountain'), r = b.v(p.radius), c = [-0.5, 0, -0.5] as const, s = p.stone, H = p.style === 'basin' ? 13 : Math.round(r * 0.9) + 8, g = p.dry ? undefined : 'water';
    b.part('basin').cylinder([c[0], 0, c[2]], 1, r, 'stone').cylinder([c[0], 1, c[2]], 5, r - 1, s, { hollow: 2.5 }).cylinder([c[0], 5, c[2]], 1, r, s, { hollow: 3.6 });
    if (g) b.part('water').cylinder([c[0], 1, c[2]], 3, r - 3, g); else b.part('water').cylinder([c[0], 1, c[2]], 1, r - 3, 'mud');
    b.part('column').cylinder([c[0], 1, c[2]], 5, r * 0.25 + 1, s).cylinder([c[0], 6, c[2]], H - 6, r * 0.09 + 1, s);
    if (p.style === 'tiered') {
      const bowl = (y: number, br: number): void => {
        b.cylinder([c[0], y, c[2]], 2, br * 0.5, s, { radiusTop: br }).cylinder([c[0], y + 2, c[2]], 1, br, s, { hollow: 1.3 });
        if (!g) return;
        b.cylinder([c[0], y + 2, c[2]], 1, br - 1.3, g);
        const d = Math.round(br) + 1;
        b.box([-1, 3, d - 1], [1, y + 3, d], g, { mirror: 'z' }).box([d - 1, 3, -1], [d, y + 3, 1], g, { mirror: 'x' });
      };
      bowl(Math.round(H * 0.55), r * 0.55); bowl(H - 2, r * 0.28);
      if (g) b.cylinder([c[0], H, c[2]], 4, 1.2, '#D6EEF7', { radiusTop: 0.5 }).anchor('spray', 'spray', [0, H + 3, 0]);
    } else if (p.style === 'obelisk') {
      b.box([-3, 6, -3], [3, H + 5, 3], s).box([-2, H + 5, -2], [2, H + 7, 2], s).box([-1, H + 7, -1], [1, H + 9, 1], 'gold');
      if (g) for (const d of [3, 4, 5]) b.box([-1, 4, d], [1, 13 - (d - 3) * 3, d + 1], g, { mirror: 'z' }).box([d, 4, -1], [d + 1, 13 - (d - 3) * 3, 1], g, { mirror: 'x' });
    } else {
      b.cylinder([c[0], H - 3, c[2]], 2, 2.6, s);
      if (g) b.box([0, 4, 3], [1, H - 2, 4], g, { mirror: 'xz' }).box([3, 4, 0], [4, H - 2, 1], g, { mirror: 'xz' });
    }
    return b.anchor('water', 'interact', [0, 0, r + 4], 180).done();
  },
});

export const standingStoneProp = defineModel({
  id: 'standing-stone', name: 'Standing stone', category: 'prop',
  description: 'Rough megalith, single or as a trilithon (two uprights and a lintel), optionally carved with glowing runes.',
  tags: ['megalith', 'druid', 'magic', 'ancient', 'monolith'],
  params: {
    height: { type: 'number', default: 2.6, min: 0.8, max: 7, description: 'Height in metres' },
    style: { type: 'enum', default: 'menhir', options: ['menhir', 'trilithon', 'monolith', 'fallen'], description: 'menhir = single stone, trilithon = gate, monolith = smooth dark slab, fallen = lying down' },
    runes: { type: 'enum', default: 'none', options: ['none', 'carved', 'glowing'], description: 'Runes on the front' },
  },
  presets: { gate: { description: 'Trilithon', params: { style: 'trilithon', height: 3.4 } }, runestone: { description: 'Glowing runestone', params: { runes: 'glowing' } }, monolith: { description: 'Mysterious black slab', params: { style: 'monolith', height: 4.5, runes: 'glowing' } } },
  footprint: (p) => (p.style === 'trilithon' ? { width: p.height * 1.15 + 0.4, depth: 1.2, height: p.height } : p.style === 'fallen' ? { width: 1.6, depth: p.height + 0.6, height: 0.8 } : { width: p.height * 0.42 + 0.6, depth: p.height * 0.3 + 0.7, height: p.height }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Standing stone'), h = b.v(p.height), rng = ctx.rng, tex = 'stone';
    const upright = (x: number, w: number, top: number): void => {
      const l = rng.int(-1, 1);
      b.extrude('z', [[x - w, 0], [x + w, 0], [x + w - 1 + l, top * 0.6], [x + w * 0.6 + l, top - 1], [x + l, top], [x - w * 0.7 + l, top - 2], [x - w + 0.5, top * 0.5]], -3, 3, tex);
      b.extrude('z', [[x - w + 1, 0], [x + w - 1, 0], [x + w - 2 + l, top * 0.7], [x - w + 2 + l, top * 0.75]], 3, 4, tex).extrude('z', [[x - w + 1, 0], [x + w - 1, 0], [x + w * 0.4, top * 0.5], [x - w + 2, top * 0.6]], -4, -3, tex);
    };
    b.part('stone');
    if (p.style === 'trilithon') {
      const d = Math.round(h * 0.38), w = Math.max(3, Math.round(h * 0.13)), lid = Math.max(3, Math.round(h * 0.16));
      upright(-d, w, h - lid + 1); upright(d, w, h - lid + 1);
      b.box([-d - w - 1, h - lid, -4], [d + w + 1, h - 1, 4], tex).box([-d - w + 1, h - 1, -3], [d + w - 2, h, 3], tex);
    } else if (p.style === 'fallen') { b.box([-6, 0, Math.round(-h / 2)], [5, 4, Math.round(h / 2)], tex).box([-5, 4, Math.round(-h / 2) + 2], [4, 6, Math.round(h / 2) - 3], tex); }
    else if (p.style === 'monolith') { const w = Math.round(h * 0.17); b.box([-w, 0, -3], [w, h, 3], 'obsidian').box([-w - 2, 0, -5], [w + 2, 2, 5], 'basalt'); }
    else upright(0, Math.max(4, Math.round(h * 0.18)), h);
    b.part('moss').ellipsoid([rng.int(-5, 5), 0, 0], [h * 0.25, h * 0.22, 8], 'moss', { mode: 'paint', noise: 1 });
    if (p.runes !== 'none' && p.style !== 'fallen') {
      const t = p.runes === 'glowing' ? 'magic_glow' : 'dark_stone', x = p.style === 'trilithon' ? -Math.round(h * 0.38) : 0, z = p.style === 'monolith' ? 2 : 3;
      b.part('runes');
      for (let y = Math.round(h * 0.25), i = 0; y < h * 0.66; y += 5, i++) {
        const f = (dx: number, dy: number, w: number, k: number): void => { b.box([x + dx, y + dy, z], [x + dx + w, y + dy + k, z + 1], t, p.style === 'monolith' ? {} : {}); };
        f(0, 0, 1, 4); if (i % 3 === 0) { f(-1, 3, 3, 1); } else if (i % 3 === 1) { f(1, 1, 1, 1); f(-1, 2, 1, 1); } else { f(-2, 1, 2, 1); f(1, 3, 1, 1); }
      }
    }
    return b.done();
  },
});

export const brokenColumnProp = defineModel({
  id: 'broken-column', name: 'Column', category: 'prop',
  description: 'Fluted classical column, whole or snapped, with an optional fallen drum. Use several for temple ruins.',
  tags: ['ruin', 'temple', 'ancient', 'pillar', 'column'],
  params: {
    height: { type: 'number', default: 2.2, min: 0.4, max: 7, description: 'Standing height in metres' },
    radius: { type: 'number', default: 0.35, min: 0.2, max: 0.8, description: 'Shaft radius in metres' },
    whole: { type: 'boolean', default: false, description: 'Intact, with capital' },
    fallen: { type: 'boolean', default: false, description: 'A piece of the shaft lies beside it' },
    stone: { type: 'texture', default: 'limestone', description: 'Stone texture' },
  },
  presets: { whole: { description: 'Intact column', params: { whole: true, height: 4 } }, fallen: { description: 'Snapped with its drum', params: { fallen: true, height: 1.4 } } },
  footprint: (p) => ({ width: p.fallen ? p.radius * 6 + 1.8 : p.radius * 3.2, depth: p.fallen ? 2.6 : p.radius * 3.2, height: p.height }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Column'), h = b.v(p.height), r = b.v(p.radius), q = Math.round(r * 1.5), s = p.stone;
    b.part('base').box([-q, 0, -q], [q, 1, q], s).cylinder([-0.5, 1, -0.5], 1, r + 0.8, s);
    b.part('shaft').cylinder([-0.5, 2, -0.5], h - 2, r, s, { radiusTop: r * 0.88 });
    b.box([-1, 3, -r - 1], [0, h, r + 1], { id: 'stone', tint: '#D8D0C0' }, { mode: 'paint' }).box([-r - 1, 3, -1], [r + 1, h, 0], { id: 'stone', tint: '#D8D0C0' }, { mode: 'paint' });
    if (p.whole) b.part('capital').cylinder([-0.5, h - 3, -0.5], 2, r, s, { radiusTop: r + 1 }).box([-q, h - 1, -q], [q, h, q], s);
    else b.part('break').carve([0, h - 2, -r - 1], [r + 2, h, r + 2]).carve([-r - 1, h - 1, 0], [r + 2, h, r + 2]);
    if (p.fallen) { b.part('drum').cylinder([Math.round(r * 2 + 4), r - 1, -9], 15, r, s, { axis: 'z' }); rubble(b, ctx.rng, 6, r * 3 + 6, 11, 3, s); }
    return b.done();
  },
});
