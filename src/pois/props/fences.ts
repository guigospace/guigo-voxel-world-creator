import { BlueprintBuilder } from './prop-builder.js';
import { defineModel } from '../../core/registry.js';
import { rubble } from './util.js';

const STYLES = ['wood', 'picket', 'wattle', 'stone', 'iron', 'log', 'broken'] as const;

export const fenceProp = defineModel({
  id: 'fence', name: 'Fence', category: 'prop',
  followsGround: true,
  description: 'Straight fence along X, exactly `length` metres, ending flush so pieces join end to end. Styles from farm rails to iron railings and low stone walls.',
  tags: ['fence', 'boundary', 'farm', 'garden', 'graveyard', 'wall'],
  params: {
    length: { type: 'number', default: 4, min: 0.4, max: 40, description: 'Length in metres along X' },
    style: { type: 'enum', default: 'wood', options: STYLES, description: 'wood = two rails, picket = white garden, wattle = woven, stone = low wall, iron = railing, log = pointed stakes, broken = decayed rails' },
    height: { type: 'number', default: 1.1, min: 0.5, max: 2.2, description: 'Height in metres' },
  },
  presets: { garden: { description: 'White pickets', params: { style: 'picket', height: 0.9 } }, graveyard: { description: 'Iron railing', params: { style: 'iron', height: 1.4 } }, field: { description: 'Dry stone wall', params: { style: 'stone', height: 0.8 } } },
  footprint: (p) => ({ width: p.length, depth: p.style === 'stone' ? 0.5 : 0.4, height: p.height }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Fence'), n = b.v(p.length), x0 = -Math.floor(n / 2), x1 = x0 + n, h = b.v(p.height), rng = ctx.rng;
    const posts = (tex: string, top: number, every = 20): number[] => {
      // half-width posts at both ends: two joined pieces form one full post
      b.part('posts').box([x0, 0, -1], [x0 + 1, top, 1], tex).box([x1 - 1, 0, -1], [x1, top, 1], tex);
      const spans = Math.max(1, Math.round(n / every)), xs: number[] = [];
      for (let i = 1; i < spans; i++) { const x = x0 + Math.round((i * n) / spans); xs.push(x); b.box([x - 1, 0, -1], [x + 1, top, 1], tex); }
      return [x0, ...xs, x1];
    };
    if (p.style === 'wood') { posts('oak_beam', h); b.part('rails').box([x0, Math.round(h * 0.38), 0], [x1, Math.round(h * 0.38) + 1, 1], 'oak_boards').box([x0, Math.round(h * 0.78), 0], [x1, Math.round(h * 0.78) + 1, 1], 'oak_boards'); }
    else if (p.style === 'picket') {
      posts('cloth_white', h);
      b.part('rails').box([x0, 2, -1], [x1, 3, 0], 'cloth_white').box([x0, h - 4, -1], [x1, h - 3, 0], 'cloth_white');
      const c = Math.floor((n - 1) / 2);
      if (c > 0) b.part('pickets').box([x0 + 1, 1, 0], [x0 + 2, h - 1, 1], 'plaster_white', { repeat: { count: c, step: [2, 0, 0] } });
    } else if (p.style === 'wattle') { posts('oak_bark', h, 8); b.part('weave').box([x0, 0, 0], [x1, h - 2, 1], { id: 'thatch', tint: '#B59A78' }); }
    else if (p.style === 'stone') {
      b.part('wall').box([x0, 0, -2], [x1, h - 1, 2], 'cobblestone').box([x0, h - 1, -1], [x1, h, 1], 'mossy_cobblestone');
      for (let x = x0 + 1; x < x1 - 3; x += rng.int(4, 7)) b.box([x, h - 1, -2], [Math.min(x1, x + 3), h, 2], 'cobblestone');
    } else if (p.style === 'iron') {
      b.part('base').box([x0, 0, -1], [x1, 2, 1], 'stone_bricks'); posts('dark_iron', h + 1, 25);
      const c = Math.floor((n - 1) / 2);
      if (c > 0) b.part('bars').box([x0 + 1, 2, 0], [x0 + 2, h, 1], 'dark_iron', { repeat: { count: c, step: [2, 0, 0] } });
      b.box([x0, 3, 0], [x1, 4, 1], 'dark_iron').box([x0, h - 3, 0], [x1, h - 2, 1], 'dark_iron');
    } else if (p.style === 'log') {
      b.part('stakes');
      for (let x = x0; x < x1; x += 2) { const t = h - rng.int(0, 2), w = Math.min(2, x1 - x); b.box([x, 0, -1], [x + w, t - 1, 1], (x - x0) % 4 ? 'oak_bark' : 'pine_bark').box([x, t - 1, 0], [x + 1, t, 1], '#C9A063'); }
      b.part('ropes').box([x0, Math.round(h * 0.6), 1], [x1, Math.round(h * 0.6) + 1, 2], 'hay');
    } else {
      const xs = posts('dead_wood', h - 1);
      b.part('rails');
      for (let i = 0; i + 1 < xs.length; i++) {
        const a = xs[i]!, z = xs[i + 1]!;
        if (rng.chance(0.65)) b.box([a, Math.round(h * 0.38), 0], [z, Math.round(h * 0.38) + 1, 1], 'old_planks');
        if (rng.chance(0.5)) b.line([a, Math.round(h * 0.78), 0], [z - 2, rng.chance(0.5) ? 0 : Math.round(h * 0.78), 0], 0.5, 0.5, 'old_planks');
      }
    }
    return b.done();
  },
});

export const fenceGateProp = defineModel({
  id: 'fence-gate', name: 'Fence gate', category: 'prop',
  description: 'Double gate between two posts, open or closed; joins `fence` pieces of the same style. An optional lintel carries a hanging sign.',
  tags: ['fence', 'gate', 'entrance', 'farm'],
  params: {
    width: { type: 'number', default: 2.6, min: 1.2, max: 6, description: 'Total width in metres along X, posts included' },
    style: { type: 'enum', default: 'wood', options: STYLES, description: 'Same styles as `fence`' },
    open: { type: 'boolean', default: true, description: 'Leaves swung inwards (-Z)' },
    lintel: { type: 'boolean', default: false, description: 'High posts with a beam and a sign above' },
  },
  presets: { ranch: { description: 'High ranch entrance with sign', params: { lintel: true, width: 3.4 } }, graveyard: { description: 'Closed iron gate', params: { style: 'iron', open: false } } },
  footprint: (p) => ({ width: p.width, depth: p.open ? p.width : 0.4, height: p.lintel ? 3.3 : 1.5 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Gate'), n = b.v(p.width), a = Math.floor(n / 2), H = p.lintel ? 30 : 14, iron = p.style === 'iron', stone = p.style === 'stone' || iron;
    const post = stone ? 'stone_bricks' : p.style === 'picket' ? 'cloth_white' : p.style === 'broken' ? 'dead_wood' : 'oak_beam', leaf = iron ? 'dark_iron' : p.style === 'picket' ? 'plaster_white' : p.style === 'broken' ? 'old_planks' : 'oak_boards';
    b.part('posts').box([a - 2, 0, -1], [a, H, 1], post, { mirror: 'x' });
    if (stone) b.box([a - 3, 0, -2], [a, H - 2, 2], post, { mirror: 'x' }).box([a - 3, H - 2, -2], [a, H - 1, 2], 'stone', { mirror: 'x' });
    if (p.lintel) b.part('lintel').box([-a - 1, 27, -1], [a + 1, 29, 1], post).box([-6, 20, 0], [6, 26, 1], 'dark_oak_planks').box([-5, 22, 1], [5, 24, 2], 'cloth_yellow').box([4, 26, 0], [5, 27, 1], 'dark_iron', { mirror: 'x' });
    const w = a - 2;
    b.part('leaves');
    if (p.open) {
      for (const y of [3, 6, 9]) b.box([w - 1, y, -w], [w, y + 1, 0], leaf, { mirror: 'x' });
      b.box([w - 1, 2, -w], [w, 11, 1 - w], leaf, { mirror: 'x' });
      if (iron) b.box([w - 1, 2, -2], [w, 11, -1], leaf, { mirror: 'x', repeat: { count: Math.floor((w - 1) / 2), step: [0, 0, -2] } });
    } else {
      for (const y of [3, 6, 9]) b.box([-w, y, 0], [w, y + 1, 1], leaf);
      b.box([0, 2, 0], [1, 11, 1], leaf, { mirror: 'x' });
      if (iron) b.box([-w, 2, 0], [1 - w, 11, 1], leaf, { repeat: { count: w, step: [2, 0, 0] } });
    }
    return b.anchor('gate', 'door', [0, 0, 6], 0).done();
  },
});

export const barricadeProp = defineModel({
  id: 'barricade', name: 'Barricade', category: 'prop',
  description: 'Defensive obstacle along X: crossed sharpened stakes, sandbags, or furniture and planks piled in a hurry.',
  tags: ['defence', 'war', 'bandit', 'battlefield', 'roadblock'],
  params: {
    length: { type: 'number', default: 3, min: 1, max: 10, description: 'Length in metres' },
    style: { type: 'enum', default: 'stakes', options: ['stakes', 'sandbags', 'junk'], description: 'Type of obstacle' },
  },
  presets: { sandbags: { description: 'Sandbag line', params: { style: 'sandbags' } }, junk: { description: 'Improvised road block', params: { style: 'junk' } } },
  footprint: (p) => ({ width: p.length + 0.2, depth: 1.6, height: 1.4 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Barricade'), a = Math.floor(b.v(p.length) / 2), rng = ctx.rng;
    if (p.style === 'stakes') {
      b.part('beam').box([-a, 5, -1], [a, 7, 1], 'oak_bark');
      b.part('stakes');
      for (let x = 2 - a; x < a - 1; x += 4) {
        b.line([x, 0, -6], [x, 11, 6], 0.9, 0.7, 'oak_beam').line([x + 1, 0, 6], [x + 1, 11, -6], 0.9, 0.7, 'pine_bark');
        b.box([x, 11, 6], [x + 1, 13, 7], '#D9B981').box([x + 1, 11, -7], [x + 2, 13, -6], '#D9B981');
      }
    } else if (p.style === 'sandbags') {
      b.part('bags');
      for (let row = 0; row < 4; row++) for (let x = -a + 3 + (row % 2) * 3; x < a - 2; x += 6)
        for (const z of row < 2 ? [-3, 3] : [0]) b.ellipsoid([x, row * 2.4 + 1, z], [3.3, 1.7, 3.2], rng.chance(0.5) ? 'canvas' : { id: 'canvas', shade: 0.86 });
      b.carve([-a - 2, -2, -8], [a + 2, 0, 8]);
    } else {
      b.part('junk').box([-a, 0, -4], [6 - a, 7, 3], 'oak_planks').cylinder([a - 4, 0, 0], 9, 3.4, 'oak_boards').cylinder([a - 4, 2, 0], 1, 5, 'dark_iron', { mode: 'paint' });
      b.box([6 - a, 0, -2], [a - 8, 5, 2], 'old_planks').ellipsoid([0, 6, 0], [4, 2.5, 3], 'canvas');
      for (let x = 1 - a; x < a - 4; x += 6) b.line([x, 0, 5], [x + rng.int(2, 6), 12, -2], 0.8, 0.8, 'dark_oak_boards');
      b.box([-a, 7, 0], [a, 9, 1], 'oak_boards');
    }
    return b.done();
  },
});

export const ruinedWallProp = defineModel({
  id: 'ruined-wall', name: 'Ruined wall', category: 'prop',
  description: 'Broken stone wall along X with a jagged top, optional window or arch, moss and rubble at its feet. Build ruins with several.',
  tags: ['ruin', 'wall', 'ancient', 'abandoned', 'stone'],
  params: {
    length: { type: 'number', default: 5, min: 1.5, max: 14, description: 'Length in metres' },
    height: { type: 'number', default: 2.6, min: 0.6, max: 7, description: 'Height of the best preserved part in metres' },
    opening: { type: 'enum', default: 'none', options: ['none', 'window', 'arch'], description: 'Opening in the middle' },
    stone: { type: 'texture', default: 'mossy_stone_bricks', description: 'Wall texture' },
    burnt: { type: 'boolean', default: false, description: 'Charred timber and soot' },
  },
  presets: { arch: { description: 'Lonely arch', params: { opening: 'arch', height: 3.6, length: 4.6 } }, burnt: { description: 'Burnt house wall', params: { burnt: true, opening: 'window', stone: 'cobblestone' } } },
  footprint: (p) => ({ width: p.length, depth: 1.6, height: p.height }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Ruined wall'), n = b.v(p.length), x0 = -Math.floor(n / 2), x1 = x0 + n, h = b.v(p.height), rng = ctx.rng, peak = rng.range(0.25, 0.75);
    b.part('wall');
    for (let x = x0; x < x1;) {
      const w = Math.min(x1 - x, rng.int(2, 5)), t = (x + w / 2 - x0) / n, arch = p.opening === 'arch' && Math.abs(x + w / 2) < 16;
      const f = arch ? 0.92 : Math.max(0.18, 1 - Math.abs(t - peak) * 1.35 - rng.range(0, 0.22));
      b.box([x, 0, -2], [x + w, Math.max(2, Math.round(h * f)), 2], p.stone);
      x += w;
    }
    if (p.opening === 'window') b.part('opening').carve([-4, Math.round(h * 0.34), -2], [4, Math.round(h * 0.7), 2]).box([-5, Math.round(h * 0.34) - 1, -3], [5, Math.round(h * 0.34), 3], 'stone');
    if (p.opening === 'arch') b.part('opening').carve([-8, 0, -2], [8, Math.round(h * 0.55), 2]).cylinder([-0.5, Math.round(h * 0.55), -3], 6, 8, 'stone', { axis: 'z', mode: 'carve' }).box([-10, 0, -3], [-8, Math.round(h * 0.55), 3], 'stone', { mirror: 'x' });
    if (p.burnt) b.part('timber').box([x0, 0, -2], [x1, h, 2], { id: 'ash', shade: 1.25 }, { mode: 'paint', repeat: { count: 1, step: [0, 0, 0] } }).box([x0, 0, -2], [x1, Math.round(h * 0.5), 2], p.stone, { mode: 'paint' }).line([x0 + 4, 0, 6], [x0 + 12, Math.round(h * 0.7), 2], 1, 1, '#2B2523');
    b.part('rubble');
    rubble(b, rng, Math.round(n / 6), n / 2, 7, 5, p.stone);
    return b.done();
  },
});
