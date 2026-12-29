import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import { colorParam, crenels, flag, house, lots, MINI, octagon, overlaps, PALETTES, styleParam, tower, type MiniStyle } from './kit.js';

const stylePresets = {
  temperate: { description: 'Plaster and red roofs', params: { style: 'temperate' as MiniStyle } },
  desert: { description: 'Sandstone with flat roofs', params: { style: 'desert' as MiniStyle, color: '#2F62B8' } },
  snow: { description: 'Timber and snowy roofs', params: { style: 'snow' as MiniStyle, color: '#7A3FA0' } },
};

export const mapCity = defineModel({
  id: 'map-city', name: 'Map city', category: 'worldmap',
  description: 'Miniature walled city for a world map: ring wall with towers, gate at the front, crowded roofs and a tall keep in the middle.',
  tags: ['miniature', 'map', 'city', 'capital', 'walls'],
  params: { color: colorParam, style: styleParam },
  presets: stylePresets,
  footprint: () => ({ width: 7.6, depth: 7.6, height: 5.4 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(MINI, 'Map city'), P = PALETTES[p.style], R = 17, flat = p.style === 'desert';
    b.part('walls').extrude('y', octagon(R), 0, 5, P.stone).op({ op: 'extrude', axis: 'y', points: octagon(R - 2), start: 0, end: 5, mode: 'carve' }).cells(crenels(R, 5), P.stone);
    b.part('ground').extrude('y', octagon(R - 2), 0, 1, P.ground);
    const c = Math.round(R * 0.45);
    b.part('towers');
    tower(b, c, 0, R - 2, 2, 7, P.stone, p.color, { mirror: 'xz' });
    tower(b, R - 2, 0, c, 2, 7, P.stone, p.color, { mirror: 'xz' });
    b.part('gate').box([-4, 0, R - 3], [4, 8, R + 1], P.stone).carve([-2, 1, R - 3], [2, 5, R + 1]).box([-2, 0, R - 3], [2, 1, R + 1], P.ground)
      .cells([[-4, 8, R], [-2, 8, R], [1, 8, R], [3, 8, R]], P.stone).box([-1, 5, R + 1], [1, 7, R + 2], p.color);
    b.part('keep').box([-5, 0, -7], [5, 3, 2], P.stone).box([-3, 3, -5], [3, 13, 0], P.stone).roof('pyramid', [-4, -6], [4, 1], 13, 6, p.color)
      .box([-1, 9, 0], [1, 11, 1], 'map_window').box([-1, 0, 2], [1, 3, 3], 'map_window');
    tower(b, 5, 3, -6, 1, 5, P.stone, p.color, { mirror: 'x' });
    flag(b, 0, 19, -3, 4, p.color);
    b.part('houses');
    const busy: [number, number, number, number][] = [[-6, -8, 6, 3], [-2, 3, 2, R]];
    for (const l of lots(rng, R - 2, 44, (x0, z0, x1, z1) => busy.some((o) => overlaps([x0, z0, x1, z1], o)), 1, 3, 5))
      house(b, l.x, 1, l.z, l.w, l.d, rng.int(2, 4), P.wall, rng.chance(0.25) ? p.color : rng.pick(P.roofs), flat);
    b.anchor('gate', 'door', [0, 1, R + 2], 0);
    return b.done();
  },
});

export const mapTown = defineModel({
  id: 'map-town', name: 'Map town', category: 'worldmap',
  description: 'Miniature town for a world map: a cluster of houses around a small square with a church tower, without walls.',
  tags: ['miniature', 'map', 'town', 'settlement'],
  params: { color: colorParam, style: styleParam },
  presets: stylePresets,
  footprint: () => ({ width: 5.4, depth: 5.4, height: 3.4 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(MINI, 'Map town'), P = PALETTES[p.style], flat = p.style === 'desert';
    b.part('ground').box([-1, 0, 2], [1, 1, 13], P.ground).box([-4, 0, -2], [4, 1, 4], P.ground);
    b.part('church').box([-3, 0, -8], [2, 5, -2], P.wall).roof('gable', [-3, -8], [2, -2], 5, 3, p.color, { ridge: 'z', gableTex: P.wall })
      .box([2, 0, -5], [5, 9, -2], P.stone).roof('pyramid', [2, -5], [5, -2], 9, 5, p.color).cells([[3, 7, -2], [0, 2, -2], [0, 1, -2], [0, 0, -2]], 'map_window');
    b.part('houses');
    const busy: [number, number, number, number][] = [[-4, -9, 6, 4], [-2, 2, 2, 14]];
    for (const l of lots(rng, 13, 18, (x0, z0, x1, z1) => busy.some((o) => overlaps([x0, z0, x1, z1], o)), 1, 3, 5))
      house(b, l.x, 0, l.z, l.w, l.d, rng.int(2, 3), P.wall, rng.chance(0.3) ? p.color : rng.pick(P.roofs), flat);
    b.part('banner'); flag(b, 0, 1, 1, 5, p.color, 2);
    b.anchor('entrance', 'door', [0, 1, 13], 0);
    return b.done();
  },
});

export const mapVillage = defineModel({
  id: 'map-village', name: 'Map village', category: 'worldmap',
  description: 'Miniature village for a world map: a few cottages, a crop patch and a well.',
  tags: ['miniature', 'map', 'village', 'settlement'],
  params: { color: colorParam, style: styleParam },
  presets: stylePresets,
  footprint: () => ({ width: 4, depth: 4, height: 1.6 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(MINI, 'Map village'), P = PALETTES[p.style], flat = p.style === 'desert';
    b.part('ground').box([-1, 0, -2], [1, 1, 10], P.ground).box([-3, 0, -2], [3, 1, 2], P.ground);
    b.part('field').box([4, 0, 4], [9, 1, 5], 'map_field_gold', { repeat: { count: 2, step: [0, 0, 2] } }).box([4, 0, 5], [9, 1, 6], 'map_soil');
    b.part('well').box([-1, 1, -1], [1, 2, 1], 'map_wall_stone').box([-1, 3, -1], [1, 4, 1], p.color).box([-1, 2, 0], [0, 3, 1], 'map_timber');
    b.part('houses');
    const busy: [number, number, number, number][] = [[-3, -2, 3, 3], [-2, 0, 2, 11], [4, 4, 9, 7]];
    lots(rng, 10, 6, (x0, z0, x1, z1) => busy.some((o) => overlaps([x0, z0, x1, z1], o)), 1).forEach((l, i) =>
      house(b, l.x, 0, l.z, l.w, l.d, 2, P.wall, i === 0 ? p.color : rng.pick(P.roofs), flat));
    b.anchor('entrance', 'door', [0, 1, 10], 0);
    return b.done();
  },
});

export const mapPort = defineModel({
  id: 'map-port', name: 'Map port', category: 'worldmap',
  description: 'Miniature harbour for a world map. Put its centre on the shoreline at sea level: the quay is behind and the pier goes out to +Z over the water.',
  tags: ['miniature', 'map', 'port', 'harbour', 'dock', 'coast'],
  params: { color: colorParam, style: styleParam },
  presets: stylePresets,
  footprint: () => ({ width: 4.8, depth: 5, height: 3.4 }),
  build(p) {
    const b = new BlueprintBuilder(MINI, 'Map port'), P = PALETTES[p.style], flat = p.style === 'desert', q = 3;
    b.part('quay').box([-11, 0, -11], [11, q, 0], P.stone).box([-10, q - 1, -10], [10, q, 0], P.ground);
    b.part('pier').box([-2, q - 1, 0], [2, q, 11], 'map_timber').box([-6, q - 1, 7], [6, q, 10], 'map_timber').box([-2, 0, 3], [-1, q + 1, 4], 'map_window', { mirror: 'x', repeat: { count: 2, step: [0, 0, 5] } }).box([-6, 0, 7], [-5, q + 1, 8], 'map_window', { mirror: 'x' });
    b.part('houses');
    house(b, -10, q, -9, 7, 5, 3, P.wall, p.color, flat); house(b, -1, q, -10, 5, 4, 2, P.wall, P.roofs[0]!, flat);
    b.part('beacon'); b.box([6, q, -9], [10, q + 7, -5], P.stone).box([7, q + 7, -8], [9, q + 9, -6], 'lamp_light').roof('pyramid', [6, -9], [10, -5], q + 9, 3, p.color);
    b.part('crane').box([5, q, -3], [6, q + 5, -2], 'map_timber').box([5, q + 4, -2], [6, q + 5, 3], 'map_timber').box([5, q + 1, 2], [6, q + 4, 3], 'map_window');
    b.part('goods').box([-7, q, -3], [-5, q + 2, -1], 'map_timber').box([-4, q, -3], [-3, q + 1, -2], 'map_field_gold');
    b.part('boat').box([-9, 0, 2], [-6, 1, 9], 'map_timber').box([-8, 1, 1], [-7, 2, 10], 'map_timber').box([-8, 1, 5], [-7, 8, 6], 'map_window').box([-9, 3, 5], [-6, 7, 6], 'map_house');
    b.anchor('pier', 'interact', [0, q, 10], 0);
    return b.done();
  },
});
