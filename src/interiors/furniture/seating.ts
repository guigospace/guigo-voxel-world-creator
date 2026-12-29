import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import { clothParam, cushion, flat, GOLD, half, legs, shade, vox, VOXEL, woodParam } from '../helpers.js';

export const chair = defineModel({
  id: 'chair', name: 'Chair', category: 'furniture', tags: ['seat', 'dining', 'wood'],
  description: 'Dining chair with a backrest at -Z. Use rustic in farms and taverns, noble with a cushion in rich homes.',
  params: {
    style: { type: 'enum', default: 'simple', options: ['rustic', 'simple', 'noble'], description: 'rustic = plank back, simple = slats, noble = tall upholstered back' },
    wood: woodParam(), cloth: clothParam('cloth_red', 'Cushion (noble style)'),
  },
  presets: {
    tavern: { description: 'Sturdy rustic chair', params: { style: 'rustic', wood: 'worn_wood' } },
    noble: { description: 'Upholstered dark chair', params: { style: 'noble', wood: 'polished_walnut' } },
  },
  footprint: () => ({ width: 0.5, depth: 0.5, height: 1.1 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Chair'), trim = shade(p.wood, 0.75), top = p.style === 'noble' ? 21 : 18;
    b.part('legs').box([3, 0, 4], [4, 8, 5], trim, { mirror: 'x' }).box([3, 0, -5], [4, top, -4], trim, { mirror: 'x' }).box([3, 3, -4], [4, 4, 4], trim, { mirror: 'x' });
    b.part('seat').box([-4, 8, -5], [4, 9, 5], flat(p.wood));
    b.part('back');
    if (p.style === 'rustic') b.box([-3, 12, -5], [3, 17, -4], p.wood);
    else if (p.style === 'simple') b.box([-3, 16, -5], [3, 18, -4], p.wood).box([-3, 10, -5], [3, 11, -4], p.wood).box([1, 11, -5], [2, 16, -4], p.wood, { mirror: 'x' });
    else {
      b.box([-3, 11, -5], [3, 20, -4], p.cloth).box([-3, 20, -5], [3, 21, -4], trim).box([-1, 21, -5], [1, 22, -4], GOLD);
      b.part('cushion').box([-3, 9, -4], [3, 10, 4], p.cloth);
    }
    b.anchor('seat', 'seat', [0, 9, 0], 0);
    return b.done();
  },
});

export const stool = defineModel({
  id: 'stool', name: 'Stool', category: 'furniture', tags: ['seat', 'tavern', 'wood'],
  description: 'Small round stool for bars, workshops, kitchens and milking. Use height 0.7 beside a bar counter.',
  params: {
    height: { type: 'number', default: 0.45, min: 0.3, max: 0.8, description: 'Seat height in metres' },
    wood: woodParam(),
    cushion: { type: 'boolean', default: false, description: 'Adds a soft cushion' }, cloth: clothParam('cloth_red', 'Cushion'),
  },
  presets: { bar: { description: 'Tall bar stool', params: { height: 0.7 } }, padded: { description: 'With a cushion', params: { cushion: true, wood: 'polished_walnut' } } },
  footprint: (p) => ({ width: 0.45, depth: 0.45, height: p.height + 0.1 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Stool'), h = vox(p.height), trim = shade(p.wood, 0.75);
    b.part('legs').box([2, 0, 2], [3, h - 1, 3], trim).box([-2, 0, 2], [-1, h - 1, 3], trim).box([2, 0, -2], [3, h - 1, -1], trim).box([-2, 0, -2], [-1, h - 1, -1], trim);
    b.box([-1, Math.floor(h / 3), 2], [2, Math.floor(h / 3) + 1, 3], trim).box([-1, Math.floor(h / 3), -2], [2, Math.floor(h / 3) + 1, -1], trim);
    b.part('seat').cylinder([0, h - 1, 0], 1, 4, flat(p.wood));
    if (p.cushion) b.part('cushion').cylinder([0, h, 0], 1, 3.2, p.cloth);
    b.anchor('seat', 'seat', [0, h, 0], 0);
    return b.done();
  },
});

export const benchSeat = defineModel({
  id: 'bench-seat', name: 'Indoor bench', category: 'furniture', tags: ['seat', 'tavern', 'hall', 'wood'],
  description: 'Long backless bench for tavern tables, great halls and barracks. For outdoor benches use "bench".',
  params: { width: { type: 'number', default: 1.6, min: 0.8, max: 4, description: 'Length in metres (x)' }, wood: woodParam() },
  presets: { hall: { description: 'Long dark hall bench', params: { width: 2.4, wood: 'polished_walnut' } }, short: { description: 'For two people', params: { width: 1 } } },
  footprint: (p) => ({ width: p.width, depth: 0.4, height: 0.45 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Indoor bench'), w = half(p.width), trim = shade(p.wood, 0.72);
    b.part('legs').box([w - 5, 0, -3], [w - 3, 7, 3], trim, { mirror: 'x' }).box([-w + 5, 3, -1], [w - 5, 5, 1], trim);
    if (w > 24) b.box([-1, 0, -3], [1, 7, 3], trim);
    b.part('seat').box([-w, 7, -4], [w, 9, 4], flat(p.wood));
    const n = Math.max(1, Math.floor((2 * w) / 12));
    for (let i = 0; i < n; i++) b.anchor(`seat-${i + 1}`, 'seat', [Math.round(((i + 0.5) / n - 0.5) * 2 * w), 9, 0], 0);
    return b.done();
  },
});

/** Shared body of the sofa and the armchair. */
function upholstered(name: string, width: number, seats: number, cloth: Parameters<typeof shade>[0], wood: Parameters<typeof shade>[0], pillow: Parameters<typeof shade>[0] | null) {
  const b = new BlueprintBuilder(VOXEL, name), w = half(width), d = 9, dark = shade(cloth, 0.82);
  b.part('feet'); legs(b, w - 1, d - 1, 2, shade(wood, 0.8), 2);
  b.part('base').box([-w, 2, -d], [w, 6, d - 1], dark);
  b.part('back').box([-w + 1, 6, -d], [w - 1, 17, -d + 4], cloth).box([-w + 2, 17, -d], [w - 2, 18, -d + 3], cloth).box([-w + 3, 18, -d], [w - 3, 19, -d + 2], wood);
  b.part('arms').box([w - 3, 6, -d], [w, 12, d - 1], cloth, { mirror: 'x' }).box([w - 3, 12, -d + 3], [w, 13, d - 2], wood, { mirror: 'x' });
  const inner = 2 * (w - 3), each = inner / seats;
  b.part('cushions');
  for (let i = 0; i < seats; i++) {
    const x0 = Math.round(-w + 3 + i * each), x1 = Math.round(-w + 3 + (i + 1) * each);
    cushion(b, [x0, 6, -d + 4], [x1, 9, d], shade(cloth, i % 2 ? 1.12 : 1.18));
    b.anchor(`seat-${i + 1}`, 'seat', [Math.round((x0 + x1) / 2), 9, 0], 0);
  }
  if (pillow) b.part('pillows').box([w - 8, 9, -d + 4], [w - 3, 14, -d + 6], pillow, seats > 1 ? { mirror: 'x' } : {});
  return b.done();
}
export const sofa = defineModel({
  id: 'sofa', name: 'Sofa', category: 'furniture', tags: ['seat', 'living-room', 'soft'],
  description: 'Upholstered sofa with cushions and pillows for living rooms and noble halls; back to a wall or facing a fireplace.',
  params: {
    width: { type: 'number', default: 1.9, min: 1.3, max: 3, description: 'Length in metres (x)' },
    cloth: clothParam('cloth_green', 'Upholstery'), pillow: clothParam('cloth_yellow', 'Pillows'), wood: woodParam('polished_walnut'),
  },
  presets: { royal: { description: 'Purple with gold pillows', params: { cloth: 'cloth_purple', wood: 'gold' } }, leather: { description: 'Leather study sofa', params: { cloth: 'leather', pillow: 'cloth_red' } } },
  footprint: (p) => ({ width: p.width, depth: 0.9, height: 0.95 }),
  build: (p) => upholstered('Sofa', p.width, Math.max(2, Math.round((p.width - 0.3) / 0.65)), p.cloth, p.wood, p.pillow),
});
export const armchair = defineModel({
  id: 'armchair', name: 'Armchair', category: 'furniture', tags: ['seat', 'living-room', 'soft', 'reading'],
  description: 'Comfortable single armchair for a fireplace corner, study or library.',
  params: { cloth: clothParam('cloth_green', 'Upholstery'), wood: woodParam('polished_walnut') },
  presets: { leather: { description: 'Leather reading chair', params: { cloth: 'leather' } }, red: { description: 'Red velvet', params: { cloth: 'cloth_red' } } },
  footprint: () => ({ width: 0.9, depth: 0.9, height: 0.95 }),
  build: (p) => upholstered('Armchair', 0.9, 1, p.cloth, p.wood, null),
});

export const throne = defineModel({
  id: 'throne', name: 'Throne', category: 'furniture', tags: ['seat', 'royal', 'castle', 'boss'],
  description: 'Monumental throne on its own stepped dais; the focal piece of a throne room or a boss arena.',
  params: {
    style: { type: 'enum', default: 'royal', options: ['royal', 'stone', 'bone'], description: 'royal = gold and cloth, stone = ancient king, bone = dark lord' },
    height: { type: 'number', default: 2.2, min: 1.6, max: 3.4, description: 'Height of the backrest above the dais in metres' },
    cloth: clothParam('cloth_red', 'Cushion and back'),
    dais: { type: 'boolean', default: true, description: 'Stepped stone platform under the throne' },
  },
  presets: {
    ancient: { description: 'Mossless stone seat of a forgotten king', params: { style: 'stone', cloth: 'cloth_blue' } },
    dark: { description: 'Bone throne for a villain', params: { style: 'bone', cloth: 'cloth_black', height: 2.8 } },
  },
  footprint: (p) => ({ width: p.dais ? 2 : 1.1, depth: p.dais ? 1.8 : 1, height: p.height + (p.dais ? 0.6 : 0.3) }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Throne'), y = p.dais ? 6 : 0, h = vox(p.height), back = p.dais ? -16 : -9;
    const [body, trim, gem] = p.style === 'royal' ? ['polished_mahogany', GOLD, '#4FA3E0'] : p.style === 'stone' ? ['stone', '#6C7077', '#58C06B'] : ['bone', '#B5AB90', '#D8433B'];
    if (p.dais) b.part('dais').box([-20, 0, -18], [20, 3, 18], 'dark_stone').box([-16, 3, -18], [16, 6, 12], 'stone').box([-5, 3, 12], [5, 4, 18], p.cloth).box([-5, 3, 12], [5, 7, 13], p.cloth).box([-5, 6, 4], [5, 7, 12], p.cloth);
    b.part('seat').box([-10, y, back], [10, y + 7, back + 16], body).box([-8, y + 7, back + 4], [8, y + 9, back + 16], p.cloth).box([-10, y + 6, back + 15], [10, y + 7, back + 17], trim);
    b.part('arms').box([8, y + 7, back + 3], [11, y + 14, back + 5], body, { mirror: 'x' }).box([8, y + 13, back + 3], [11, y + 15, back + 16], trim, { mirror: 'x' }).box([8, y + 7, back + 14], [11, y + 13, back + 16], body, { mirror: 'x' });
    b.part('back').box([-10, y + 7, back], [10, y + h - 6, back + 3], body).box([-7, y + 10, back + 2], [7, y + h - 8, back + 4], p.cloth);
    b.box([9, y, back], [11, y + h - 3, back + 4], trim, { mirror: 'x' });
    b.extrude('z', [[-10, y + h - 6], [10, y + h - 6], [4, y + h - 1], [0, y + h + 2], [-4, y + h - 1]], back, back + 3, trim);
    b.box([-1, y + h - 5, back + 3], [1, y + h - 3, back + 4], gem, { glow: true });
    if (p.style === 'bone') b.part('spikes').line([10, y + h - 3, back + 1], [15, y + h + 3, back + 1], 1.2, 0.5, 'bone', { mirror: 'x' }).line([5, y + h - 2, back + 1], [7, y + h + 5, back + 1], 1, 0.5, 'bone', { mirror: 'x' });
    else b.part('finials').box([9, y + h - 3, back + 1], [11, y + h - 1, back + 3], gem, { mirror: 'x', glow: true });
    b.anchor('seat', 'seat', [0, y + 9, back + 10], 0).anchor('audience', 'interact', [0, 0, p.dais ? 24 : 14], 180);
    return b.done();
  },
});

export const pew = defineModel({
  id: 'pew', name: 'Church pew', category: 'furniture', tags: ['seat', 'church', 'chapel', 'wood'],
  description: 'Church bench with a high back and end panels; repeat it in rows on both sides of an aisle, facing the altar.',
  params: { width: { type: 'number', default: 2, min: 0.9, max: 5, description: 'Length in metres (x)' }, wood: woodParam('polished_walnut') },
  presets: { short: { description: 'Chapel size', params: { width: 1.4 } }, old: { description: 'Worn wood', params: { wood: 'worn_wood' } } },
  footprint: (p) => ({ width: p.width, depth: 0.6, height: 1 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Church pew'), w = half(p.width), trim = shade(p.wood, 0.78);
    b.part('ends').box([w - 2, 0, -6], [w, 13, 5], trim, { mirror: 'x' }).box([w - 2, 13, -6], [w, 20, -2], trim, { mirror: 'x' }).box([w - 2, 13, -2], [w, 14, 4], p.wood, { mirror: 'x' });
    b.part('seat').box([-w + 2, 7, -5], [w - 2, 9, 4], flat(p.wood)).box([-w + 2, 0, -1], [w - 2, 7, 0], trim);
    b.part('back').box([-w + 2, 9, -6], [w - 2, 18, -5], p.wood).box([-w + 2, 18, -6], [w - 2, 19, -4], trim);
    const n = Math.max(1, Math.floor(p.width / 0.6));
    for (let i = 0; i < n; i++) b.anchor(`seat-${i + 1}`, 'seat', [Math.round(((i + 0.5) / n - 0.5) * 2 * w), 9, 0], 0);
    return b.done();
  },
});
