import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import { clothParam, cushion, flat, GOLD, half, shade, VOXEL, woodParam } from '../helpers.js';

export const bed = defineModel({
  id: 'bed', name: 'Bed', category: 'furniture', tags: ['bedroom', 'sleep', 'rest'],
  description: 'Bed with headboard at -Z, pillows and a quilt. straw = poor hut or jail, simple = common home, noble = carved with gold, canopy = four-poster for lords.',
  params: {
    width: { type: 'number', default: 0.95, min: 0.8, max: 2, description: 'Width in metres: 0.95 single, 1.6 double' },
    length: { type: 'number', default: 2, min: 1.4, max: 2.3, description: 'Length in metres (z)' },
    style: { type: 'enum', default: 'simple', options: ['straw', 'simple', 'noble', 'canopy'], description: 'Wealth of the bed' },
    wood: woodParam(), quilt: { type: 'texture', default: 'quilt_red', description: 'Blanket: quilt_red, quilt_blue, quilt_green, quilt_patchwork or a cloth' },
  },
  presets: {
    double: { description: 'Double bed', params: { width: 1.6, quilt: 'quilt_blue' } },
    canopy: { description: 'Lord bed with curtains', params: { width: 1.8, length: 2.2, style: 'canopy', wood: 'polished_mahogany', quilt: 'cloth_purple' } },
    straw: { description: 'Straw pallet', params: { style: 'straw', wood: 'worn_wood', quilt: 'canvas' } },
    child: { description: 'Small bed for children', params: { width: 0.8, length: 1.5, wood: 'painted_white', quilt: 'quilt_patchwork' } },
  },
  footprint: (p) => ({ width: p.width, depth: p.length, height: p.style === 'canopy' ? 2.2 : p.style === 'straw' ? 0.45 : p.style === 'noble' ? 1.35 : 1 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Bed'), w = half(p.width), d = half(p.length), trim = shade(p.wood, 0.75), two = p.width >= 1.3;
    if (p.style === 'straw') {
      b.part('pallet').box([-w, 0, -d], [w, 2, d], trim).box([-w + 1, 2, -d + 1], [w - 1, 6, d - 1], 'hay');
      b.part('blanket').box([-w, 3, -2], [w, 7, d - 3], p.quilt).box([-w + 3, 6, -d + 2], [w - 3, 8, -d + 7], 'canvas');
      return b.anchor('sleep', 'bed', [0, 7, 0], 0).done();
    }
    const head = p.style === 'simple' ? 18 : 25, canopy = p.style === 'canopy';
    b.part('frame').box([-w, 3, -d], [w, 7, d], p.wood).box([-w, 3, -d], [w, 4, d], trim).carve([-w + 2, 3, -d + 2], [w - 2, 4, d - 2]);
    b.box([w - 2, 0, d - 2], [w, canopy ? 41 : 11, d], trim, { mirror: 'x' }).box([w - 2, 0, -d], [w, canopy ? 41 : head, -d + 2], trim, { mirror: 'x' });
    b.part('headboard').box([-w + 2, 7, -d], [w - 2, head - 1, -d + 1], p.wood).box([-w + 2, head - 2, -d], [w - 2, head - 1, -d + 2], trim).box([-w + 2, 7, d - 1], [w - 2, 10, d], p.wood);
    if (p.style !== 'simple') {
      b.extrude('z', [[-w + 2, head - 1], [w - 2, head - 1], [0, head + 2]], -d, -d + 1, trim).box([-w + 4, 12, -d + 1], [w - 4, head - 4, -d + 2], shade(p.wood, 1.2));
      if (!canopy) b.box([w - 2, head, -d], [w, head + 1, -d + 2], GOLD, { mirror: 'x' }).box([w - 2, 11, d - 2], [w, 12, d], GOLD, { mirror: 'x' });
    }
    b.part('mattress').box([-w + 1, 7, -d + 2], [w - 1, 10, d - 1], 'cloth_white');
    b.part('pillows');
    if (two) { cushion(b, [2 - w, 10, -d + 2], [-1, 12, -d + 8], '#F4F0E6'); cushion(b, [1, 10, -d + 2], [w - 2, 12, -d + 8], '#F4F0E6'); } else cushion(b, [-w + 2, 10, -d + 2], [w - 2, 12, -d + 8], '#F4F0E6');
    const z0 = -d + Math.round(d * 0.62);
    b.part('blanket').box([-w, 6, z0], [w, 11, d - 2], p.quilt).box([-w, 10, z0], [w, 11, z0 + 3], '#F4F0E6').box([-w + 1, 7, z0 + 3], [w - 1, 10, d - 2], 'cloth_white');
    if (canopy) {
      b.part('canopy').box([-w, 41, -d], [w, 43, d], p.quilt).box([-w, 40, -d], [w, 41, d], GOLD).carve([-w + 2, 40, -d + 2], [w - 2, 41, d - 2]);
      b.box([w - 1, 10, -d + 2], [w, 40, -d + 9], p.quilt, { mirror: 'x' }).box([w - 1, 12, d - 6], [w, 40, d - 2], p.quilt, { mirror: 'x' }).box([w - 1, 20, d - 6], [w, 21, d - 2], GOLD, { mirror: 'x' }).box([-w + 2, 24, -d], [w - 2, 40, -d + 1], p.quilt);
    }
    b.anchor('sleep', 'bed', [0, 11, 0], 0);
    return b.done();
  },
});

export const bunkBed = defineModel({
  id: 'bunk-bed', name: 'Bunk bed', category: 'furniture', tags: ['barracks', 'sleep', 'soldier', 'ship', 'children'],
  description: 'Two stacked beds with a ladder, for barracks, ships, inns and children rooms. Head at -Z.',
  params: { length: { type: 'number', default: 2, min: 1.6, max: 2.2, description: 'Length in metres (z)' }, wood: woodParam(), quilt: { type: 'texture', default: 'cloth_green', description: 'Blanket texture' } },
  presets: { barracks: { description: 'Worn army bunk', params: { wood: 'worn_wood', quilt: 'cloth_red' } }, kids: { description: 'Colourful bunk', params: { wood: 'painted_white', quilt: 'quilt_patchwork', length: 1.7 } } },
  footprint: (p) => ({ width: 1, depth: p.length, height: 1.9 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Bunk bed'), w = 9, d = half(p.length), trim = shade(p.wood, 0.75);
    b.part('posts').box([w - 2, 0, d - 2], [w, 37, d], trim, { mirror: 'xz' });
    for (const [i, y] of [4, 22].entries()) {
      b.part(i ? 'upper-bed' : 'lower-bed').box([-w, y, -d], [w, y + 3, d], p.wood, { mode: 'fill' }).box([-w + 1, y + 3, -d + 1], [w - 1, y + 5, d - 1], 'cloth_white', { mode: 'fill' });
      b.box([-w, y + 2, -d + 10], [w, y + 6, d - 2], p.quilt).box([-w + 2, y + 5, -d + 2], [w - 2, y + 7, -d + 7], '#F4F0E6');
      b.box([-w + 2, y + 3, -d], [w - 2, y + 9, -d + 1], p.wood).anchor(i ? 'upper' : 'lower', 'bed', [0, y + 6, 0], 0);
    }
    b.part('rail').box([-w, 31, -d + 2], [-w + 1, 33, d - 2], p.wood, { mirror: 'x' });
    b.part('ladder').box([w, 0, d - 10], [w + 1, 33, d - 9], trim).box([w, 0, d - 4], [w + 1, 33, d - 3], trim).box([w, 4, d - 9], [w + 1, 5, d - 4], p.wood, { repeat: { count: 5, step: [0, 5, 0] } });
    return b.done();
  },
});

export const cradle = defineModel({
  id: 'cradle', name: 'Cradle', category: 'furniture', tags: ['baby', 'children', 'bedroom'],
  description: 'Rocking baby cradle with a hood. A homely detail for family bedrooms.',
  params: { wood: woodParam('polished_pine'), quilt: { type: 'texture', default: 'cloth_blue', description: 'Blanket texture' } },
  presets: { white: { description: 'Painted white, patchwork quilt', params: { wood: 'painted_white', quilt: 'quilt_patchwork' } }, dark: { description: 'Dark wood, red blanket', params: { wood: 'polished_walnut', quilt: 'cloth_red' } } },
  footprint: () => ({ width: 0.6, depth: 0.95, height: 0.85 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Cradle'), trim = shade(p.wood, 0.72);
    for (const z of [-7, 6]) b.part('rockers').cells([[-6, 1, z], [-5, 0, z], [-4, 0, z], [-3, 0, z], [-2, 0, z], [-1, 0, z], [0, 0, z], [1, 0, z], [2, 0, z], [3, 0, z], [4, 0, z], [5, 1, z]], trim).box([3, 1, z], [4, 4, z + 1], trim, { mirror: 'x' });
    b.part('body').box([-5, 3, -9], [5, 11, 9], p.wood).carve([-4, 5, -8], [4, 11, 8]).box([-5, 10, -9], [5, 11, 9], trim, { mode: 'paint' });
    b.part('hood').box([-5, 11, -9], [5, 16, -8], p.wood).extrude('z', [[-5, 11], [5, 11], [5, 14], [2, 17], [-2, 17], [-5, 14]], -9, -4, p.wood).carve([-4, 8, -8], [4, 14, -4]).box([-2, 14, -8], [2, 16, -4], p.wood, { mode: 'carve' });
    b.part('bedding').box([-4, 5, -8], [4, 7, 8], 'cloth_white').box([-3, 7, -7], [3, 8, -4], '#F4F0E6').box([-4, 7, -3], [4, 9, 8], p.quilt);
    b.anchor('baby', 'bed', [0, 9, 0], 0);
    return b.done();
  },
});

export const coffin = defineModel({
  id: 'coffin', name: 'Coffin', category: 'furniture', tags: ['crypt', 'undead', 'vampire', 'dungeon', 'loot'],
  description: 'Coffin or stone sarcophagus for crypts and vampire lairs; closed, or open with the lid leaning aside.',
  params: { style: { type: 'enum', default: 'wood', options: ['wood', 'stone'], description: 'Wooden coffin or carved stone sarcophagus' }, open: { type: 'boolean', default: false, description: 'Lid moved aside showing the lining' }, wood: woodParam('polished_walnut'), lining: clothParam('cloth_red', 'Lining') },
  presets: { vampire: { description: 'Open, red lining', params: { open: true } }, sarcophagus: { description: 'Stone tomb', params: { style: 'stone' } } },
  footprint: (p) => ({ width: p.open ? 1.3 : 0.9, depth: 2.1, height: p.style === 'stone' ? 0.95 : 0.65 }),
  build(p) {
    const b = new BlueprintBuilder(VOXEL, 'Coffin'), stone = p.style === 'stone', h = stone ? 14 : 9, body = stone ? 'castle_stone' : p.wood, lid = stone ? flat('marble') : shade(p.wood, 1.15), trim = stone ? '#746F64' : GOLD;
    const shape: [number, number][] = stone ? [[-9, -20], [9, -20], [9, 20], [-9, 20]] : [[-5, -20], [5, -20], [9, -9], [6, 20], [-6, 20], [-9, -9]];
    const inner = shape.map(([x, z]): [number, number] => [x - Math.sign(x) * 2, z - Math.sign(z) * 2]);
    b.part('body').extrude('y', shape, 0, h, body);
    if (stone) b.box([-10, 0, -21], [10, 2, 21], 'dark_stone');
    if (p.open) b.part('lining').extrude('y', inner, 3, h, 'stone', { mode: 'carve' }).extrude('y', inner, 2, 4, p.lining).box([-4, 4, -17], [4, 5, -12], '#F4F0E6').part('lid').box([10, 0, -16], [12, stone ? 16 : 11, 18], lid).box([11, 5, -10], [13, 6, 12], trim);
    else {
      b.part('lid').extrude('y', shape, h, h + 2, lid).extrude('y', inner, h + 2, h + 3, lid);
      b.part('cross').box([-1, h + 3, -14], [1, h + 4, 8], trim).box([-4, h + 3, -9], [4, h + 4, -7], trim);
    }
    b.anchor('open', 'interact', [16, 0, 0], 270).anchor('rest', 'bed', [0, 4, 0], 0);
    return b.done();
  },
});
