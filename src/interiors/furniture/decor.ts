import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import { clothParam, flat, GOLD, half, shade, STEEL, VOXEL, vox, WAX, woodParam } from '../helpers.js';

export const rug = defineModel({
  id: 'rug', name: 'Rug', category: 'furniture', tags: ['floor', 'decoration', 'carpet'],
  description: 'Flat rug, 5 cm thick; furniture may stand on it. Use a long narrow one as a hall runner.',
  params: {
    width: { type: 'number', default: 2, min: 0.5, max: 8, description: 'Size along x in metres' }, depth: { type: 'number', default: 1.4, min: 0.5, max: 16, description: 'Size along z in metres' },
    style: { type: 'enum', default: 'bordered', options: ['bordered', 'medallion', 'striped', 'round', 'fur'], description: 'Pattern; fur is a hide' },
    color: { type: 'texture', default: '#9E2F2F', description: 'Main colour or texture' }, border: { type: 'texture', default: '#D9B25F', description: 'Border and pattern colour' },
  },
  presets: { runner: { description: 'Royal hall runner', params: { width: 1.4, depth: 6 } }, persian: { description: 'Medallion rug', params: { style: 'medallion', width: 2.4, depth: 1.7, color: '#7E2A33' } }, fur: { description: 'Animal hide', params: { style: 'fur', width: 1.8, depth: 1.4, color: '#7A5A3C', border: '#9A7A58' } }, blue: { description: 'Round blue rug', params: { style: 'round', width: 1.8, depth: 1.8, color: '#37589F', border: '#DCD6C4' } } },
  footprint: (p) => ({ width: p.width, depth: p.depth, height: 0.05 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Rug'), w = half(p.width), d = half(p.depth), dark = shade(p.color, 0.7);
    if (p.style === 'round') {
      const ring = (k: number, tex: typeof p.color): void => { b.extrude('y', Array.from({ length: 40 }, (_, i): [number, number] => { const a = (i / 40) * Math.PI * 2; return [Math.cos(a) * (w - k), Math.sin(a) * (d - k)]; }), 0, 1, tex); };
      b.part('rug'); ring(0, dark); ring(1.5, p.border); ring(3, p.color); ring(Math.min(w, d) * 0.55, p.border); ring(Math.min(w, d) * 0.55 + 1.5, dark);
    } else if (p.style === 'fur') {
      b.part('rug').extrude('y', [[-w, -d + 2], [-w * 0.6, -d], [-w * 0.45, -d * 0.7], [w * 0.4, -d * 0.7], [w * 0.65, -d], [w, -d + 3], [w * 0.75, -d * 0.4], [w * 0.75, d * 0.35], [w, d - 3], [w * 0.7, d], [w * 0.45, d * 0.7], [-w * 0.4, d * 0.7], [-w * 0.6, d], [-w, d - 2], [-w * 0.72, d * 0.3], [-w * 0.72, -d * 0.4]], 0, 1, p.color);
      b.extrude('y', [[-w * 0.5, -d * 0.4], [w * 0.5, -d * 0.4], [w * 0.55, d * 0.4], [-w * 0.5, d * 0.4]], 0, 1, p.border);
    } else {
      b.part('rug').box([-w, 0, -d], [w, 1, d], dark).box([-w + 1, 0, -d + 1], [w - 1, 1, d - 1], p.border).box([-w + 2, 0, -d + 2], [w - 2, 1, d - 2], p.color);
      if (p.style === 'striped') for (let z = -d + 4; z < d - 3; z += 5) b.box([-w + 2, 0, z], [w - 2, 1, z + 2], p.border).box([-w + 2, 0, z + 2], [w - 2, 1, z + 3], dark);
      else {
        if (w > 8 && d > 8) b.box([-w + 5, 0, -d + 5], [w - 5, 1, d - 5], p.border).box([-w + 6, 0, -d + 6], [w - 6, 1, d - 6], p.style === 'medallion' ? dark : p.color);
        const diamond = (cz: number, rx: number, rz: number, tex: typeof p.color): void => { b.extrude('y', [[-rx, cz], [0, cz - rz], [rx, cz], [0, cz + rz]], 0, 1, tex); };
        if (p.style === 'medallion' && w > 8 && d > 8) { const rx = (w - 7) * 0.8, rz = (d - 7) * 0.9; diamond(0, rx, rz, p.border); diamond(0, rx - 2, rz - 2, p.color); diamond(0, rx * 0.35, rz * 0.35, p.border); }
        else if (w > 8 && d > 16) for (let z = -Math.floor((d - 10) / 14) * 14; z <= d - 10; z += 14) { diamond(z, Math.min(5, w - 7), 5, p.border); diamond(z, Math.min(3, w - 9), 3, dark); }
      }
    }
    return b.done();
  },
});

const SCENES = ['landscape', 'portrait', 'sea', 'castle', 'still-life'] as const;
export const painting = defineModel({
  id: 'painting', name: 'Painting', category: 'furniture', tags: ['wall', 'decoration', 'art'],
  description: 'Framed picture for a wall (back at -Z). Mount it at y = 1.2 to 1.5 m, above low furniture.',
  params: { width: { type: 'number', default: 0.9, min: 0.4, max: 2.4, description: 'Width in metres' }, height: { type: 'number', default: 0.7, min: 0.4, max: 1.8, description: 'Height in metres' }, scene: { type: 'enum', default: 'landscape', options: SCENES, description: 'Subject of the picture' }, frame: { type: 'texture', default: GOLD, description: 'Frame texture' } },
  presets: { portrait: { description: 'Ancestor portrait', params: { width: 0.7, height: 0.9, scene: 'portrait' } }, sea: { description: 'Large seascape', params: { width: 1.4, height: 0.8, scene: 'sea' } } },
  footprint: (p) => ({ width: p.width, depth: 0.1, height: p.height }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Painting'), w = half(p.width), h = vox(p.height), hills = Math.round(h * 0.45);
    b.part('frame').box([-w, 0, -1], [w, h, 1], p.frame).carve([-w + 1, 1, 0], [w - 1, h - 1, 1]);
    const fill = (x0: number, y0: number, x1: number, y1: number, tex: string): void => { const X0 = Math.max(-w + 1, x0), X1 = Math.min(w - 1, x1), Y0 = Math.max(1, y0), Y1 = Math.min(h - 1, y1); if (X1 > X0 && Y1 > Y0) b.box([X0, Y0, -1], [X1, Y1, 0], tex); };
    b.part('picture');
    if (p.scene === 'portrait') { fill(-w, 0, w, h, '#3E4A3C'); fill(-4, 0, 4, hills - 2, '#5B2E3A'); fill(-1, 0, 1, hills - 2, '#E8E0CC'); fill(-2, hills - 2, 2, hills + 3, '#D9A47E'); fill(-3, hills + 2, 3, hills + 4, '#4A2F1A'); fill(-3, hills - 1, -2, hills + 2, '#4A2F1A'); fill(2, hills - 1, 3, hills + 2, '#4A2F1A'); }
    else if (p.scene === 'still-life') { fill(-w, 0, w, h, '#5A4636'); fill(-w, 0, w, 4, '#8A5F37'); fill(-4, 4, 1, 6, '#C9CDD2'); fill(-3, 6, -1, 8, '#C23B30'); fill(-1, 6, 1, 7, '#E0A030'); fill(2, 4, 4, 9, '#3B6B3F'); }
    else {
      fill(-w, 0, w, h, p.scene === 'sea' ? '#E8B98A' : '#9CC4DC'); fill(w - 6, h - 5, w - 4, h - 3, '#FFE9A8');
      if (p.scene === 'sea') { fill(-w, 0, w, hills, '#2F6E94'); fill(-w, hills - 2, w, hills - 1, '#7FB4C8'); fill(-3, hills - 1, 4, hills + 1, '#5F3F22'); fill(-1, hills + 1, 3, hills + 5, '#EFEBE2'); }
      else {
        fill(-w, 0, w, hills, '#6E9A4A'); fill(-w, hills, -1, hills + 2, '#5B7F8C'); fill(-w + 2, hills + 2, -4, hills + 3, '#5B7F8C'); fill(-w, 0, w, 3, '#4F7A38');
        if (p.scene === 'castle') { fill(0, hills - 1, 6, hills + 3, '#8A8F96'); fill(0, hills + 3, 1, hills + 5, '#8A8F96'); fill(5, hills + 3, 6, hills + 5, '#8A8F96'); fill(2, hills - 1, 4, hills + 1, '#4A2F1A'); } else { fill(2, 3, 3, hills, '#5F3F22'); fill(0, hills - 1, 5, hills + 3, '#3E7D33'); fill(-3, 1, -1, hills - 2, '#7FB4C8'); }
      }
    }
    return b.done();
  },
});

export const tapestry = defineModel({
  id: 'tapestry', name: 'Tapestry', category: 'furniture', tags: ['wall', 'castle', 'banner', 'royal', 'decoration'],
  description: 'Hanging cloth with an emblem for castle halls, throne rooms and chapels (back at -Z). Mount it at y = ceiling - height - 0.3.',
  params: { width: { type: 'number', default: 0.9, min: 0.4, max: 2.5, description: 'Width in metres' }, height: { type: 'number', default: 1.8, min: 0.8, max: 4, description: 'Height in metres' }, cloth: clothParam('cloth_red', 'Cloth'), emblem: { type: 'enum', default: 'crown', options: ['none', 'crown', 'cross', 'sun', 'tower'], description: 'Emblem drawn in the middle' }, trim: { type: 'texture', default: GOLD, description: 'Border and emblem texture' } },
  presets: { church: { description: 'White and gold with a cross', params: { cloth: 'cloth_white', emblem: 'cross' } }, night: { description: 'Blue with a sun', params: { cloth: 'cloth_blue', emblem: 'sun' } } },
  footprint: (p) => ({ width: p.width + 0.2, depth: 0.1, height: p.height }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Tapestry'), w = half(p.width), h = vox(p.height), cy = Math.round(h * 0.58), cut = Math.min(6, w - 1);
    b.part('cloth').box([-w, cut, -1], [w, h - 1, 0], p.trim).box([-w + 1, cut, -1], [w - 1, h - 2, 0], p.cloth).extrude('z', [[-w, cut], [w, cut], [0, 0]], -1, 0, p.trim).extrude('z', [[-w + 1, cut + 1], [w - 1, cut + 1], [0, 2]], -1, 0, p.cloth);
    b.part('rod').box([-w - 1, h - 1, -1], [w + 1, h, 1], 'oak_beam').box([w, h - 1, -1], [w + 1, h, 1], GOLD, { mirror: 'x' });
    const s = Math.min(1, (w - 2) / 5);
    b.part('emblem');
    const e = (x0: number, y0: number, x1: number, y1: number): void => { b.box([Math.round(x0 * s), cy + y0, -1], [Math.max(Math.round(x0 * s) + 1, Math.round(x1 * s)), cy + y1, 0], p.trim); };
    if (p.emblem === 'crown') { e(-5, -2, 5, 1); e(-5, 1, -3, 4); e(-1, 1, 1, 5); e(3, 1, 5, 4); }
    else if (p.emblem === 'cross') { e(-1, -6, 1, 5); e(-4, 0, 4, 2); }
    else if (p.emblem === 'sun') { e(-3, -2, 3, 2); e(-2, -3, 2, 3); e(-1, 4, 1, 6); e(-1, -6, 1, -4); e(4, -1, 5, 1); e(-5, -1, -4, 1); }
    else if (p.emblem === 'tower') { e(-3, -5, 3, 3); e(-4, 3, -2, 5); e(-1, 3, 1, 5); e(2, 3, 4, 5); }
    return b.done();
  },
});

export const mirror = defineModel({
  id: 'mirror', name: 'Mirror', category: 'furniture', tags: ['bedroom', 'bathroom', 'wall', 'magic'],
  description: 'Standing mirror, or a wall mirror (mount at y = 1.1 m, back at -Z). The magic preset glows like a portal.',
  params: { style: { type: 'enum', default: 'standing', options: ['standing', 'wall'], description: 'On its own feet or hung on a wall' }, frame: { type: 'texture', default: 'polished_mahogany', description: 'Frame texture' }, glass: { type: 'texture', default: '#BCD6DF', description: 'Glass texture' } },
  presets: { wall: { description: 'Gold wall mirror', params: { style: 'wall', frame: GOLD } }, magic: { description: 'Enchanted mirror', params: { frame: GOLD, glass: 'magic_glow' } } },
  footprint: (p) => (p.style === 'wall' ? { width: 0.6, depth: 0.1, height: 0.85 } : { width: 0.8, depth: 0.45, height: 1.8 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Mirror'), stand = p.style === 'standing', y = stand ? 3 : 0, h = stand ? 32 : 16, z = stand ? 0 : -1;
    b.part('frame').extrude('z', [[-6, y], [6, y], [6, y + h - 4], [3, y + h], [-3, y + h], [-6, y + h - 4]], z, z + 1, p.frame);
    b.part('glass').extrude('z', [[-5, y + 1], [5, y + 1], [5, y + h - 4], [2.5, y + h - 1], [-2.5, y + h - 1], [-5, y + h - 4]], z, z + 1, p.glass);
    for (let i = 0; i < 4; i++) b.box([-3 + i, y + 3 + i * 2, z], [-2 + i, y + 6 + i * 2, z + 1], shade(p.glass, 1.15));
    if (stand) b.part('stand').box([6, 0, 0], [7, 22, 1], shade(p.frame, 0.8), { mirror: 'x' }).box([6, 0, -4], [7, 1, 4], shade(p.frame, 0.8), { mirror: 'x' }).box([6, 22, 0], [7, 23, 1], GOLD, { mirror: 'x' });
    b.anchor('look', 'interact', [0, 0, 12], 180);
    return b.done();
  },
});

export const clock = defineModel({
  id: 'clock', name: 'Grandfather clock', category: 'furniture', tags: ['living-room', 'study', 'noble', 'decoration'],
  description: 'Tall pendulum clock for wealthy living rooms and studies, back against a wall.',
  params: { wood: woodParam('polished_mahogany'), hour: { type: 'int', default: 10, min: 0, max: 11, description: 'Hour shown by the short hand' } },
  presets: { walnut: { description: 'Dark walnut', params: { wood: 'polished_walnut' } }, midnight: { description: 'Stopped at midnight', params: { hour: 0 } } },
  footprint: () => ({ width: 0.55, depth: 0.4, height: 2.1 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Grandfather clock'), trim = shade(p.wood, 0.7);
    b.part('case').box([-5, 0, -4], [5, 3, 4], trim).box([-5, 3, -4], [5, 10, 3], p.wood).box([-4, 10, -4], [4, 28, 2], p.wood).box([-5, 28, -4], [5, 39, 3], p.wood).box([-5, 27, -4], [5, 28, 4], trim).extrude('z', [[-5, 39], [5, 39], [0, 43]], -4, 3, trim);
    b.part('pendulum').box([-3, 12, 1], [3, 26, 2], '#2B2320').box([0, 16, 1], [1, 26, 2], GOLD).box([-1, 14, 1], [2, 17, 2], GOLD);
    b.part('face').cylinder([0, 33, 3], 1, 4, GOLD, { axis: 'z' }).cylinder([0, 33, 3], 1, 3.2, '#F3ECD6', { axis: 'z' });
    const a = (p.hour / 12) * Math.PI * 2, hx = Math.round(Math.sin(a) * 1.6), hy = Math.round(Math.cos(a) * 1.6);
    b.cells([[0, 33, 3], [hx, 33 + hy, 3], [0, 34, 3], [0, 35, 3]], '#26262B');
    return b.done();
  },
});

export const globe = defineModel({
  id: 'globe', name: 'Globe', category: 'furniture', tags: ['study', 'library', 'explorer', 'map'],
  description: 'World globe on a floor stand for studies, libraries and captain cabins.',
  params: { radius: { type: 'number', default: 0.28, min: 0.15, max: 0.6, description: 'Sphere radius in metres' }, wood: woodParam('polished_walnut') },
  presets: { grand: { description: 'Large library globe', params: { radius: 0.45 } }, small: { description: 'Small globe', params: { radius: 0.18 } } },
  footprint: (p) => ({ width: p.radius * 2 + 0.25, depth: p.radius * 2 + 0.25, height: p.radius * 2 + 0.75 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(VOXEL, 'Globe'), r = vox(p.radius), cy = 11 + r, trim = shade(p.wood, 0.8);
    b.part('stand').box([-r, 0, 0], [r + 1, 1, 1], trim).box([0, 0, -r], [1, 1, r + 1], trim).box([-1, 1, -1], [2, 3, 2], p.wood).box([0, 3, 0], [1, 11, 1], p.wood).box([-1, 9, -1], [2, 10, 2], GOLD);
    b.part('sphere').ellipsoid([0, cy, 0], [r, r, r], '#3E82A8').ellipsoid([0, cy, 0], [r, r, r], '#7FA05A', { mode: 'paint', noise: 1.5, noiseScale: Math.max(3, r * 0.8), noiseSeed: ctx.rng.int(1, 9999) });
    b.ellipsoid([0, cy, 0], [r - 1, r - 1, r - 1], '#3E82A8');
    b.part('ring').cylinder([0, cy, 0], 1, r + 1, GOLD, { axis: 'z', hollow: 1.2 }).cells([[0, cy + r + 1, 0]], GOLD);
    b.anchor('spin', 'interact', [0, 0, r + 8], 180);
    return b.done();
  },
});

export const plantPot = defineModel({
  id: 'plant-pot', name: 'Potted plant', category: 'furniture', tags: ['plant', 'decoration', 'nature'],
  description: 'Potted plant for corners, windows and shops; small ones can stand on furniture.',
  params: { plant: { type: 'enum', default: 'bush', options: ['bush', 'flowers', 'palm', 'cactus'], description: 'Kind of plant' }, height: { type: 'number', default: 1, min: 0.3, max: 2, description: 'Total height in metres' }, pot: { type: 'texture', default: '#B5673F', description: 'Pot texture' } },
  presets: { palm: { description: 'Tall palm for halls', params: { plant: 'palm', height: 1.7 } }, table: { description: 'Small flowers for a table', params: { plant: 'flowers', height: 0.35 } } },
  footprint: (p) => { const s = Math.max(0.25, Math.min(0.8, p.height * 0.55)); return { width: s, depth: s, height: p.height }; },
  build(p, { rng }) {
    const b = new BlueprintBuilder(VOXEL, 'Potted plant'), h = vox(p.height), R = Math.max(2, Math.floor(half(Math.max(0.25, Math.min(0.8, p.height * 0.55))) - 0.5)), ph = Math.max(2, Math.round(h * 0.28)), pr = Math.max(1.5, R * 0.62);
    b.part('pot').cylinder([0, 0, 0], ph, pr * 0.75, p.pot, { radiusTop: pr }).cylinder([0, ph - 1, 0], 1, pr + 0.4, shade(p.pot, 1.15)).cylinder([0, ph - 1, 0], 1, pr - 0.8, '#4A3426');
    b.part('plant');
    if (p.plant === 'cactus') { b.cylinder([0, ph, 0], h - ph, Math.max(1, R * 0.35), '#4B8A4A'); if (R > 3) b.box([2, Math.round(h * 0.55), 0], [R, Math.round(h * 0.55) + 1, 1], '#4B8A4A').box([R - 1, Math.round(h * 0.55), 0], [R, Math.round(h * 0.8), 1], '#4B8A4A'); b.cells([[0, h - 1, 0]], '#E06A9A'); }
    else if (p.plant === 'palm') {
      b.box([0, ph, 0], [1, h - 4, 1], '#7B5230');
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), up = i % 2 ? 0 : 2; b.curve([[0, h - 5, 0], [x * R * 0.55, h - 3 + up, z * R * 0.55], [x * (R - 0.6), h - 7 + up, z * (R - 0.6)]], 0.8, 0.5, i % 2 ? '#4B943D' : '#5DA84A'); }
    } else {
      const ry = (h - ph) / 2;
      b.ellipsoid([0, ph + ry - 0.5, 0], [R - 0.3, ry, R - 0.3], p.plant === 'bush' ? 'oak_leaves' : 'birch_leaves', { noise: 0.45, noiseScale: 2.5, noiseSeed: rng.int(1, 999) });
      if (p.plant === 'flowers') for (let i = 0; i < 6 + R * 4; i++) {
        // blossoms on the surface of the bush, mostly on its upper half
        const a = i * 2.4, up = rng.range(-0.2, 0.95), out = Math.sqrt(1 - up * up), at = [Math.cos(a) * out * (R - 0.4), ph + ry - 0.5 + up * ry, Math.sin(a) * out * (R - 0.4)].map((v) => Math.round(v) + 0) as [number, number, number];
        b.box(at, [at[0] + 1, at[1] + 1, at[2] + 1], rng.pick(['#E0503F', '#F2C84B', '#E88BB0', '#F4F0E6']));
      }
    }
    return b.done();
  },
});

export const bookStack = defineModel({
  id: 'book-stack', name: 'Pile of books', category: 'furniture', tags: ['books', 'library', 'study', 'clutter'],
  description: 'Leaning pile of books for floors and tables of scholars; sometimes with a candle on top.',
  params: { height: { type: 'number', default: 0.4, min: 0.1, max: 1, description: 'Height in metres' }, candle: { type: 'boolean', default: false, description: 'Candle on top' } },
  presets: { tall: { description: 'Tall scholar pile with a candle', params: { height: 0.8, candle: true } }, small: { description: 'For a table', params: { height: 0.2 } } },
  footprint: (p) => ({ width: 0.4, depth: 0.4, height: p.height + (p.candle ? 0.25 : 0) }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(VOXEL, 'Pile of books'), h = vox(p.height), colors = ['#8A2E2E', '#2E4F7E', '#3B6B3F', '#9A7430', '#5B3A78', '#4A3628'];
    b.part('books');
    for (let y = 0; y < h;) {
      const t = Math.min(h - y, rng.int(1, 2)), ox = rng.int(-1, 1), oz = rng.int(-1, 1), c = rng.pick(colors);
      b.box([ox - 3, y, oz - 2], [ox + 3, y + t, oz + 3], c);
      if (t > 1) b.box([ox + 2, y, oz - 2], [ox + 3, y + 1, oz + 3], '#EDE4CB');
      y += t;
    }
    if (p.candle) { b.part('candle').box([0, h, 0], [1, h + 3, 1], WAX).cells([[0, h + 3, 0]], '#FFC94D', { glow: true }); b.anchor('flame', 'light', [0, h + 3, 0]); }
    return b.done();
  },
});

export const armorStand = defineModel({
  id: 'armor-stand', name: 'Armor stand', category: 'furniture', tags: ['armory', 'knight', 'castle', 'barracks', 'decoration'],
  description: 'Knight armor on a wooden stand with helmet, plume and optional shield. Place it in armories, castle halls and barracks, facing the room.',
  params: { metal: { type: 'texture', default: 'iron', description: 'Armor texture: iron, gold, dark_iron, bronze' }, plume: clothParam('cloth_red', 'Plume and tabard'), shield: { type: 'boolean', default: true, description: 'Shield leaning at its side' } },
  presets: { royal: { description: 'Golden parade armor', params: { metal: 'gold', plume: 'cloth_purple' } }, dark: { description: 'Black knight', params: { metal: 'dark_iron', plume: 'cloth_black' } } },
  footprint: () => ({ width: 0.8, depth: 0.55, height: 1.95 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Armor stand'), dark = shade(p.metal, 0.72);
    b.part('stand').box([-5, 0, -5], [5, 1, 5], flat('polished_walnut')).box([-1, 1, -1], [1, 14, 1], 'oak_beam');
    b.part('legs').box([1, 1, -1], [3, 13, 2], p.metal, { mirror: 'x' }).box([1, 1, -1], [3, 2, 4], dark, { mirror: 'x' }).box([1, 7, 1], [3, 8, 3], dark, { mirror: 'x' });
    b.part('torso').box([-4, 13, -2], [4, 16, 3], p.plume).box([-4, 16, -2], [4, 25, 3], p.metal).box([-1, 13, 3], [1, 21, 4], p.plume).box([-4, 16, -2], [4, 17, 3], '#6E4427');
    b.part('arms').box([4, 22, -2], [7, 26, 3], dark, { mirror: 'x' }).box([4, 14, -1], [6, 22, 2], p.metal, { mirror: 'x' }).box([4, 13, -1], [6, 15, 2], dark, { mirror: 'x' });
    b.part('helmet').box([-3, 27, -2], [3, 33, 3], p.metal).box([-1, 25, -1], [1, 27, 2], dark).box([-2, 30, 2], [2, 31, 3], '#1E1E22').box([-3, 32, -2], [3, 33, 3], dark).box([-1, 33, -3], [1, 36, 2], p.plume).box([-1, 30, -4], [1, 35, -3], p.plume);
    if (p.shield) b.part('shield').extrude('z', [[4, 13], [4, 7], [6, 3], [8, 7], [8, 13]], 4, 5, p.plume).box([5, 5, 4], [6, 13, 5], STEEL).box([4, 12, 4], [8, 13, 5], STEEL);
    b.anchor('equip', 'interact', [0, 0, 13], 180);
    return b.done();
  },
});
