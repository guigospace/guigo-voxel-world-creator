import { defineModel } from '../../core/registry.js';
import type { Vec3 } from '../../core/types.js';
import { Casa } from './fachada.js';

/** Metres, from the real bridge (1926): central span 339.5, whole length 820, towers 74 and deck 31 above the water. */
const HALF = 410, TOWER = 170, TOP = 74, DECK = 31, SIDE = 5, LOW = 37;
/** Eyebar chain over the central span: in the middle it is the upper chord of the truss itself. */
const chain = (x: number): number => LOW + (TOP - LOW) * (x / TOWER) ** 2;
const JOIN = TOWER / 2;
const chord = (x: number): number => (Math.abs(x) <= JOIN ? chain(x) : chain(JOIN) + (LOW - chain(JOIN)) * ((Math.abs(x) - JOIN) / (TOWER - JOIN)));

export const ponteHercilioLuz = defineModel({
  id: 'ponte-hercilio-luz', name: 'Ponte Hercílio Luz', category: 'poi',
  description: 'Hercílio Luz suspension bridge of Florianópolis in real size (820 m along X, water at y = 0): eyebar chains that become the upper chord of the truss, lattice towers and steel viaducts. Scenery to be seen from afar.',
  tags: ['bridge', 'suspension', 'steel', 'florianopolis', 'landmark', 'concept'],
  params: { steel: { type: 'texture', default: 'fl_aco', description: 'Steel of chains and trusses' }, piers: { type: 'number', default: 8, min: 0, max: 20, description: 'How far the piers go below the water' } },
  footprint: () => ({ width: HALF * 2, depth: 26, height: TOP + 4 }),
  build(p) {
    const c = new Casa(1, 'Ponte Hercílio Luz'), b = c.b, steel = p.steel, dark = 'fl_aco_escuro', bar = (a: Vec3, z: Vec3, r = 0.5, tex = steel): void => { b.line(a, z, r, r, tex); };
    c.part('tabuleiro').box(-HALF, HALF, DECK, DECK + 1, -SIDE, SIDE, 'fl_granito').box(-HALF, HALF, DECK - 2, DECK, -SIDE, -SIDE + 1, dark).box(-HALF, HALF, DECK - 2, DECK, SIDE - 1, SIDE, dark);
    for (const z of [-SIDE, SIDE]) {
      c.part('trelica-central');
      for (let x = -TOWER; x < TOWER; x += 10) {
        const mid = x + 5;
        bar([x, chord(x), z], [x + 10, chord(x + 10), z], 0.8); bar([x, DECK, z], [x, chord(x), z]);
        bar([x, DECK, z], [mid, chord(mid), z]); bar([mid, chord(mid), z], [x + 10, DECK, z]);
      }
      c.part('correntes');
      for (let x = -TOWER; x < TOWER; x += 10) bar([x, chain(x), z], [x + 10, chain(x + 10), z], 0.9);
      for (let x = JOIN + 15; x < TOWER; x += 10) for (const s of [-1, 1]) bar([x * s, chord(x), z], [x * s, chain(x), z]);
      for (const s of [-1, 1]) bar([TOWER * s, TOP, z], [(TOWER + 112) * s, DECK + 1, z], 0.9);
      c.part('viadutos');
      for (const s of [-1, 1]) {
        bar([TOWER * s, DECK - 8, z], [(HALF - 8) * s, DECK - 8, z], 0.7);
        for (let x = TOWER; x < HALF - 10; x += 10) { bar([x * s, DECK, z], [x * s, DECK - 8, z]); bar([x * s, DECK - 8, z], [(x + 5) * s, DECK - 1, z]); bar([(x + 5) * s, DECK - 1, z], [(x + 10) * s, DECK - 8, z]); }
        c.b.box([s > 0 ? TOWER : -HALF, DECK + 2, z < 0 ? z : z - 1], [s > 0 ? HALF : -TOWER, DECK + 3, z < 0 ? z + 1 : z], dark);
      }
    }
    for (const s of [-1, 1]) {
      const X = TOWER * s;
      c.part('torres');
      for (const k of [-1, 1]) {
        for (const d of [-2, 2]) bar([X + d * 0.6, 4, 9.5 * k], [X + d, TOP, 5.5 * k], 0.8);
        for (let y = 6; y < TOP - 6; y += 7) { const z = (h: number): number => (9.5 - (4 * (h - 4)) / (TOP - 4)) * k; bar([X - 2, y, z(y)], [X + 2, y + 7, z(y + 7)], 0.4, dark); bar([X + 2, y, z(y)], [X - 2, y + 7, z(y + 7)], 0.4, dark); }
        c.disc(X, TOP, 5.5 * k, 2, 2, steel, 1).box(X - 0.5, X + 0.5, TOP + 2, TOP + 4, 5 * k, 5 * k + 1, steel);
      }
      for (const [y0, y1] of [[6, 27], [36, 54], [54, 72]] as const) {
        const w = (y: number): number => 9.5 - (4 * (y - 4)) / (TOP - 4);
        bar([X, y0, -w(y0)], [X, y1, w(y1)], 0.6); bar([X, y0, w(y0)], [X, y1, -w(y1)], 0.6); bar([X, y1, -w(y1)], [X, y1, w(y1)], 0.9); bar([X, y0, -w(y0)], [X, y0, w(y0)], 0.7);
      }
      c.part('pilares'); for (const k of [-1, 1]) c.box(X - 5, X + 5, -p.piers, 4, k * 9.5 - 3.5, k * 9.5 + 3.5, 'fl_granito');
      for (let x = TOWER + 30; x < HALF - 12; x += 30) for (const k of [-1, 1]) {
        for (const d of [-3, 3]) bar([x * s + d, 2, 8 * k], [x * s + d, DECK - 8, 5 * k], 0.6, dark);
        bar([x * s - 3, 2, 8 * k], [x * s + 3, DECK - 8, 5 * k], 0.4, dark); bar([x * s, 3, -8 * k], [x * s, DECK - 9, 5 * k], 0.5, dark);
        c.box(x * s - 5, x * s + 5, -p.piers, 2, k * 8 - 2.5, k * 8 + 2.5, 'fl_granito');
      }
      c.box(s > 0 ? HALF - 10 : -HALF, s > 0 ? HALF : -HALF + 10, -p.piers, DECK, -7, 7, 'ashlar_stone');
    }
    return b.done();
  },
});
export const predioDistante = defineModel({
  id: 'predio-distante', name: 'Prédio distante', category: 'custom',
  description: 'Very light apartment building or house for a skyline seen from hundreds of metres away. Not for close views.',
  tags: ['skyline', 'building', 'background', 'distant', 'concept'],
  params: { width: { type: 'int', default: 14, min: 6, max: 30, description: 'Width in metres' }, depth: { type: 'int', default: 12, min: 6, max: 30, description: 'Depth in metres' }, floors: { type: 'int', default: 9, min: 1, max: 24, description: 'Number of floors; up to 2 it gets a tile roof' }, wall: { type: 'texture', default: 'fl_predio', description: 'Wall texture' } },
  presets: { house: { description: 'House with tile roof', params: { width: 10, depth: 9, floors: 2, wall: '#E5DCC6' } } },
  footprint: (p) => ({ width: p.width + 1, depth: p.depth + 1, height: p.floors * 3 + 5 }),
  build(p) {
    const c = new Casa(1, 'Prédio distante'), x0 = -Math.floor(p.width / 2), z0 = -Math.floor(p.depth / 2), x1 = x0 + p.width, z1 = z0 + p.depth, H = p.floors * 3 + 1;
    c.part('corpo').box(x0, x1, -4, H, z0, z1, p.wall, { hollow: 1 });
    for (let f = 0; f < p.floors; f++) { const y = f * 3 + 2; c.box(x0, x1, y, y + 1, z0 + 1, z1 - 1, 'fl_vidro', { hollow: 1 }).box(x0 + 1, x1 - 1, y, y + 1, z0, z1, 'fl_vidro', { hollow: 1 }); }
    if (p.floors <= 2) c.part('telhado').hip({ x0, x1, z0, z1 }, H, 3, 'fl_telha'); else c.part('topo').box(-3, 3, H, H + 3, -3, 3, p.wall);
    return c.b.done();
  },
});
