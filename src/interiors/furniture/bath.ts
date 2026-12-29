import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import { flat, GOLD, legs, shade, STEEL, VOXEL, vox, half, woodParam } from '../helpers.js';

export const bathtub = defineModel({
  id: 'bathtub', name: 'Bathtub', category: 'furniture', tags: ['bathroom', 'water', 'wash'],
  description: 'Bathtub with water: wooden tub, noble white tub on gold feet, or a copper one. Long side along x, back against a wall.',
  params: { width: { type: 'number', default: 1.6, min: 1.1, max: 2.4, description: 'Length in metres (x)' }, style: { type: 'enum', default: 'wood', options: ['wood', 'marble', 'copper'], description: 'Material' }, water: { type: 'boolean', default: true, description: 'Filled with water and foam' } },
  presets: { noble: { description: 'Marble tub on gold feet', params: { style: 'marble' } }, copper: { description: 'Copper tub', params: { style: 'copper', width: 1.4 } } },
  footprint: (p) => ({ width: p.width, depth: 0.85, height: 0.75 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(VOXEL, 'Bathtub'), w = half(p.width), tex = p.style === 'wood' ? 'oak_boards' : p.style === 'copper' ? 'copper' : '#E6E3DD', rim = p.style === 'wood' ? STEEL : p.style === 'copper' ? '#8E5530' : GOLD, low = p.style === 'wood' ? 0 : 2;
    const oval = (k: number): [number, number][] => [[-w + k, -4], [-w + 3 + k, -8 + k], [w - 3 - k, -8 + k], [w - k, -4], [w - k, 4], [w - 3 - k, 8 - k], [-w + 3 + k, 8 - k], [-w + k, 4]];
    b.part('feet'); if (low) legs(b, w - 3, 6, 2, GOLD, 2);
    b.part('tub').extrude('y', oval(0), low, 14, tex).extrude('y', oval(0), 13, 14, rim);
    if (p.style === 'wood') b.extrude('y', oval(0), 3, 4, rim);
    b.extrude('y', oval(1), low + 2, 14, tex, { mode: 'carve' });
    if (p.water) {
      b.part('water').extrude('y', oval(1), low + 2, 11, 'water');
      for (let i = 0; i < 7; i++) { const x = rng.int(-w + 4, w - 7), z = rng.int(-5, 3); b.box([x, 11, z], [x + rng.int(1, 3), 12, z + rng.int(1, 2)], '#F4FAFC'); }
    }
    b.part('towel').box([w - 6, 6, 7], [w - 2, 15, 9], 'cloth_white').box([w - 6, 14, 6], [w - 2, 15, 9], 'cloth_white').box([w - 6, 7, 8], [w - 2, 8, 9], 'cloth_blue').carve([w - 6, 6, 8], [w - 2, 15, 9]);
    b.anchor('bathe', 'interact', [0, 0, 15], 180).anchor('sit', 'seat', [0, 6, 0], 90);
    return b.done();
  },
});

export const washStand = defineModel({
  id: 'wash-stand', name: 'Wash stand', category: 'furniture', tags: ['bathroom', 'bedroom', 'water'],
  description: 'Small stand with a basin, water jug and towel for bathrooms and bedrooms.',
  params: { wood: woodParam('painted_white'), basin: { type: 'texture', default: '#DDE3E6', description: 'Basin and jug texture' } },
  presets: { rustic: { description: 'Plain oak', params: { wood: 'polished_oak', basin: '#B5673F' } }, copper: { description: 'Copper basin on walnut', params: { wood: 'polished_walnut', basin: 'copper' } } },
  footprint: () => ({ width: 0.8, depth: 0.5, height: 1.15 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Wash stand'), trim = shade(p.wood, 0.75);
    b.part('stand'); legs(b, 7, 4, 15, trim); b.box([-7, 4, -4], [7, 5, 4], flat(p.wood)).box([-7, 11, -4], [7, 15, 4], p.wood).box([-8, 15, -5], [8, 16, 5], flat(p.wood)).box([-8, 16, -5], [8, 20, -4], p.wood).box([-1, 12, 4], [1, 13, 5], GOLD);
    b.part('basin').cylinder([-2, 16, 0], 3, 3.2, p.basin, { radiusTop: 4 }).cylinder([-2, 17, 0], 2, 2.6, 'water', { radiusTop: 3 }).carve([-6, 18, -4], [-5, 19, -3]);
    b.part('jug').box([4, 16, -2], [7, 20, 1], p.basin).box([5, 20, -1], [6, 22, 0], p.basin).box([4, 20, 0], [5, 22, 1], p.basin);
    b.part('towel').box([7, 8, -2], [8, 15, 2], 'cloth_blue').box([-4, 5, -3], [2, 7, 2], '#EDE7DA');
    b.anchor('wash', 'interact', [0, 0, 12], 180);
    return b.done();
  },
});

export const privy = defineModel({
  id: 'privy', name: 'Privy', category: 'furniture', tags: ['bathroom', 'toilet', 'medieval'],
  description: 'Medieval wooden toilet seat box with a lid; back against a wall.',
  params: { width: { type: 'number', default: 0.7, min: 0.6, max: 1.6, description: 'Width in metres' }, wood: woodParam() },
  presets: { stone: { description: 'Castle garderobe', params: { wood: 'castle_stone' } }, double: { description: 'Wide bench', params: { width: 1.3 } } },
  footprint: (p) => ({ width: p.width, depth: 0.6, height: 0.9 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Privy'), w = half(p.width), trim = shade(p.wood, 0.72), n = p.width > 1.1 ? 2 : 1;
    b.part('box').box([-w, 0, -6], [w, 8, 5], p.wood).box([-w, 8, -6], [w, 9, 6], flat(shade(p.wood, 1.1))).box([-w, 0, 4], [w, 1, 5], trim).box([-w, 9, -6], [w, vox(0.65), -5], trim);
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? 0 : Math.round((i - 0.5) * w);
      b.part('seat').cylinder([x, 8, 0], 1, 3.6, trim).cylinder([x, 5, 0], 4, 2.4, trim, { mode: 'carve' }).cylinder([x, 5, 0], 1, 2.4, '#1E1A18').part('lid').cylinder([x, 13, -5], 1, 3.6, p.wood, { axis: 'z' });
      b.anchor(`seat-${i + 1}`, 'seat', [x, 9, 0], 0);
    }
    return b.done();
  },
});
