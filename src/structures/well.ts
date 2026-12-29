import { BlueprintBuilder } from '../core/builder.js';
import { defineModel } from '../core/registry.js';

/** Reference example of a model generator: params in metres, voxels inside, named parts, anchors. */
export const well = defineModel({
  id: 'well', name: 'Well', category: 'prop',
  description: 'Stone water well with a small shingled roof and a hanging bucket. Good for squares, farms and courtyards.',
  tags: ['water', 'village', 'farm', 'square'],
  params: {
    radius: { type: 'number', default: 0.9, min: 0.5, max: 2, description: 'Outer radius of the stone ring in metres' },
    roof: { type: 'boolean', default: true, description: 'Covered by a small roof' },
    stone: { type: 'texture', default: 'cobblestone', description: 'Ring texture' },
    roofTexture: { type: 'texture', default: 'wood_shingles', description: 'Roof texture' },
  },
  presets: {
    village: { description: 'Covered well', params: {} },
    ruined: { description: 'Mossy and uncovered', params: { roof: false, stone: 'mossy_cobblestone' } },
  },
  footprint: (p) => ({ width: p.radius * 2 + 0.6, depth: p.radius * 2 + 0.6, height: p.roof ? 2.9 : 0.8 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Well'), r = b.v(p.radius);
    b.part('ring').cylinder([0, 0, 0], 8, r, p.stone, { hollow: 3 });
    b.part('water').cylinder([0, 0, 0], 4, r - 3, 'water');
    if (p.roof) {
      b.part('posts').box([r - 2, 8, -1], [r, 23, 1], 'oak_beam', { mirror: 'x' }).box([-r, 19, 0], [r, 20, 1], 'oak_beam');
      b.part('roof').roof('gable', [-r - 2, -r - 2], [r + 2, r + 2], 22, r, p.roofTexture, { ridge: 'x', thickness: 2, gableTex: 'oak_boards' });
      b.part('bucket').box([0, 13, 0], [1, 19, 1], 'hay').cylinder([0, 9, 0], 4, 2, 'oak_boards');
    }
    b.anchor('draw-water', 'interact', [0, 0, r + 4], 180);
    return b.done();
  },
});
