import { defineModel } from '../../core/registry.js';
import type { Vec3 } from '../../core/types.js';
import { Casa } from './fachada.js';

export const figueiraCentenaria = defineModel({
  id: 'figueira-centenaria', name: 'Figueira Centenária', category: 'nature',
  description: 'The old fig tree of Praça XV: short thick trunk full of roots, very long low branches held by iron props and a wide flat crown one can walk under.',
  tags: ['tree', 'fig', 'florianopolis', 'landmark', 'old', 'concept'],
  params: { spread: { type: 'number', default: 15, min: 8, max: 18, description: 'Radius of the crown in metres' } },
  footprint: (p) => ({ width: p.spread * 2 + 3, depth: p.spread * 2 + 3, height: p.spread * 0.55 + 6 }),
  build(p, { rng }) {
    const c = new Casa(0.25, 'Figueira Centenária'), b = c.b, s = 0.25, R = p.spread, at = (x: number, y: number, z: number): Vec3 => [x / s, y / s, z / s];
    c.part('tronco'); b.cylinder(at(0, 0, 0), c.v(3.5), 1.9 / s, 'fl_casca', { radiusTop: 1.5 / s });
    const arms = 11, crown: [number, number, number, number][] = [[0, 7.8, 0, 5]];
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2 + rng.range(-0.15, 0.15), far = R * rng.range(0.72, 0.86), y = rng.range(4.6, 5.6), P = (r: number, h: number, turn = 0): Vec3 => at(Math.cos(a + turn) * r, h, Math.sin(a + turn) * r);
      c.part('raizes'); b.line(P(1.2, 1.2), P(rng.range(2.8, 4), 0.1, 0.12), 0.55 / s, 0.2 / s, 'fl_casca');
      c.part('galhos'); b.line(P(0.8, 2.4), P(far * 0.35, 4.4), 0.75 / s, 0.55 / s, 'fl_casca'); b.line(P(far * 0.35, 4.4), P(far, y, 0.1), 0.55 / s, 0.28 / s, 'fl_casca'); b.line(P(far * 0.45, 4.5), P(far * 0.75, 6.6, -0.3), 0.35 / s, 0.2 / s, 'fl_casca');
      if (i % 2 === 0) { const q = far * 0.68, X = Math.cos(a + 0.06) * q, Z = Math.sin(a + 0.06) * q; c.part('escoras').disc(X, 0, Z, 0.25, 0.45, 'fl_granito').box(X - 0.125, X + 0.125, 0, 4.75, Z - 0.125, Z + 0.125, 'fl_ferro').box(X - 0.5, X + 0.5, 4.5, 4.75, Z - 0.125, Z + 0.125, 'fl_ferro'); }
      c.part('raizes-aereas'); for (let k = 0; k < 2; k++) { const q = far * rng.range(0.3, 0.55), X = Math.cos(a) * q, Z = Math.sin(a) * q; c.box(X, X + 0.25, rng.range(1.8, 2.8), 4.5, Z, Z + 0.25, 'fl_casca'); }
      crown.push([Math.cos(a) * far * 0.95, 6.4, Math.sin(a) * far * 0.95, rng.range(3.2, 4)], [Math.cos(a + 0.28) * far * 0.56, 7.5, Math.sin(a + 0.28) * far * 0.56, rng.range(3.8, 4.6)]);
    }
    c.part('copa');
    for (const [x, y, z, r] of crown) b.ellipsoid(at(x, y, z), [r / s, (r * 0.5) / s, r / s], 'canopy_jungle', { noise: 0.28, noiseScale: 5, noiseSeed: rng.int(0, 999) });
    return b.done();
  },
});
