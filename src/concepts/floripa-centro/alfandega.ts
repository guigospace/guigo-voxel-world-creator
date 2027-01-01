import { defineModel } from '../../core/registry.js';
import { Casa, type Mass } from './fachada.js';

export const casaDaAlfandega = defineModel({
  id: 'casa-da-alfandega', name: 'Casa da Alfândega', category: 'building',
  description: 'Old customs house of Florianópolis: long neoclassical building, one storey with round windows and a taller middle with seven arched windows under a pediment. Same front at +Z and -Z.',
  tags: ['customs', 'neoclassical', 'florianopolis', 'landmark', 'brazil', 'concept'],
  params: { wall: { type: 'texture', default: 'fl_ocre_velho', description: 'Colour of the walls' } },
  footprint: () => ({ width: 54, depth: 23, height: 15 }),
  build(p) {
    const c = new Casa(0.25, 'Casa da Alfândega'), white = 'fl_branco', low: Mass = { x0: -25.5, x1: 25.5, z0: -10, z1: 10 }, mid: Mass = { x0: -9, x1: 9, z0: -10.5, z1: 10.5 };
    c.part('corpo').mass(low, 0, 6, p.wall).band(low, 0, 0.5, 0.25, 'fl_granito').band(low, 5.5, 6, 0.5, white).band(low, 6, 6.75, 0, white);
    c.part('telhado').hip({ x0: low.x0 + 0.5, x1: low.x1 - 0.5, z0: low.z0 + 0.5, z1: low.z1 - 0.5 }, 6, 3, 'fl_telha');
    c.part('centro').mass(mid, 0, 10.5, p.wall).band(mid, 0, 0.5, 0.25, 'fl_granito').band(mid, 5.25, 5.5, 0.25, white).band(mid, 10, 10.5, 0.5, white);
    c.part('telhado').b.roof('gable', [c.v(mid.x0), c.v(mid.z0 + 0.5)], [c.v(mid.x1), c.v(mid.z1 - 0.5)], c.v(10.5), c.v(2.75), 'fl_telha', { ridge: 'z' });
    for (const side of ['front', 'back'] as const) {
      const f = c.face(mid, side), g = c.face(low, side);
      c.part('frontao').face(mid, side).pediment(0, 18, 10.5, 3, p.wall, white).oculus(0, 11.5, 0.5);
      c.part('aberturas');
      for (let i = -3; i <= 3; i++) f.opening({ u: i * 2.25, y: 6, w: 1.25, h: 3, frame: 0.25, bars: white }).box(i * 2.25 - 0.9, i * 2.25 + 0.9, 5.75, 6.75, 0, 0.25, 'fl_ferro');
      f.opening({ u: 0, y: 0, w: 2, h: 4, frame: 0.25, fill: 'fl_verde' }).oculus(-5.5, 3.25, 0.5).oculus(5.5, 3.25, 0.5);
      for (const u of [-8.5, 8.5]) f.box(u - 0.5, u + 0.5, 0, 10, 0, 0.25, white);
      for (const s of [-1, 1]) for (const [u, kind] of [[12, 'o'], [15, 'd'], [18, 'o'], [21, 'd'], [24, 'o']] as const) if (kind === 'd') g.opening({ u: s * u, y: 0, w: 1.75, h: 3.75, frame: 0.25, fill: 'fl_verde' }); else g.oculus(s * u, 3.25, 0.5);
      c.part('vasos'); for (const x of [mid.x0 + 0.5, mid.x1 - 0.5]) c.ball(x, 11.5, side === 'front' ? 10.25 : -10.25, 0.5, white, 0.9);
    }
    for (const side of ['right', 'left'] as const) { const f = c.face(low, side); c.part('aberturas'); for (const u of [-6, 0, 6]) f.opening({ u, y: 0, w: 1.75, h: 3.75, frame: 0.25, fill: 'fl_verde' }); for (const u of [-3, 3]) f.oculus(u, 3.25, 0.5); }
    c.part('cunhais').quoins(low, 0.5, 5.5, white, 5, 0.75);
    return c.b.done();
  },
});
