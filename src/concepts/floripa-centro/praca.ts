import { defineModel } from '../../core/registry.js';
import { Casa } from './fachada.js';
import { bed, SQUARE, streetLevel } from './plan.js';

const mid = { x: 138, z: -22 };
export const gradilPraca = defineModel({
  id: 'gradil-praca-xv', name: 'Gradil da Praça XV', category: 'prop',
  description: 'Low iron railing around every garden bed of Praça XV, in the shape and at the heights of the `floripa-centro` plan.',
  tags: ['fence', 'iron', 'garden', 'florianopolis', 'concept'],
  params: { height: { type: 'number', default: 0.75, min: 0.5, max: 1.25, description: 'Height of the railing in metres' } },
  footprint: () => ({ width: 94, depth: 142, height: 5 }),
  build(p) {
    const s = 0.25, c = new Casa(s, 'Gradil da Praça XV'), on = (i: number, j: number): boolean => bed((i + 0.5) * s, (j + 0.5) * s) > 0;
    c.part('mureta');
    for (let j = SQUARE.north / s; j < SQUARE.south / s; j++) for (let i = SQUARE.west / s, run = -1; i <= 184 / s; i++) {
      const edge = on(i, j) && !(on(i - 1, j) && on(i + 1, j) && on(i, j - 1) && on(i, j + 1));
      if (edge && run < 0) run = i;
      if (edge || run < 0) continue;
      const y = streetLevel((Math.floor(j / 2) + 0.5) * 0.5) - 2.5, z = j * s - mid.z, x0 = run * s - mid.x, x1 = i * s - mid.x;
      c.box(x0, x1, y, y + s, z, z + s, 'fl_granito').box(x0, x1, y + p.height - s, y + p.height, z, z + s, 'fl_ferro');
      for (let k = run; k < i; k++) if ((k + j) % 4 === 0) c.box(k * s - mid.x, (k + 1) * s - mid.x, y, y + p.height + s, z, z + s, 'fl_ferro');
      run = -1;
    }
    return c.b.done();
  },
});
export const GRADIL_CENTER = mid;

export const coretoPraca = defineModel({
  id: 'coreto', name: 'Coreto', category: 'prop',
  description: 'Bandstand of a Brazilian square: round stone platform with stairs at +Z, thin iron columns and a bell shaped metal roof.',
  tags: ['bandstand', 'gazebo', 'square', 'music', 'florianopolis', 'concept'],
  params: { roof: { type: 'texture', default: 'patina_green', description: 'Roof texture' } },
  footprint: () => ({ width: 9.5, depth: 11.5, height: 8 }),
  build(p) {
    const c = new Casa(0.25, 'Coreto'), R = 4;
    c.part('base').disc(0, 0, 0, 1, R, 'fl_granito').disc(0, 1, 0, 0.25, R + 0.25, 'fl_branco');
    for (let i = 0; i < 4; i++) c.box(-1, 1, 0, 1 - i * 0.25, R - 0.5 + i * 0.4, R + 0.25 + i * 0.4, 'fl_calcada');
    c.part('colunas');
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2, b = ((i + 1.5) / 8) * Math.PI * 2, P = (q: number, y: number): [number, number, number] => [Math.cos(q) * 15, y, Math.sin(q) * 15], x = Math.cos(a) * 3.75, z = Math.sin(a) * 3.75;
      c.box(x - 0.125, x + 0.125, 1.25, 4.75, z - 0.125, z + 0.125, 'fl_verde');
      if (i !== 1) c.b.line(P(a, 8), P(b, 8), 0.5, 0.5, 'fl_verde').line(P(a, 5.5), P(b, 5.5), 0.5, 0.5, 'fl_verde');
      c.b.line(P(a, 18), P(b, 18), 0.6, 0.6, 'fl_branco');
    }
    c.part('cobertura').disc(0, 4.75, 0, 0.25, 4.5, 'fl_branco').disc(0, 5, 0, 1, 4.5, p.roof, 2.25).disc(0, 6, 0, 0.75, 2.25, p.roof, 1).disc(0, 6.75, 0, 0.75, 0.5, p.roof, 0.2);
    return c.b.done();
  },
});
export const luminariaPraca = defineModel({
  id: 'luminaria-globos', name: 'Luminária de globos', category: 'prop',
  description: 'Ornate iron lamp post with five white globes, as in the squares of the beginning of the 20th century.',
  tags: ['lamp', 'street', 'iron', 'florianopolis', 'concept'],
  params: { height: { type: 'number', default: 4.2, min: 3, max: 6, description: 'Height of the post in metres' } },
  footprint: () => ({ width: 1.9, depth: 1.9, height: 5.2 }),
  build(p) {
    const c = new Casa(0.125, 'Luminária'), H = p.height, iron = 'fl_verde';
    c.part('poste').disc(0, 0, 0, 0.5, 0.35, iron, 0.22).disc(0, 0.5, 0, H - 0.5, 0.11, iron).disc(0, 1.1, 0, 0.15, 0.2, iron).disc(0, H - 0.6, 0, 0.15, 0.2, iron);
    c.box(-0.7, 0.7, H - 0.4, H - 0.275, -0.0625, 0.0625, iron).box(-0.0625, 0.0625, H - 0.4, H - 0.275, -0.7, 0.7, iron);
    c.part('globos');
    for (const [x, z, y] of [[-0.69, 0, 0], [0.69, 0, 0], [0, -0.69, 0], [0, 0.69, 0], [0, 0, 0.4]] as const) c.b.ellipsoid([x * 8, (H - 0.02 + y) * 8, z * 8], [1.7, 1.7, 1.7], '#FFF3D0', { glow: true });
    c.b.anchor('luz', 'light', [0, c.v(H), 0]);
    return c.b.done();
  },
});
export const monumentoPraca = defineModel({
  id: 'monumento-praca', name: 'Monumento da praça', category: 'prop',
  description: 'Granite column on steps with a bronze figure on top, monument of a civic square.',
  tags: ['monument', 'statue', 'square', 'florianopolis', 'concept'],
  params: { height: { type: 'number', default: 6, min: 3, max: 10, description: 'Height of the column in metres' } },
  footprint: () => ({ width: 5, depth: 5, height: 9 }),
  build(p) {
    const c = new Casa(0.25, 'Monumento'), H = p.height;
    c.part('base').box(-2.5, 2.5, 0, 0.25, -2.5, 2.5, 'fl_granito').box(-2, 2, 0.25, 0.5, -2, 2, 'fl_calcada').box(-1, 1, 0.5, 2, -1, 1, 'fl_granito').box(-1.25, 1.25, 2, 2.25, -1.25, 1.25, 'fl_branco');
    c.part('coluna').disc(0, 2.25, 0, H - 2.25, 0.6, 'fl_branco', 0.5).box(-0.75, 0.75, H, H + 0.25, -0.75, 0.75, 'fl_branco');
    c.part('figura').statue(0, H + 0.25, 0, 2.2, 'fl_bronze');
    return c.b.done();
  },
});
export const mesaGuardaSol = defineModel({
  id: 'mesa-guarda-sol', name: 'Mesa com guarda-sol', category: 'prop',
  description: 'Bar table with four chairs under a square parasol, as in the walk of the public market.',
  tags: ['table', 'parasol', 'bar', 'market', 'florianopolis', 'concept'],
  params: { cloth: { type: 'texture', default: 'cloth_white', description: 'Parasol cloth' } },
  footprint: () => ({ width: 3, depth: 3, height: 2.9 }),
  build(p) {
    const c = new Casa(0.125, 'Mesa com guarda-sol'), w = 'oak_planks';
    c.part('mesa').box(-0.5, 0.5, 0.75, 0.875, -0.5, 0.5, w).box(-0.0625, 0.0625, 0, 2.5, -0.0625, 0.0625, 'fl_ferro').box(-0.25, 0.25, 0, 0.125, -0.25, 0.25, 'fl_ferro');
    c.part('cadeiras');
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) c.box(x - 0.25, x + 0.25, 0.375, 0.5, z - 0.25, z + 0.25, w).box(x - 0.1875, x + 0.1875, 0, 0.375, z - 0.1875, z + 0.1875, 'fl_ferro').box(x + (x > 0 ? 0.125 : -0.25), x + (x > 0 ? 0.25 : x < 0 ? -0.125 : 0.25), 0.5, 1, z + (z > 0 ? 0.125 : -0.25), z + (z > 0 ? 0.25 : z < 0 ? -0.125 : 0.25), w);
    c.part('guarda-sol'); for (let i = 0; i < 5; i++) { const r = 1.5 - i * 0.3; c.box(-r, r, 2.25 + i * 0.125, 2.375 + i * 0.125, -r, r, p.cloth); }
    return c.b.done();
  },
});
export const pedestre = defineModel({
  id: 'pedestre', name: 'Pedestre', category: 'prop', description: 'Person standing or strolling, to give life and scale to streets and squares.',
  tags: ['person', 'figure', 'street', 'scale', 'concept'],
  params: {
    shirt: { type: 'texture', default: '#D8573C', description: 'Shirt colour' }, trousers: { type: 'texture', default: '#34455E', description: 'Trousers colour' },
    skin: { type: 'texture', default: '#B57B57', description: 'Skin colour' }, hair: { type: 'texture', default: '#2B1D16', description: 'Hair colour' },
    hat: { type: 'boolean', default: false, description: 'Straw hat' },
  },
  footprint: () => ({ width: 0.8, depth: 0.9, height: 1.9 }),
  build(p) {
    const s = 0.1, c = new Casa(s, 'Pedestre');
    c.part('corpo').box(-0.2, 0, 0, 0.8, -0.2, 0, p.trousers).box(0, 0.2, 0, 0.8, 0, 0.2, p.trousers).box(-0.2, 0, 0, 0.1, -0.2, 0.1, '#2A211C').box(0, 0.2, 0, 0.1, 0, 0.3, '#2A211C');
    c.box(-0.2, 0.2, 0.8, 1.4, -0.1, 0.1, p.shirt).box(-0.3, -0.2, 1, 1.4, 0, 0.2, p.shirt).box(0.2, 0.3, 1, 1.4, -0.2, 0, p.shirt).box(-0.3, -0.2, 0.8, 1, 0.1, 0.2, p.skin).box(0.2, 0.3, 0.8, 1, -0.2, -0.1, p.skin);
    c.part('cabeca').box(-0.1, 0.1, 1.4, 1.5, -0.1, 0.1, p.skin).box(-0.2, 0.2, 1.5, 1.8, -0.1, 0.2, p.skin).box(-0.2, 0.2, 1.5, 1.9, -0.2, -0.1, p.hair).box(-0.2, 0.2, 1.8, 1.9, -0.2, 0.2, p.hair).box(-0.1, 0, 1.6, 1.7, 0.1, 0.2, '#1B1512').box(0.1, 0.2, 1.6, 1.7, 0.1, 0.2, '#1B1512');
    if (p.hat) c.box(-0.4, 0.4, 1.8, 1.9, -0.4, 0.4, '#D9BE86').box(-0.2, 0.2, 1.9, 2, -0.2, 0.2, '#D9BE86');
    return c.b.done();
  },
});
export const caisFloripa = defineModel({
  id: 'cais-pedra', name: 'Cais de pedra', category: 'prop',
  description: 'Stretch of stone quay with a low balustrade and a mooring post. The land is at -Z, its level at y = 0; the wall goes down into the water.',
  tags: ['quay', 'harbor', 'sea', 'wall', 'florianopolis', 'concept'],
  params: {
    length: { type: 'number', default: 20, min: 4, max: 40, description: 'Length in metres' }, drop: { type: 'number', default: 7, min: 1, max: 12, description: 'How far the wall goes down, in metres' },
    rail: { type: 'boolean', default: true, description: 'Balustrade' },
  },
  footprint: (p) => ({ width: p.length, depth: 2, height: 1.5 }),
  build(p) {
    const c = new Casa(0.25, 'Cais de pedra'), L = p.length, m = { x0: -L / 2, x1: L / 2, z0: -1, z1: 1 };
    c.part('muro').box(-L / 2, L / 2, -p.drop, 0, 0, 0.75, 'ashlar_stone').box(-L / 2, L / 2, 0, 0.25, -1, 1, 'fl_granito');
    if (p.rail) c.part('guarda-corpo').face(m, 'front').balustrade(0, L, 0.25, 1, 4, 'fl_branco', -0.25);
    return c.b.done();
  },
});
export const muroJardim = defineModel({
  id: 'muro-jardim', name: 'Muro do jardim', category: 'prop',
  description: 'Garden wall of the Palácio Cruz e Sousa: pink base with white caps and iron railing between posts.',
  tags: ['wall', 'fence', 'garden', 'florianopolis', 'concept'],
  params: { length: { type: 'number', default: 4, min: 2, max: 12, description: 'Length in metres' } },
  footprint: (p) => ({ width: p.length, depth: 0.75, height: 3 }),
  build(p) {
    const c = new Casa(0.25, 'Muro do jardim'), L = p.length;
    c.part('muro').box(-L / 2, L / 2, 0, 1, -0.25, 0.25, 'fl_rosa').box(-L / 2, L / 2, 1, 1.25, -0.25, 0.25, 'fl_branco').box(-L / 2, -L / 2 + 0.5, 0, 2.5, -0.25, 0.25, 'fl_rosa').box(-L / 2, -L / 2 + 0.5, 2.5, 2.75, -0.25, 0.25, 'fl_branco');
    c.part('gradil').box(-L / 2, L / 2, 2, 2.25, 0, 0.25, 'fl_ferro');
    for (let x = -L / 2 + 0.75; x < L / 2; x += 0.5) c.box(x, x + 0.25, 1.25, 2.5, 0, 0.25, 'fl_ferro');
    return c.b.done();
  },
});
