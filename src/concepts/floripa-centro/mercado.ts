import { defineModel } from '../../core/registry.js';
import { bays, Casa, type Mass } from './fachada.js';

/** Metres: whole building, one wing and the open space between both. */
const W = 78, WING = 18, GAP = 24, H = 6.25, END = 7;

export const mercadoPublico = defineModel({
  id: 'mercado-publico', name: 'Mercado Público de Florianópolis', category: 'building',
  description: 'Public market of Florianópolis: two long ochre wings with white arches and green awnings, an open walk between them, and at both ends (-X and +X) an upper body over arches between two towers.',
  tags: ['market', 'florianopolis', 'landmark', 'historic', 'brazil', 'concept'],
  params: { awnings: { type: 'boolean', default: true, description: 'Green awnings over the doors' } },
  presets: { closed: { description: 'Awnings taken in', params: { awnings: false } } },
  footprint: () => ({ width: W + 4, depth: GAP + WING * 2 + 4, height: 18 }),
  build(p) {
    const c = new Casa(0.25, 'Mercado Público'), b = c.b, white = 'fl_branco';
    const wings: Mass[] = [-1, 1].map((k) => ({ x0: -W / 2, x1: W / 2, z0: k < 0 ? -GAP / 2 - WING : GAP / 2, z1: k < 0 ? -GAP / 2 : GAP / 2 + WING }));
    wings.forEach((m, i) => {
      c.part(`ala-${i ? 'sul' : 'norte'}`).mass(m, 0, H, 'fl_ocre').band(m, 0, 0.75, 0.25, 'fl_granito').band(m, H - 0.5, H, 0.25, white);
      c.part('cunhais').quoins(m, 0.75, H - 0.5, white);
      for (const side of ['front', 'back', 'right', 'left'] as const) {
        const f = c.face(m, side), long = side === 'front' || side === 'back', n = long ? 18 : 4;
        bays(f.width - 1, n).forEach((u, k) => {
          // the towers stand on the first and last bays of the walk
          const walk = (side === 'front' && i === 0) || (side === 'back' && i === 1);
          if (walk && Math.abs(u) > W / 2 - END) return;
          c.part(`arcos-${i}`); f.opening({ u, y: 0, w: 2.5, h: 4.25, frame: 0.5, fill: 'fl_porta', bars: 'fl_verde', depth: 0.75 });
          f.box(u - 1.25, u + 1.25, 2.75, 3, -0.75, -0.25, 'fl_verde');
          if (p.awnings && (k + i) % 5 !== 2) c.part(`toldos-${i}`).face(m, side).awning(u, 3.5, 3, 1.5, 'fl_toldo');
        });
      }
      c.part('platibanda').parapet(m, H, 1, W / 18, white);
      c.part('telhados').hip({ x0: m.x0 + 1, x1: m.x1 - 1, z0: m.z0 + 1, z1: m.z1 - 1 }, H - 0.25, 3.75, 'fl_telha');
    });
    for (const k of [-1, 1]) {
      const x0 = k < 0 ? -W / 2 - 0.5 : W / 2 - END + 0.5, body: Mass = { x0, x1: x0 + END - 0.5, z0: -GAP / 2, z1: GAP / 2 };
      c.part('corpo-alto').mass(body, 0, 10.5, 'fl_ocre').band(body, 5.5, 6, 0.25, white).band(body, 10, 10.5, 0.25, white);
      const out = c.face(body, 'right'), back = c.face(body, 'left');
      c.box(body.x0 + 1, body.x1 - 1, 0, 5, body.z0, body.z1, 'stone', { mode: 'carve' });
      for (const u of [-7.5, 0, 7.5]) { out.passage(u, 0, 5.5, 5, END + 1, 0.5); back.passage(u, 0, 5.5, 5, 0.25, 0.5); }
      for (const f of [out, back]) for (const u of bays(GAP - 1, 6)) f.opening({ u, y: 6.75, w: 1.5, h: 2.5, frame: 0.25, bars: white });
      c.part('platibanda').parapet(body, 10.5, 1, 4, white, ['left', 'right']);
      c.part('telhados').hip({ x0: body.x0 + 0.5, x1: body.x1 - 0.5, z0: body.z0, z1: body.z1 }, 10.5, 2, 'fl_telha');
      for (const s of [-1, 1]) {
        const cz = s * (GAP / 2 + 2.5), t: Mass = { x0: body.x0 - 0.25, x1: body.x1 + 0.25, z0: cz - 3, z1: cz + 3 };
        c.part('torres').mass(t, 0, 13.5, 'fl_ocre').band(t, 0, 0.75, 0.25, 'fl_granito').band(t, 5.5, 6, 0.25, white).band(t, 10, 10.5, 0.25, white).band(t, 13, 13.5, 0.5, white).quoins(t, 0.75, 13, white, 0.5, 1);
        for (const side of ['front', 'back', 'right', 'left'] as const) {
          const f = c.face(t, side);
          f.opening({ u: 0, y: 7, w: 1.5, h: 2.5, frame: 0.25, bars: white }).opening({ u: 0, y: 11, w: 1, h: 1.5, frame: 0.25 });
          if (side === 'right' || side === 'left' || (side === 'front') === (s < 0)) f.opening({ u: 0, y: 0, w: 2, h: 3.75, frame: 0.5, fill: 'fl_porta' });
        }
        c.part('mirantes').parapet(t, 13.5, 0.75, 3, white);
        for (const x of [t.x0 + 0.25, t.x1 - 0.75]) for (const z of [t.z0 + 0.25, t.z1 - 0.75]) c.box(x, x + 0.5, 13.5, 16, z, z + 0.5, 'fl_verde');
        b.roof('pyramid', [c.v(t.x0 - 0.5), c.v(t.z0 - 0.5)], [c.v(t.x1 + 0.5), c.v(t.z1 + 0.5)], c.v(16), c.v(1.75), 'fl_ferro');
      }
    }
    return b.done();
  },
});
