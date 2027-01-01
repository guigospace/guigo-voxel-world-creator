import { defineModel } from '../../core/registry.js';
import { bays, Casa, type Mass } from './fachada.js';

export const palacioCruzESousa = defineModel({
  id: 'palacio-cruz-e-sousa', name: 'Palácio Cruz e Sousa', category: 'building',
  description: 'Pink palace of Florianópolis: two storeys with white pilasters, balconies, a crest over the door (+Z) and statues along the parapet. The street corner is at +X.',
  tags: ['palace', 'museum', 'florianopolis', 'landmark', 'eclectic', 'brazil', 'concept'],
  params: { statues: { type: 'boolean', default: true, description: 'Statues and urns on the parapet' } },
  presets: { bare: { description: 'Without statues', params: { statues: false } } },
  footprint: () => ({ width: 29, depth: 29, height: 18 }),
  build(p) {
    const c = new Casa(0.2, 'Palácio Cruz e Sousa'), white = 'fl_branco', y1 = 5.8, y2 = 11.6;
    const main: Mass = { x0: -13.4, x1: 13.4, z0: -5, z1: 13.4 }, rear: Mass = { x0: -13.4, x1: -3, z0: -13.4, z1: -5 };
    for (const m of [rear, main]) {
      c.part('terreo').mass(m, 0, y1, 'fl_rosa_frisos').band(m, 0, 1, 0.2, white);
      c.part('andar-nobre').mass(m, y1, y2, 'fl_rosa').band(m, y1 - 0.2, y1 + 0.4, 0.4, white).band(m, y2 - 0.8, y2 - 0.4, 0.4, white).band(m, y2 - 0.4, y2, 0.8, white);
      c.part('platibanda').parapet(m, y2, 1.2, 4, white);
      c.part('telhado').hip({ x0: m.x0 + 1, x1: m.x1 - 1, z0: m.z0 + 1, z1: m.z1 - 1 }, y2 - 0.2, 1.8, 'fl_telha');
    }
    const walls = [[main, 'front', 7], [main, 'right', 5], [main, 'left', 5], [main, 'back', 7], [rear, 'left', 2], [rear, 'back', 3], [rear, 'right', 2]] as const;
    for (const [m, side, n] of walls) {
      const f = c.face(m, side), us = bays(f.width - 1.6, n), w = (f.width - 1.6) / n, noble = m === main && (side === 'front' || side === 'right');
      c.part('pilastras');
      for (let i = 0; i <= n; i++) { const u = us[0]! - w / 2 + w * i; f.pilaster(u, 1, y1 - 0.2, 0.6, 0.2, white).pilaster(u, y1 + 0.4, y2 - 0.8, 0.6, 0.2, white); }
      us.forEach((u, i) => {
        const middle = noble && i === (n - 1) / 2, door = middle && side === 'front';
        c.part('janelas');
        if (door) f.opening({ u, y: 0.2, w: 2, h: 4.4, arch: false, frame: 0.4, fill: 'fl_porta', depth: 0.6 }).box(u - 1.6, u + 1.6, 0, 0.2, 0, 0.8, 'fl_granito');
        else if (side === 'front' && Math.abs(i - 3) === 1) { f.opening({ u, y: 1.4, w: 1.4, h: 3, frame: 0.2, fill: 'fl_rosa', depth: 0.8 }); f.box(u - 0.2, u + 0.2, 1.4, 3, -0.6, -0.2, 'fl_bronze').box(u - 0.4, u + 0.4, 1.8, 2.6, -0.6, 0, 'fl_bronze').box(u - 0.2, u + 0.2, 3, 3.4, -0.6, -0.2, 'fl_bronze'); }
        else f.opening({ u, y: 1.4, w: 1.4, h: 3, frame: 0.2, bars: white });
        // little hood over each opening
        f.box(u - 1.2, u + 1.2, 4.8, 5, 0, 0.4, white);
        f.opening({ u, y: y1 + 0.6, w: 1.4, h: 3.4, frame: 0.2, fill: 'fl_vidro', bars: 'fl_porta' }).box(u - 1.1, u + 1.1, y1 + 4.4, y1 + 4.6, 0, 0.4, white);
        if (noble) c.part('sacadas').face(m, side).box(u - 1.3, u + 1.3, y1 - 0.2, y1 + 0.4, 0, 1, white).box(u - 1.1, u - 0.7, y1 - 0.8, y1 - 0.2, 0, 0.6, white).box(u + 0.7, u + 1.1, y1 - 0.8, y1 - 0.2, 0, 0.6, white).balustrade(u, 2.6, y1 + 0.4, 1, 2.6, white, 1, 0.2);
      });
    }
    const f = c.face(main, 'front');
    // crest over the door
    c.part('brasao'); f.box(-2.6, 2.6, y2, y2 + 2, -0.6, 0.2, 'fl_rosa').box(-2.8, -2.2, y2, y2 + 2.2, -0.6, 0.4, white).box(2.2, 2.8, y2, y2 + 2.2, -0.6, 0.4, white).pediment(0, 5.2, y2 + 2.2, 1.2, 'fl_rosa', white, 0.6).oculus(0, y2 + 1.4, 1, white, 'fl_ferro');
    c.part('lampioes');
    for (const u of [-1.9, 1.9]) f.box(u - 0.1, u + 0.1, 3.2, 3.4, 0.2, 0.8, 'fl_ferro').box(u - 0.2, u + 0.2, 3.4, 4, 0.6, 1, 'lamp_light');
    c.b.anchor('porta', 'door', [0, 0, c.v(main.z1)], 0);
    if (p.statues) {
      c.part('estatuas');
      for (const x of [-13.1, -9, -5, 5, 9]) c.statue(x, y2 + 1.4, main.z1 - 0.2, 1.7, 'fl_estatua');
      for (const z of [9, 4.5, 0, -4.6]) c.statue(main.x1 - 0.2, y2 + 1.4, z, 1.7, 'fl_estatua');
      // the group at the corner is the largest
      c.box(12.4, 13.6, y2 + 1, y2 + 2, 12.4, 13.6, white).statue(13, y2 + 2, 13, 2.6, 'fl_estatua').ball(12.2, y2 + 2.4, 13, 0.5, 'fl_estatua').ball(13, y2 + 2.4, 12.2, 0.5, 'fl_estatua');
    }
    return c.b.done();
  },
});
