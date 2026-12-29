import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import { colorParam, flag, MINI, outline, PALETTES, styleParam, tower } from './kit.js';

export const mapCastle = defineModel({
  id: 'map-castle', name: 'Map castle', category: 'worldmap',
  description: 'Miniature castle for a world map: square walls on a small mound, four round towers with cone roofs and a tall keep.',
  tags: ['miniature', 'map', 'castle', 'noble', 'stronghold'],
  params: { color: colorParam, style: styleParam },
  presets: { royal: { description: 'Light stone and red roofs', params: {} }, desert: { description: 'Sandstone', params: { style: 'desert', color: '#E0A526' } } },
  footprint: () => ({ width: 5.2, depth: 5.2, height: 4.8 }),
  build(p, { seed }) {
    const b = new BlueprintBuilder(MINI, 'Map castle'), S = PALETTES[p.style].stone, ground = p.style === 'desert' ? 'map_desert' : p.style === 'snow' ? 'map_snow' : 'map_plains';
    b.part('mound').extrude('y', outline(0, 0, 12, seed, 0.06, 12), 0, 1, ground).box([-10, 0, -10], [10, 2, 10], 'map_rock');
    b.part('walls').box([-9, 2, -9], [9, 7, 9], S).carve([-7, 3, -7], [7, 7, 7]).box([-7, 2, -7], [7, 3, 7], 'map_paving')
      .box([-7, 7, 8], [-6, 8, 9], S, { mirror: 'z', repeat: { count: 7, step: [2, 0, 0] } }).box([8, 7, -7], [9, 8, -6], S, { mirror: 'x', repeat: { count: 7, step: [0, 0, 2] } });
    b.part('towers'); tower(b, 9, 1, 9, 2, 10, S, p.color, { mirror: 'xz' });
    b.part('gate').box([-3, 2, 7], [3, 9, 11], S).carve([-1, 2, 7], [1, 6, 11]).box([-1, 2, 7], [1, 3, 11], 'map_paving').box([-1, 0, 11], [1, 1, 13], 'map_paving').box([-1, 1, 11], [1, 2, 12], 'map_paving').box([-1, 7, 11], [1, 8, 12], p.color);
    b.part('keep').box([-4, 3, -6], [4, 14, 1], S).box([-5, 13, -7], [5, 14, 2], S).roof('pyramid', [-4, -6], [4, 1], 14, 6, p.color).cells([[-2, 9, 0], [1, 9, 0], [-2, 6, 0], [1, 6, 0]], 'map_window');
    flag(b, 0, 19, -3, 4, p.color);
    b.anchor('gate', 'door', [0, 2, 12], 0);
    return b.done();
  },
});

export const mapFortress = defineModel({
  id: 'map-fortress', name: 'Map fortress', category: 'worldmap',
  description: 'Miniature military fortress for a world map: low, wide and dark, with thick stepped walls, square bastions and a flat keep with a beacon.',
  tags: ['miniature', 'map', 'fortress', 'military', 'stronghold'],
  params: { color: colorParam, stone: { type: 'texture', default: 'map_wall_dark', description: 'Wall texture' } },
  presets: { dark: { description: 'Dark stone', params: {} }, sand: { description: 'Desert fort', params: { stone: 'map_wall_sand', color: '#2F62B8' } } },
  footprint: () => ({ width: 6, depth: 6, height: 4 }),
  build(p) {
    const b = new BlueprintBuilder(MINI, 'Map fortress'), S = p.stone;
    b.part('base').box([-13, 0, -13], [13, 1, 13], 'map_rock').box([-12, 1, -12], [12, 2, 12], 'map_rock');
    b.part('walls').box([-11, 1, -11], [11, 6, 11], S).box([-10, 6, -10], [10, 7, 10], S).carve([-8, 2, -8], [8, 7, 8]).box([-8, 1, -8], [8, 2, 8], 'map_paving');
    b.part('bastions').box([8, 1, 8], [14, 8, 14], S, { mirror: 'xz' }).box([8, 8, 8], [10, 9, 10], S, { mirror: 'xz' }).box([12, 8, 8], [14, 9, 10], S, { mirror: 'xz' }).box([8, 8, 12], [10, 9, 14], S, { mirror: 'xz' }).box([12, 8, 12], [14, 9, 14], S, { mirror: 'xz' });
    b.part('gate').box([-4, 1, 9], [4, 9, 13], S).carve([-2, 2, 7], [2, 6, 13]).box([-2, 1, 9], [2, 2, 15], 'map_paving').box([-2, 2, 10], [2, 6, 11], 'map_iron').box([-4, 9, 12], [-3, 10, 13], S, { repeat: { count: 4, step: [2, 0, 0] } }).box([-1, 6, 13], [1, 9, 14], p.color);
    b.part('keep').box([-5, 2, -6], [5, 11, 4], S).box([-6, 11, -7], [6, 12, 5], S).box([-6, 12, 4], [-5, 13, 5], S, { repeat: { count: 6, step: [2, 0, 0] } }).box([-6, 12, -7], [-5, 13, -6], S, { repeat: { count: 6, step: [2, 0, 0] } }).box([-3, 12, -4], [3, 15, 2], S).cells([[-3, 8, 3], [2, 8, 3], [-3, 5, 3], [2, 5, 3]], 'map_window');
    b.part('beacon').box([-1, 15, -2], [1, 16, 0], 'map_iron').box([-1, 16, -2], [1, 18, 0], 'fire');
    b.part('banners'); flag(b, 10, 8, 10, 6, p.color, 3); flag(b, -11, 8, 10, 6, p.color, 3);
    b.anchor('gate', 'door', [0, 2, 15], 0);
    return b.done();
  },
});

export const mapTower = defineModel({
  id: 'map-tower', name: 'Map tower', category: 'worldmap',
  description: 'Miniature lonely tower for a world map: watchtower or wizard tower with a glowing top.',
  tags: ['miniature', 'map', 'tower', 'wizard', 'watchtower'],
  params: { color: colorParam, magic: { type: 'boolean', default: false, description: 'Wizard tower: tall cone roof and a glowing crystal' } },
  presets: { watch: { description: 'Watchtower with battlements', params: {} }, wizard: { description: 'Wizard tower', params: { magic: true, color: '#7A3FA0' } } },
  footprint: () => ({ width: 2.4, depth: 2.4, height: 4.6 }),
  build(p, { seed }) {
    const b = new BlueprintBuilder(MINI, 'Map tower'), S = 'map_wall_stone';
    b.part('rock').extrude('y', outline(0, 0, 5, seed, 0.14, 9), 0, 1, 'map_rock').extrude('y', outline(0, 0, 4, seed, 0.14, 9), 1, 2, 'map_mountain_light');
    b.part('tower').cylinder([0, 2, 0], 9, 2.4, S, { radiusTop: 2 }).cylinder([0, 11, 0], 3, 3.1, S);
    if (p.magic) b.part('roof').cylinder([0, 14, 0], 8, 3.7, p.color, { radiusTop: 0 }).part('crystal').cells([[0, 22, 0], [0, 23, 0]], 'magic_glow').cells([[0, 12, 3], [3, 12, 0], [-3, 12, 0]], 'magic_glow');
    else { b.part('roof').cells([[3, 14, 0], [-3, 14, 0], [0, 14, 3], [0, 14, -3], [2, 14, 2], [-2, 14, 2], [2, 14, -2], [-2, 14, -2]], S).box([-1, 14, -1], [1, 15, 1], 'fire'); flag(b, 0, 14, -2, 6, p.color, 3); }
    b.part('door').box([0, 2, 2], [1, 4, 3], 'map_window').cells([[0, 7, 2]], 'map_window');
    return b.done();
  },
});
