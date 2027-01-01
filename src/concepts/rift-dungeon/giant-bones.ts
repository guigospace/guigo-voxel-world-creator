import { defineModel } from '../../core/registry.js';
import type { Vec3 } from '../../core/types.js';
import { Shaper } from './kit.js';

export const giantBones = defineModel({
  id: 'giant-bones', name: 'Giant bones', category: 'cave',
  description: 'Femurs as tall as a house leaning to one side (-X), against a wall, held by dry roots. Landmark for a cave or a monster lair.',
  tags: ['bone', 'remains', 'landmark', 'roots', 'concept'],
  params: { height: { type: 'number', default: 13, min: 4, max: 18, description: 'Height in metres' }, count: { type: 'int', default: 3, min: 1, max: 5, description: 'Number of bones' } },
  presets: { single: { description: 'One bone', params: { count: 1, height: 8 } } },
  footprint: (p) => ({ width: p.height * 0.95, depth: p.count * p.height * 0.28 + p.height * 0.4, height: p.height * 1.08 }),
  build(p, { rng }) {
    const s = new Shaper(0.25, 'Giant bones'), H = p.height, k = H * 0.05;
    for (let i = 0; i < p.count; i++) {
      const z = (i - (p.count - 1) / 2) * H * 0.28, h = H * rng.range(0.86, 1), x0 = H * 0.18 + rng.range(-0.3, 0.3), x1 = -H * 0.27, mid: Vec3 = [x0 * 0.35 + x1 * 0.55, h * 0.52, z + rng.range(-0.3, 0.3)];
      s.part(`bone-${i + 1}`).tube([[x0, k, z], [(x0 + mid[0]) / 2 + 0.2, h * 0.28, z], mid, [x1, h - k * 1.5, z]], k * 1.15, k * 0.95, 'calcified_bone');
      for (const side of [-1, 1]) s.ball([x0 + 0.1, k * 1.1, z + side * k * 1.15], [k * 1.6, k * 1.5, k * 1.45], 'calcified_bone', { noise: 0.15 }).ball([x1 - 0.1, h - k * 1.3, z + side * k * 1.1], [k * 1.45, k * 1.3, k * 1.35], 'calcified_bone', { noise: 0.15 });
      s.part('roots').b.solid(false);
      for (let j = 0; j < 2; j++) { const y = h * rng.range(0.15, 0.6), t = y / h, x = x0 + (x1 - x0) * t; s.tube([[x - k * 1.6, y + 1, z - k], [x + k * 1.3, y, z], [x - k, y - 0.6, z + k * 1.5], [x + k * 2, 0.2, z + k * 2.5]], 0.2, 0.14, 'dead_root'); }
    }
    s.part('rubble');
    for (let i = 0; i < p.count * 4; i++) s.ball([H * rng.range(-0.05, 0.38), 0.2, rng.range(-0.5, 0.5) * p.count * H * 0.28], [rng.range(0.3, 0.9), rng.range(0.3, 0.7), rng.range(0.3, 0.8)], 'abyss_rock', { mode: 'fill', noise: 0.4, noiseSeed: i });
    s.part('ground').carve([[-H, -H * 2], [H, -H * 2], [H, H * 2], [-H, H * 2]], -3, 0);
    return s.b.done();
  },
});
