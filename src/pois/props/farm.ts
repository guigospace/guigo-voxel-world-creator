import { BlueprintBuilder } from './prop-builder.js';
import { defineModel } from '../../core/registry.js';
import type { TextureRef } from '../../core/types.js';

export const haystackProp = defineModel({
  id: 'haystack', name: 'Haystack', category: 'prop',
  description: 'Hay as a tall dome on a pole, stacked square bales, or a round bale.',
  tags: ['farm', 'hay', 'harvest', 'barn', 'field'],
  params: {
    style: { type: 'enum', default: 'stack', options: ['stack', 'bales', 'round'], description: 'Shape' },
    size: { type: 'number', default: 2, min: 1, max: 4, description: 'Width in metres' },
  },
  presets: { bales: { description: 'Square bales', params: { style: 'bales', size: 2.4 } }, round: { description: 'Round bale', params: { style: 'round', size: 1.4 } } },
  footprint: (p) => ({ width: p.size + 0.2, depth: p.size + 0.2, height: p.style === 'stack' ? p.size * 1.15 : p.size }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Haystack'), r = b.v(p.size) / 2;
    if (p.style === 'stack') {
      const h = Math.round(r * 2);
      b.part('hay').cylinder([-0.5, 0, -0.5], Math.round(h * 0.45), r * 0.85, 'hay', { radiusTop: r }).cylinder([-0.5, Math.round(h * 0.45), -0.5], Math.round(h * 0.55), r, 'hay', { radiusTop: 1.5 });
      b.part('pole').box([-1, h - 1, -1], [0, h + 3, 0], 'oak_beam');
    } else if (p.style === 'round') {
      const w = Math.round(r * 0.9);
      b.part('hay').cylinder([-w, Math.round(r), -0.5], w * 2, r, 'hay', { axis: 'x' }).cylinder([-w, Math.round(r), -0.5], 1, r * 0.55, 'wheat', { axis: 'x', hollow: 1.2, mode: 'paint' }).cylinder([w - 1, Math.round(r), -0.5], 1, r * 0.55, '#A58229', { axis: 'x', hollow: 1.2, mode: 'paint' }).carve([-w - 1, -4, -r - 2], [w + 1, 0, r + 2].map(Math.ceil) as [number, number, number]);
    } else {
      const w = Math.max(4, Math.round(r) - 1), d = Math.max(3, Math.round(r * 0.55));
      const bale = (x: number, y: number, z: number): void => { b.box([x, y, z], [x + w, y + 5, z + d], 'hay').box([x + 2, y, z], [x + 3, y + 5, z + d], '#8B6E2C', { mode: 'paint' }).box([x + w - 3, y, z], [x + w - 2, y + 5, z + d], '#8B6E2C', { mode: 'paint' }); };
      b.part('bales'); bale(-w - 1, 0, -d); bale(1, 0, -d + 1); bale(-w, 0, 1); bale(1, 0, 2); bale(-Math.round(w / 2) + ctx.rng.int(-1, 1), 5, -d + 1);
    }
    return b.done();
  },
});

const CROPS = ['wheat', 'corn', 'cabbage', 'carrot', 'pumpkin', 'vines', 'sunflower', 'fallow'] as const;
export const cropFieldProp = defineModel({
  id: 'crop-field', name: 'Crop field', category: 'prop',
  description: 'Rectangular field with furrows along Z and one crop in rows. Few triangles, so large farms stay cheap. `growth` goes from sprouts to ripe.',
  tags: ['farm', 'field', 'crop', 'wheat', 'garden', 'vineyard'],
  params: {
    width: { type: 'number', default: 8, min: 1.5, max: 40, description: 'Width in metres' },
    depth: { type: 'number', default: 8, min: 1.5, max: 40, description: 'Depth in metres' },
    crop: { type: 'enum', default: 'wheat', options: CROPS, description: 'What is planted; fallow = bare soil' },
    growth: { type: 'number', default: 1, min: 0.2, max: 1, description: '0.2 = sprouts, 1 = ripe' },
  },
  presets: { corn: { description: 'Tall corn', params: { crop: 'corn' } }, garden: { description: 'Small cabbage patch', params: { width: 4, depth: 4, crop: 'cabbage' } }, vineyard: { description: 'Vine rows on trellises', params: { crop: 'vines' } } },
  footprint: (p) => ({ width: p.width, depth: p.depth, height: p.crop === 'corn' || p.crop === 'sunflower' ? 2.2 : p.crop === 'vines' ? 1.7 : 1.1 }),
  build(p, ctx) {
    // 0.2 m voxels and long strips keep the triangle count low
    const b = new BlueprintBuilder(0.2, 'Crop field'), W = b.v(p.width), D = b.v(p.depth), x0 = -Math.floor(W / 2), z0 = -Math.floor(D / 2), x1 = x0 + W, z1 = z0 + D, rng = ctx.rng;
    b.part('soil').box([x0, 0, z0], [x1, 1, z1], '#5A3D27');
    const gap = p.crop === 'vines' ? 8 : p.crop === 'pumpkin' ? 5 : p.crop === 'wheat' ? 2 : p.crop === 'sunflower' ? 4 : 3, rows: number[] = [];
    for (let x = x0 + 1; x < x1 - 1; x += gap) rows.push(x);
    for (const x of rows) b.box([x, 0, z0], [x + 1, 1, z1], '#76543A', { mode: 'paint' });
    if (p.crop === 'fallow') return b.done();
    b.part('crop');
    const g = p.growth, young = g < 0.55, segs = (len: number, each: (z: number, n: number, i: number) => void): void => { let z = z0 + 1, i = 0; while (z < z1 - 1) { const n = Math.min(z1 - 1 - z, rng.int(len, len * 2)); each(z, n, i++); z += n; } };
    const tone = (list: readonly TextureRef[]): TextureRef => rng.pick(list);
    for (const x of rows) {
      if (p.crop === 'wheat') segs(5, (z, n) => { const h = Math.max(1, Math.round(4 * g) - rng.int(0, 1)); b.box([x, 1, z], [x + 1, 1 + h, z + n], young ? '#7DA551' : tone(['#B98F35', '#C49C38', '#CDA540'])); if (!young) b.box([x, h, z], [x + 1, h + 1, z + n], tone(['#E3C25C', '#DDB951', '#EACB6B'])); });
      else if (p.crop === 'corn' || p.crop === 'sunflower') for (let z = z0 + 1; z < z1 - 1; z += 3) {
        const h = Math.max(2, Math.round((p.crop === 'corn' ? 10 : 8) * g) - rng.int(0, 2));
        b.box([x, 1, z], [x + 1, h, z + 1], '#5E8E34').box([x - 1, Math.round(h * 0.45), z], [x + 2, Math.round(h * 0.45) + 1, z + 1], '#6FA23E').box([x, Math.round(h * 0.65), z - 1], [x + 1, Math.round(h * 0.65) + 1, z + 2], '#7DB048');
        if (young) continue;
        if (p.crop === 'corn') b.box([x + 1, Math.round(h * 0.55), z], [x + 2, Math.round(h * 0.55) + 2, z + 1], '#F0C840').box([x, h, z], [x + 1, h + 1, z + 1], '#D9B45A');
        else b.box([x - 1, h - 1, z + 1], [x + 2, h + 2, z + 2], '#F2B92E').box([x, h, z + 2], [x + 1, h + 1, z + 3], '#5B3A1E');
      }
      else if (p.crop === 'vines') {
        b.box([x, 1, z0 + 1], [x + 1, 7, z0 + 2], 'oak_beam', { repeat: { count: Math.max(1, Math.floor((D - 3) / 9) + 1), step: [0, 0, 9] } });
        segs(4, (z, n) => { const h = Math.round(6 * g) + rng.int(-1, 1); b.box([x, 3, z], [x + 1, Math.max(4, h), z + n], tone(['#3F7A32', '#4B8A3A', '#578F3C'])); if (!young) b.box([x + 1, 4, z + 1], [x + 2, 5, z + 2], '#6B2F7A').box([x - 1, 3, z + Math.max(0, n - 2)], [x, 4, z + Math.max(1, n - 1)], '#6B2F7A'); });
      } else for (let z = z0 + 1 + rng.int(0, 1); z < z1 - 2; z += p.crop === 'pumpkin' ? 5 : 3) {
        if (p.crop === 'cabbage') b.box([x - 1, 1, z], [x + 2, 2, z + 1], '#5E9A3A').box([x, 1, z - 1], [x + 1, 2, z + 2], '#6FAE46').box([x, 2, z], [x + 1, young ? 2 : 3, z + 1], '#A9D27A');
        else if (p.crop === 'carrot') b.box([x, 1, z], [x + 1, young ? 2 : 3, z + 1], '#5FA83E').box([x, 1, z + 1], [x + 1, 2, z + 2], young ? '#5FA83E' : '#E07A2A');
        else { b.box([x - 1, 1, z - 1], [x + 1, 2, z + 3], '#4F8A38'); if (!young) b.box([x, 1, z], [x + 2, 3, z + 2], rng.pick(['#E07A1E', '#D96A18', '#E88C2C'])).box([x, 3, z], [x + 1, 4, z + 1], '#4B6E2C'); }
      }
    }
    return b.done();
  },
});

export const scarecrowProp = defineModel({
  id: 'scarecrow', name: 'Scarecrow', category: 'prop',
  description: 'Straw figure on a cross with hat and old shirt. Place in the middle of a crop field.',
  tags: ['farm', 'field', 'halloween', 'figure'],
  params: { shirt: { type: 'texture', default: 'cloth_blue', description: 'Shirt texture' }, pumpkin: { type: 'boolean', default: false, description: 'Pumpkin head with a lit grin' } },
  presets: { halloween: { description: 'Pumpkin head', params: { pumpkin: true, shirt: 'cloth_black' } } },
  footprint: () => ({ width: 1.7, depth: 0.7, height: 2.3 }),
  build(p) {
    const b = new BlueprintBuilder(0.05, 'Scarecrow');
    b.part('cross').box([-1, 0, -1], [1, 40, 1], 'oak_beam').box([-16, 28, -1], [16, 30, 1], 'oak_beam');
    b.part('body').box([-5, 18, -3], [5, 32, 3], p.shirt).box([-13, 26, -2], [13, 31, 2], p.shirt).box([13, 26, -1], [16, 30, 1], 'hay', { mirror: 'x' }).box([-5, 12, -3], [5, 18, 3], 'leather').box([-4, 9, -2], [4, 12, 2], 'hay').box([-5, 17, -3], [5, 18, 3], 'hay').box([1, 22, 3], [4, 25, 4], 'cloth_yellow');
    if (p.pumpkin) b.part('head').ellipsoid([-0.5, 36.5, -0.5], [5.6, 5, 5.6], '#E07A1E').box([-3, 37, 4], [-1, 39, 6], '#FFD05A', { glow: true, mirror: 'x' }).box([-3, 34, 4], [3, 35, 6], '#FFD05A', { glow: true }).box([-1, 41, -1], [1, 43, 1], '#4B6E2C');
    else b.part('head').box([-4, 32, -4], [4, 40, 4], 'canvas').box([-3, 36, 4], [-1, 38, 5], 'cloth_black', { mirror: 'x' }).box([-2, 34, 4], [2, 35, 5], '#7A3A2A').box([-5, 32, -3], [5, 33, 3], 'hay').part('hat').cylinder([-0.5, 40, -0.5], 1, 8, 'thatch').cylinder([-0.5, 41, -0.5], 5, 4.6, 'thatch', { radiusTop: 2 }).cylinder([-0.5, 41, -0.5], 1, 5, 'cloth_red');
    return b.done();
  },
});

export const beehiveProp = defineModel({
  id: 'beehive', name: 'Beehive', category: 'prop',
  description: 'Straw skep or painted box hive on a stand. Put a row of them near flowers and orchards.',
  tags: ['farm', 'honey', 'bee', 'garden'],
  params: { style: { type: 'enum', default: 'skep', options: ['skep', 'box'], description: 'Woven dome or wooden boxes' } },
  presets: { box: { description: 'Box hive', params: { style: 'box' } } },
  footprint: () => ({ width: 0.8, depth: 0.8, height: 1.2 }),
  build(p) {
    const b = new BlueprintBuilder(0.05, 'Beehive');
    b.part('stand').box([-7, 7, -7], [7, 9, 7], 'oak_planks').box([5, 0, 5], [7, 7, 7], 'oak_beam', { mirror: 'xz' });
    if (p.style === 'skep') { b.part('hive'); for (let i = 0; i < 8; i++) b.cylinder([-0.5, 9 + i * 2, -0.5], 2, [6.5, 6.8, 6.6, 6, 5.2, 4.2, 3, 1.6][i]!, i % 2 ? '#C9A24A' : '#B58B38'); b.box([-1, 10, 5], [1, 12, 7], '#3A2A1A'); }
    else b.part('hive').box([-6, 9, -6], [6, 16, 6], 'plaster_white').box([-6, 17, -6], [6, 23, 6], 'plaster_blue').box([-6, 16, -6], [6, 17, 6], 'oak_boards').box([-7, 23, -7], [7, 25, 7], 'oak_boards').box([-3, 10, 6], [3, 11, 7], '#3A2A1A').box([-4, 9, 6], [4, 10, 8], 'oak_boards');
    b.part('bees').cells([[4, 17, 9], [-6, 21, 7], [2, 25, 5], [8, 14, 3]], '#F2C230');
    return b.done();
  },
});

export const chickenCoopProp = defineModel({
  id: 'chicken-coop', name: 'Chicken coop', category: 'prop',
  description: 'Small raised hen house with a ramp and round door, facing +Z.',
  tags: ['farm', 'animal', 'chicken', 'eggs'],
  params: { paint: { type: 'texture', default: 'oak_planks', description: 'Wall texture' }, roof: { type: 'texture', default: 'wood_shingles', description: 'Roof texture' } },
  presets: { red: { description: 'Red painted', params: { paint: { id: 'oak_planks', tint: '#E0705A' }, roof: 'thatch' } } },
  footprint: () => ({ width: 2.4, depth: 3, height: 2.2 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Chicken coop');
    b.part('legs').box([8, 0, -11], [10, 5, -9], 'oak_beam', { mirror: 'x' }).box([8, 0, 2], [10, 5, 4], 'oak_beam', { mirror: 'x' });
    b.part('walls').box([-10, 5, -12], [10, 14, 5], p.paint, { hollow: 1 }).carve([-9, 13, -11], [9, 14, 4]).carve([-6, 6, 4], [-2, 11, 5]).box([3, 8, 4], [7, 11, 5], 'dark_oak_boards').box([4, 8, 4], [5, 11, 5], 'canvas');
    b.part('roof').roof('gable', [-12, -14], [12, 7], 13, 8, p.roof, { ridge: 'z', thickness: 2, gableTex: p.paint });
    b.part('ramp').extrude('x', [[4, 6], [14, 0], [15, 0], [15, 1], [5, 7]], -6, -2, 'oak_boards');
    b.part('nests').box([10, 6, -9], [12, 9, 2], 'dark_oak_planks').box([-9, 6, -11], [9, 7, 4], 'hay');
    return b.done();
  },
});

const ANIMALS = ['cow', 'sheep', 'pig', 'chicken', 'horse', 'goat'] as const;
/** [body half width, body height, half length, leg, head size] in 0.05 m voxels. */
const ANIMAL_SHAPE: Record<(typeof ANIMALS)[number], { w: number; h: number; l: number; leg: number; head: number; body: readonly string[]; face: string; hoof: string }> = {
  cow: { w: 6, h: 11, l: 14, leg: 9, head: 4, body: ['#EDE6DA', '#5B3A28', '#2F2A28'], face: '#E3D6C6', hoof: '#3A2E28' }, sheep: { w: 6, h: 10, l: 9, leg: 6, head: 3, body: ['#EFEBE0', '#E3DDCE'], face: '#3A3430', hoof: '#2E2926' },
  pig: { w: 5, h: 8, l: 10, leg: 4, head: 4, body: ['#E5A2A0', '#DB9290'], face: '#EDB4B0', hoof: '#B87672' }, chicken: { w: 2, h: 4, l: 3, leg: 3, head: 1, body: ['#F3EEE2', '#B5673A', '#6B4428'], face: '#F3EEE2', hoof: '#E8A33A' },
  horse: { w: 5, h: 10, l: 14, leg: 15, head: 3, body: ['#7A4A2A', '#4A3222', '#B58B5A', '#D8D0C4'], face: '#6A3E22', hoof: '#26201C' }, goat: { w: 4, h: 8, l: 9, leg: 7, head: 3, body: ['#D8CDB8', '#8E7A62', '#5A4A3A'], face: '#CBBFA8', hoof: '#3A322C' },
};
export const farmAnimalProp = defineModel({
  id: 'farm-animal', name: 'Farm animal', category: 'prop',
  description: 'Standing or grazing animal facing +Z, as scenery for pens and pastures. Seed changes coat and pose.',
  tags: ['animal', 'farm', 'cow', 'sheep', 'pig', 'chicken', 'horse', 'livestock'],
  params: { kind: { type: 'enum', default: 'sheep', options: ANIMALS, description: 'Species' } },
  presets: { cow: { description: 'Cow', params: { kind: 'cow' } }, horse: { description: 'Horse', params: { kind: 'horse' } } },
  footprint: (p) => { const s = ANIMAL_SHAPE[p.kind]; return { width: s.w * 0.1 + 0.2, depth: s.l * 0.1 + 0.9, height: (s.leg + s.h + 8) * 0.05 }; },
  build(p, ctx) {
    const b = new BlueprintBuilder(0.05, p.kind), s = ANIMAL_SHAPE[p.kind], rng = ctx.rng, coat = rng.pick(s.body), top = s.leg + s.h, graze = p.kind !== 'chicken' && rng.chance(0.4), k = s.head;
    const lw = p.kind === 'chicken' ? 1 : Math.max(2, Math.round(s.w * 0.4));
    b.part('legs');
    if (p.kind === 'chicken') b.box([1, 0, 0], [2, 3, 1], s.hoof, { mirror: 'x' });
    else for (const z of [-s.l + 1, s.l - lw - 1]) b.box([s.w - lw, 0, z], [s.w, s.leg, z + lw], coat, { mirror: 'x' }).box([s.w - lw, 0, z], [s.w, 2, z + lw], s.hoof, { mirror: 'x' });
    b.part('body').box([-s.w, s.leg, -s.l], [s.w, top, s.l], coat);
    if (p.kind === 'sheep') b.box([-s.w - 1, s.leg + 1, -s.l - 1], [s.w + 1, top + 1, s.l + 1], { id: 'plaster_white', tint: coat }, { mode: 'add' }).carve([-s.w - 1, top, -s.l - 1], [-s.w + 1, top + 1, s.l + 1]).carve([s.w - 1, top, -s.l - 1], [s.w + 1, top + 1, s.l + 1]);
    if (p.kind === 'cow') b.ellipsoid([5, top - 3, -4], [5, 6, 6], coat === '#EDE6DA' ? '#2F2A28' : '#EDE6DA', { mode: 'paint', noise: 0.6 }).ellipsoid([-6, top - 6, 7], [4, 6, 5], coat === '#EDE6DA' ? '#2F2A28' : '#EDE6DA', { mode: 'paint', noise: 0.6 }).box([-3, s.leg - 2, -8], [3, s.leg, -3], '#E5A2A0');
    const hy = graze ? Math.round(s.leg * 0.35) : p.kind === 'horse' ? top + 5 : p.kind === 'chicken' ? top : top - 3, hz = s.l + (p.kind === 'horse' ? 4 : 1);
    b.part('head');
    if (p.kind === 'horse' || p.kind === 'goat' || graze) b.line([0, top - 4, s.l - 2], [0, hy + k, hz], k * 0.9, k * 0.8, coat, {});
    b.box([-k, hy, hz], [k, hy + k * 2, hz + k + 2], p.kind === 'sheep' ? s.face : coat).box([1 - k, hy, hz + k + 2], [k - 1 || 1, hy + k + (p.kind === 'horse' ? 0 : -1) || 1, hz + k + (p.kind === 'horse' ? 6 : 4)], p.kind === 'chicken' ? '#E8A33A' : s.face);
    b.box([k - 1, hy + k, hz + k - (p.kind === 'chicken' ? 0 : 1)], [k + (p.kind === 'chicken' ? 0 : 1), hy + k + 1, hz + k + (p.kind === 'chicken' ? 1 : 0)], '#1E1A18', { mirror: 'x' });
    if (p.kind === 'chicken') b.box([-1, hy + 2, hz], [1, hy + 3, hz + 2], '#C93A2E').box([-1, top - 1, -s.l - 2], [1, top + 2, -s.l], coat);
    else b.box([k, hy + k * 2 - 2, hz], [k + 2, hy + k * 2 - 1, hz + 2], s.face, { mirror: 'x' }).box([-1, top - 7, -s.l - 1], [1, top - 1, -s.l], p.kind === 'horse' ? s.hoof : coat);
    if (p.kind === 'cow' || p.kind === 'goat') b.box([k - 1, hy + k * 2, hz], [k, hy + k * 2 + (p.kind === 'goat' ? 4 : 2), hz + 1], 'bone', { mirror: 'x' });
    if (p.kind === 'horse' && !graze) b.part('mane').box([-1, top - 1, s.l - 3], [1, hy + k * 2 + 1, s.l], s.hoof).box([-1, hy + 3, hz - 2], [1, hy + k * 2 + 1, hz + 1], s.hoof);
    return b.done();
  },
});
