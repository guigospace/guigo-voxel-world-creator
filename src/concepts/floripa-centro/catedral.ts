import { defineModel } from '../../core/registry.js';
import { Casa, type Mass } from './fachada.js';

export const catedralFlorianopolis = defineModel({
  id: 'catedral-florianopolis', name: 'Catedral Metropolitana de Florianópolis', category: 'building',
  description: 'Cathedral at the top of the main square: ochre and white, two bell towers with small domes, a columned porch and a wide stone stair at the front (+Z).',
  tags: ['church', 'cathedral', 'florianopolis', 'landmark', 'brazil', 'concept'],
  params: { stairs: { type: 'number', default: 3, min: 0, max: 5, description: 'Height in metres of the platform and its stairs' } },
  presets: { flat: { description: 'Without stairs', params: { stairs: 0 } } },
  footprint: (p) => ({ width: 31, depth: 60 + p.stairs * 4, height: 40 + p.stairs }),
  build(p) {
    const c = new Casa(0.25, 'Catedral Metropolitana'), white = 'fl_branco', wall = 'fl_ocre', g = c.v(p.stairs) * 0.25, run = g * 2, front = 24 - run / 2 + g, z0 = front - 46;
    if (g > 0) {
      c.part('adro').box(-14.5, 14.5, 0, g, z0 - 1, front + 4, 'fl_granito');
      for (let i = 0, n = Math.round(g / 0.25); i < n; i++) c.box(-13, 13, 0, g - i * 0.25, front + 4 + i * 0.5, front + 4.5 + i * 0.5, i % 2 ? 'fl_granito' : 'fl_calcada');
    }
    const nave: Mass = { x0: -7, x1: 7, z0, z1: front - 4 }, aisles: Mass = { x0: -12, x1: 12, z0: z0 + 6, z1: front - 5 }, body: Mass = { x0: -10, x1: 10, z0: front - 6, z1: front };
    c.part('naves').mass(aisles, g, g + 7, wall).band(aisles, g + 6.5, g + 7, 0.25, white).band(aisles, g, g + 1, 0.25, white).quoins(aisles, g + 1, g + 6.5, white);
    c.mass(nave, g, g + 12, wall).band(nave, g + 11.5, g + 12, 0.25, white);
    c.part('telhados').b.roof('gable', [c.v(-7.5), c.v(nave.z0 - 0.5)], [c.v(7.5), c.v(nave.z1)], c.v(g + 12), c.v(4), 'fl_telha', { ridge: 'z', gableTex: wall });
    for (const s of [-1, 1]) for (let i = 0; i < 16; i++) c.box(s > 0 ? 7 : -12.25 + i * 0.35, s > 0 ? 12.25 - i * 0.35 : -7, g + 7 + i * 0.125, g + 7.25 + i * 0.125, aisles.z0, aisles.z1, 'fl_telha');
    c.part('janelas');
    for (const side of ['left', 'right'] as const) for (const u of [-14, -7, 0, 7, 14]) { c.face(aisles, side).opening({ u, y: g + 2.25, w: 1.5, h: 3.5, frame: 0.25, bars: white }); c.face(nave, side).opening({ u, y: g + 8.75, w: 1.25, h: 2, frame: 0.25 }); }
    c.part('fachada').mass(body, g, g + 15, wall).band(body, g, g + 1, 0.25, 'fl_granito').band(body, g + 9, g + 9.5, 0.25, white).band(body, g + 14.5, g + 15, 0.5, white);
    const f = c.face(body, 'front');
    f.opening({ u: 0, y: g, w: 3, h: 5.5, frame: 0.5, fill: 'fl_porta' });
    for (const u of [-7, 7]) f.opening({ u, y: g, w: 1.75, h: 4, frame: 0.25, fill: 'fl_porta' }).opening({ u, y: g + 5.25, w: 1.25, h: 2.5, frame: 0.25, bars: white });
    for (const u of [-9.5, -4.25, 4.25, 9.5]) f.pilaster(u, g + 1, g + 9, 0.75, 0.25, white).pilaster(u, g + 9.5, g + 14.5, 0.75, 0.25, white);
    // the bells hang in a great arch between the towers
    f.opening({ u: 0, y: g + 9.75, w: 4.5, h: 4.5, frame: 0.5, depth: 2, fill: 'fl_ocre_velho' });
    c.part('sinos'); for (const [x, y] of [[-1.25, 11.25], [1.25, 11.25], [0, 12.75]] as const) c.disc(x, g + y - 0.75, front - 0.75, 1, 0.75, 'fl_bronze', 0.35);
    c.part('portico').box(-5, 5, g, g + 0.25, front, front + 3, 'fl_granito');
    for (const x of [-4.25, -1.9, 1.9, 4.25]) c.disc(x, g + 0.25, front + 2.25, 5.75, 0.4, white);
    c.box(-5, 5, g + 6, g + 6.75, front, front + 3, white); c.face({ x0: -5, x1: 5, z0: front, z1: front + 3 }, 'front').pediment(0, 10, g + 6.75, 2.25, wall, white, 3);
    for (const s of [-1, 1]) {
      const t: Mass = { x0: s * 7 - 3, x1: s * 7 + 3, z0: front - 6, z1: front }, y = g + 15;
      c.part('torres').mass(t, y, y + 8, wall).band(t, y, y + 0.5, 0.25, white).band(t, y + 7.5, y + 8, 0.5, white).quoins(t, y + 0.5, y + 7.5, white, 0.5, 1);
      for (const side of ['front', 'back', 'left', 'right'] as const) c.face(t, side).opening({ u: 0, y: y + 1.5, w: 2, h: 4.5, frame: 0.5, fill: 'fl_ferro', depth: 1 });
      const X = s * 7, Z = front - 3;
      for (const dx of [-2.5, 2.5]) for (const dz of [-2.5, 2.5]) c.ball(X + dx, y + 8.75, Z + dz, 0.4, white, 0.8);
      c.disc(X, y + 8, Z, 2, 2.25, white).ball(X, y + 10, Z, 2.25, 'fl_granito', 2.5).disc(X, y + 12, Z, 1.75, 0.8, white).ball(X, y + 14, Z, 0.9, 'fl_granito');
      c.box(X - 0.125, X + 0.125, y + 14.5, y + 17, Z - 0.125, Z + 0.125, 'fl_ferro').box(X - 0.625, X + 0.625, y + 15.75, y + 16, Z - 0.125, Z + 0.125, 'fl_ferro');
    }
    c.part('relogio'); f.oculus(0, g + 16, 0.75, 'fl_ferro', 'clock_face');
    c.b.anchor('porta', 'door', [0, c.v(g), c.v(front)], 0);
    return c.b.done();
  },
});
