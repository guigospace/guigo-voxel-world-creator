import { defineModel } from '../../core/registry.js';
import { Shaper } from './kit.js';

export const petrifiedGuardian = defineModel({
  id: 'petrified-guardian', name: 'Petrified guardian', category: 'prop',
  description: 'Hulking humanoid turned to stone, waiting in a niche or a corridor. Taller than a door.',
  tags: ['statue', 'golem', 'guardian', 'dungeon', 'concept'],
  params: { height: { type: 'number', default: 3.2, min: 2, max: 5, description: 'Height in metres' }, pose: { type: 'enum', default: 'waiting', options: ['waiting', 'crossed', 'kneeling'], description: 'Arms hanging, arms crossed or one knee on the ground' }, awake: { type: 'boolean', default: false, description: 'Cyan light in the eyes and chest' } },
  presets: { crossed: { description: 'Arms crossed', params: { pose: 'crossed' } }, kneeling: { description: 'On one knee', params: { pose: 'kneeling' } }, awake: { description: 'About to move', params: { awake: true } } },
  footprint: (p) => ({ width: p.height * 0.66, depth: p.height * 0.6, height: p.height }),
  build(p, { rng }) {
    const h = p.height, s = new Shaper(0.1, 'Petrified guardian'), T = 'petrified_skin', low = p.pose === 'kneeling' ? -0.2 * h : 0, j = (): number => rng.range(-0.012, 0.012) * h;
    s.part('legs');
    if (low) s.tube([[-0.11 * h, 0.27 * h, 0], [-0.12 * h, 0.27 * h, 0.17 * h], [-0.12 * h, 0.04 * h, 0.17 * h]], 0.075 * h, 0.065 * h, T).tube([[0.11 * h, 0.27 * h, 0], [0.12 * h, 0.07 * h, 0.05 * h], [0.12 * h, 0.05 * h, -0.2 * h]], 0.075 * h, 0.06 * h, T);
    else for (const x of [-1, 1]) s.tube([[x * 0.1 * h, 0.47 * h, 0], [x * 0.13 * h, 0.25 * h, 0.03 * h], [x * 0.13 * h, 0.05 * h, j()]], 0.08 * h, 0.06 * h, T).ball([x * 0.13 * h, 0.03 * h, 0.04 * h], [0.075 * h, 0.045 * h, 0.11 * h], T);
    s.part('torso').ball([0, 0.53 * h + low, 0], [0.14 * h, 0.12 * h, 0.1 * h], T).ball([0, 0.72 * h + low, 0.02 * h], [0.2 * h, 0.15 * h, 0.13 * h], T, { noise: 0.2, noiseScale: 3, noiseSeed: rng.int(1, 99) });
    s.part('head').ball([0, 0.9 * h + low, 0.07 * h], [0.065 * h, 0.085 * h, 0.075 * h], T);
    s.part('arms');
    for (const x of [-1, 1]) {
      const y = 0.79 * h + low;
      s.ball([x * 0.22 * h, y, 0], [0.085 * h, 0.08 * h, 0.085 * h], T);
      if (p.pose === 'crossed') s.tube([[x * 0.23 * h, y, 0.01 * h], [x * 0.25 * h, 0.62 * h, 0.07 * h], [-x * 0.08 * h, (0.64 + x * 0.025) * h, 0.16 * h]], 0.065 * h, 0.05 * h, T);
      else s.tube([[x * 0.23 * h, y, 0], [x * 0.27 * h, 0.58 * h + low, 0.02 * h], [x * 0.25 * h, 0.38 * h + low * 0.9, 0.08 * h]], 0.065 * h, 0.055 * h, T).ball([x * 0.25 * h, Math.max(0.07 * h, 0.35 * h + low), 0.08 * h], [0.06 * h, 0.07 * h, 0.06 * h], T);
    }
    s.part('ground').carve([[-h, -h], [h, -h], [h, h], [-h, h]], -h, 0);
    if (p.awake) { const y = s.b.v(0.91 * h + low), z = s.b.v(0.145 * h); s.part('eyes').b.box([1, y, z - 1], [2, y + 1, z + 1], 'rift_cyan', { mirror: 'x' }).box([-1, s.b.v(0.72 * h + low), s.b.v(0.13 * h)], [1, s.b.v(0.77 * h + low), s.b.v(0.17 * h)], 'rift_cyan'); }
    return s.b.done();
  },
});

export const caveExplorer = defineModel({
  id: 'cave-explorer', name: 'Cave explorer', category: 'prop',
  description: 'Still figure of an explorer with boots, straps and a backpack, holding a torch, a lantern or nothing. Gives the scale of a place.',
  tags: ['person', 'explorer', 'figure', 'torch', 'concept'],
  params: { holds: { type: 'enum', default: 'torch', options: ['torch', 'lantern', 'nothing'], description: 'Raised torch, lantern at the side or free hands' }, coat: { type: 'texture', default: '#5A4A38', description: 'Jacket' }, pack: { type: 'texture', default: '#6E4B2A', description: 'Backpack' } },
  presets: { lantern: { description: 'With a lantern', params: { holds: 'lantern', coat: '#4B5146' } }, leader: { description: 'Free hands', params: { holds: 'nothing', coat: '#39424A', pack: '#4A4E3C' } } },
  footprint: () => ({ width: 1.3, depth: 0.9, height: 2.3 }),
  build(p) {
    const s = new Shaper(0.05, 'Cave explorer'), b = s.b, skin = '#C99A76';
    b.part('legs').box([1, 0, -2], [5, 5, 4], '#2E241C', { mirror: 'x' }).box([1, 5, -2], [5, 16, 2], '#3B3A35', { mirror: 'x' });
    b.part('body').box([-5, 16, -3], [5, 28, 3], p.coat).box([-5, 16, -3], [5, 18, 3], '#2E241C').box([-4, 18, 2], [-3, 28, 4], '#2E241C').box([3, 18, 2], [4, 28, 4], '#2E241C');
    b.part('head').box([-1, 28, -1], [1, 29, 1], skin).box([-3, 29, -3], [3, 35, 3], skin).box([-4, 32, -4], [4, 36, 3], '#3A2A1E').box([-3, 32, 2], [3, 34, 3], skin).box([-2, 32, 2], [-1, 33, 3], '#221A15').box([1, 32, 2], [2, 33, 3], '#221A15');
    b.part('pack').box([-4, 17, -8], [4, 28, -3], p.pack).box([-5, 27, -7], [5, 30, -4], '#7C6A4C').box([-3, 19, -9], [3, 23, -8], '#54381F');
    b.part('arms').box([-8, 17, -2], [-5, 28, 2], p.coat).box([-8, 15, -2], [-5, 17, 2], skin);
    if (p.holds === 'torch') {
      b.box([5, 24, -2], [8, 28, 2], p.coat).box([6, 26, 0], [9, 36, 4], p.coat).box([6, 36, 1], [9, 38, 4], skin);
      b.part('stick').box([7, 34, 2], [8, 42, 3], '#5B3D22');
      b.part('flame').ellipsoid([7, 44, 2], [1.8, 2.8, 1.8], 'rift_amber'); b.anchor('fire', 'light', [7, 45, 3]);
    } else {
      b.box([5, 17, -2], [8, 28, 2], p.coat).box([5, 15, -2], [8, 17, 2], skin);
      if (p.holds === 'lantern') { b.part('lantern').box([6, 13, 2], [8, 15, 4], '#3A3A3A').box([5, 7, 1], [9, 8, 5], '#3A3A3A').box([5, 12, 1], [9, 13, 5], '#3A3A3A').box([6, 8, 2], [8, 12, 4], 'rift_amber'); b.anchor('lantern', 'light', [7, 10, 3]); }
    }
    return b.done();
  },
});
