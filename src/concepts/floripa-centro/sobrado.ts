import { defineModel } from '../../core/registry.js';
import { bays, Casa, type Mass } from './fachada.js';

export const sobradoFloripa = defineModel({
  id: 'sobrado-floripa', name: 'Sobrado do Centro', category: 'building',
  description: 'Town house of the old centre of Florianópolis, made to stand wall to wall: shop doors below, balconies above, with a colonial tile roof or an eclectic parapet. Front at +Z.',
  tags: ['townhouse', 'colonial', 'florianopolis', 'historic', 'brazil', 'concept'],
  params: {
    width: { type: 'number', default: 9, min: 5, max: 18, description: 'Front in metres' },
    depth: { type: 'number', default: 14, min: 8, max: 20, description: 'Depth in metres' },
    storeys: { type: 'int', default: 2, min: 1, max: 4, description: 'Number of floors' },
    style: { type: 'enum', default: 'colonial', options: ['colonial', 'eclectic'], description: 'Tile roof with eaves, or parapet with ornaments' },
    wall: { type: 'texture', default: '#E9E2D0', description: 'Colour of the walls' },
    wood: { type: 'texture', default: '#2F5D7C', description: 'Colour of doors and shutters' },
  },
  presets: {
    white: { description: 'White colonial house with blue doors', params: { storeys: 2 } },
    shop: { description: 'Tall eclectic shop', params: { style: 'eclectic', storeys: 3, width: 11, wall: '#D9B36A', wood: '#3B2A20' } },
  },
  footprint: (p) => ({ width: p.width, depth: p.depth + 2, height: p.storeys * 3.75 + 4 }),
  build(p) {
    const c = new Casa(0.25, 'Sobrado'), W = Math.round(p.width * 2) / 2, D = Math.round(p.depth * 2) / 2, white = 'fl_branco', colonial = p.style === 'colonial', G = 4, F = 3.5, H = G + (p.storeys - 1) * F + 0.5;
    const m: Mass = { x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2 }, f = c.face(m, 'front'), g = c.face(m, 'back'), n = Math.max(2, Math.round(W / 2.9)), us = bays(W - 0.75, n);
    c.part('paredes').mass(m, 0, H, p.wall);
    for (const q of [f, g]) { q.box(-W / 2, W / 2, 0, 0.75, 0, 0.25, 'fl_granito'); for (const s of [-1, 1]) q.box(s < 0 ? -W / 2 : W / 2 - 0.5, s < 0 ? -W / 2 + 0.5 : W / 2, 0.75, H, 0, 0.25, white); q.box(-W / 2, W / 2, H - 0.5, H, 0, 0.5, white); }
    for (let s = 1; s < p.storeys; s++) f.box(-W / 2, W / 2, G + (s - 1) * F, G + (s - 1) * F + 0.25, 0, 0.25, white);
    c.part('aberturas');
    for (const u of us) {
      f.opening({ u, y: 0, w: 1.5, h: 3, arch: !colonial, frame: 0.25, fill: p.wood });
      for (let s = 1; s < p.storeys; s++) {
        const y = G + (s - 1) * F + 0.25;
        f.opening({ u, y, w: 1.25, h: 2.5, arch: !colonial, frame: 0.25, bars: colonial ? white : p.wood });
        if (s === 1) f.box(u - 1, u + 1, y - 0.25, y, 0, 0.75, white).box(u - 1, u + 1, y + 0.75, y + 1, 0.5, 0.75, 'fl_ferro'); else f.box(u - 0.9, u + 0.9, y, y + 0.25, 0, 0.25, white);
        if (s === 1) for (let k = -1; k < 1; k += 0.5) f.box(u + k, u + k + 0.25, y, y + 0.75, 0.5, 0.75, 'fl_ferro');
      }
      for (let s = 0; s < p.storeys; s++) g.box(u - 0.5, u + 0.5, s * F + 1.5, s * F + 3, 0, 0.25, p.wood);
    }
    c.part('telhado');
    if (colonial) c.b.roof('gable', [c.v(m.x0), c.v(m.z0 - 0.75)], [c.v(m.x1), c.v(m.z1 + 0.75)], c.v(H), c.v(3), 'fl_telha', { ridge: 'x', gableTex: p.wall });
    else {
      c.b.roof('gable', [c.v(m.x0), c.v(m.z0 + 0.25)], [c.v(m.x1), c.v(m.z1 - 0.5)], c.v(H - 0.25), c.v(1.75), 'fl_telha', { ridge: 'x', gableTex: p.wall });
      f.balustrade(0, W, H, 1, 3, white).box(-1.5, 1.5, H, H + 1.25, -0.5, 0.25, p.wall).pediment(0, 3, H + 1.25, 0.75, p.wall, white, 0.5);
    }
    return c.b.done();
  },
});
