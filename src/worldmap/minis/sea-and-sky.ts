import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import type { Vec3 } from '../../core/types.js';
import { colorParam, MINI } from './kit.js';

export const mapShip = defineModel({
  id: 'map-ship', name: 'Map ship', category: 'worldmap',
  description: 'Miniature sailing ship for the sea of a world map. The bow points to +Z; base on the water surface.',
  tags: ['miniature', 'map', 'ship', 'sea', 'trade'],
  params: { color: { ...colorParam, description: 'Colour of the flag and of the stripes on the sails' } },
  footprint: () => ({ width: 1.8, depth: 3.6, height: 3 }),
  build(p) {
    const b = new BlueprintBuilder(MINI, 'Map ship');
    b.part('hull').box([-2, 0, -6], [2, 1, 5], 'map_timber').box([-3, 1, -7], [3, 3, 5], 'map_timber').box([-2, 1, 5], [2, 3, 7], 'map_timber').box([-1, 2, 7], [1, 3, 9], 'map_timber')
      .box([-2, 2, -6], [2, 3, 5], 'map_field_gold').box([-3, 3, -7], [3, 5, -4], 'map_timber').box([-2, 4, -6], [2, 5, -4], 'map_field_gold');
    b.part('masts').box([0, 3, 0], [1, 14, 1], 'map_window').box([0, 5, -5], [1, 11, -4], 'map_window');
    b.part('sails').box([-3, 5, 1], [4, 9, 2], 'map_house').box([-2, 9, 1], [3, 12, 2], 'map_house').box([-3, 7, 1], [4, 8, 2], p.color).box([-2, 7, -4], [3, 10, -3], 'map_house');
    b.part('flag').box([1, 13, 0], [4, 14, 1], p.color);
    return b.done();
  },
});
export const mapMonster = defineModel({
  id: 'map-monster', name: 'Map sea serpent', category: 'worldmap',
  description: 'Miniature sea serpent rising from the water in loops, as on old maps. Base on the water surface, head towards +X.',
  tags: ['miniature', 'map', 'monster', 'serpent', 'sea', 'danger'],
  params: { skin: { type: 'texture', default: 'map_serpent', description: 'Skin texture' } },
  presets: { green: { description: 'Green serpent', params: {} }, red: { description: 'Red serpent', params: { skin: '#B8463C' } } },
  footprint: () => ({ width: 5.2, depth: 1.8, height: 3 }),
  build(p) {
    const b = new BlueprintBuilder(MINI, 'Map sea serpent'), S = p.skin, arch = (x: number, w: number, h: number): Vec3[] => Array.from({ length: 7 }, (_, i): Vec3 => [Math.round(x + (w * i) / 6), Math.round(Math.sin((i / 6) * Math.PI) * h), 0]);
    b.part('tail').curve([[-11, 0, 0], [-11, 3, 0], [-12, 5, 1]], 0.9, 0.5, S).box([-13, 5, 0], [-11, 7, 3], '#D9A24A');
    b.part('body').curve(arch(-8, 6, 5), 1.3, 1.6, S).curve(arch(0, 6, 6), 1.7, 1.7, S);
    b.part('neck').curve([[8, 0, 0], [9, 4, 0], [8, 7, 0], [8, 10, 0]], 1.8, 1.5, S);
    b.part('head').box([7, 10, -2], [11, 13, 3], S).box([11, 10, -1], [13, 12, 2], S).box([11, 10, -1], [13, 11, 2], 'map_belly').cells([[10, 12, 3], [10, 12, -3]], 'map_field_gold').cells([[7, 13, -1], [6, 14, -1], [7, 13, 1], [6, 14, 1]], '#D9A24A');
    b.part('fins').cells([[-5, 7, 0], [-6, 6, 0], [-4, 6, 0], [3, 8, 0], [2, 8, 0], [4, 8, 0], [6, 9, 0], [6, 7, 0]], '#D9A24A');
    b.part('foam');
    for (const x of [-11, -8, -2, 0, 6, 8]) b.box([x - 2, 0, -2], [x + 3, 1, 3], 'map_foam', { mode: 'fill' });
    return b.done();
  },
});
export const mapCloud = defineModel({
  id: 'map-cloud', name: 'Map cloud', category: 'worldmap',
  description: 'Small puffy cloud to float over a world map.',
  tags: ['miniature', 'map', 'cloud', 'sky', 'weather'],
  params: { width: { type: 'number', default: 5, min: 2, max: 10, description: 'Width in metres' }, storm: { type: 'boolean', default: false, description: 'Dark rain cloud' } },
  presets: { white: { description: 'White', params: {} }, storm: { description: 'Dark', params: { storm: true } } },
  footprint: (p) => ({ width: p.width, depth: p.width * 0.6, height: p.width * 0.35 }),
  build(p, { rng }) {
    const v = 0.25, b = new BlueprintBuilder(v, 'Map cloud'), W = p.width / 2 / v, tex = p.storm ? 'map_mountain_dark' : 'map_cloud';
    b.part('puffs');
    for (const [x, r] of [[0, 0.42], [-0.45, 0.3], [0.42, 0.34], [-0.72, 0.18], [0.75, 0.17]] as const) {
      const h = Math.max(2, Math.round(W * r * 1.1)), z = Math.round(rng.range(-0.08, 0.08) * W) + 0;
      b.ellipsoid([Math.round(x * W), Math.round(h * 0.45), z], [W * r, h * 0.62, W * r * 0.9], tex);
    }
    b.carve([-Math.ceil(W) - 1, -9, -Math.ceil(W) - 1], [Math.ceil(W) + 1, 0, Math.ceil(W) + 1]);
    return b.done();
  },
});
export const mapCompass = defineModel({
  id: 'map-compass', name: 'Map compass rose', category: 'worldmap',
  description: 'Flat compass rose that lies on the sea of a world map. The red point shows the north (-Z).',
  tags: ['miniature', 'map', 'compass', 'rose', 'north'],
  params: { width: { type: 'number', default: 6, min: 3, max: 12, description: 'Width in metres' } },
  footprint: (p) => ({ width: p.width, depth: p.width, height: 0.4 }),
  build(p) {
    const v = 0.1, b = new BlueprintBuilder(v, 'Map compass rose'), R = Math.round(p.width / 2 / v), k = Math.round(R * 0.16), d = Math.round(R * 0.6);
    b.part('ring').cylinder([0, 0, 0], 1, R * 0.62, 'map_gold', { hollow: 2 });
    b.part('minor').extrude('y', [[-d, -d], [k, 0], [d, d], [0, k]], 0, 2, 'map_wall_stone').extrude('y', [[d, -d], [0, -k], [-d, d], [0, k]], 0, 2, 'map_wall_stone').extrude('y', [[-d, -d], [0, -k], [d, d], [-k, 0]], 0, 2, 'map_wall_stone').extrude('y', [[d, -d], [k, 0], [-d, d], [-k, 0]], 0, 2, 'map_wall_stone');
    // each point is half light and half dark, as if it were folded
    const point = (sx: number, sz: number, light: string, dark: string): void => {
      const tip: [number, number] = [sx * R, sz * R], side: [number, number] = [sx ? 0 : k, sz ? 0 : k];
      b.extrude('y', [[0, 0], tip, [sx * k + side[0], sz * k + side[1]]], 0, 3, light).extrude('y', [[0, 0], tip, [sx * k - side[0], sz * k - side[1]]], 0, 3, dark);
    };
    b.part('points'); point(0, 1, 'map_house', 'map_iron'); point(1, 0, 'map_house', 'map_iron'); point(-1, 0, 'map_house', 'map_iron');
    b.part('north'); point(0, -1, '#D9503C', '#A8362A');
    b.part('centre').cylinder([0, 0, 0], 4, 2, 'map_gold');
    return b.done();
  },
});
