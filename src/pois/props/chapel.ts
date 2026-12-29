import { defineModel } from '../../core/registry.js';
import { BlueprintBuilder } from './prop-builder.js';

export const chapelProp = defineModel({
  id: 'chapel', name: 'Chapel', category: 'building',
  description: 'Small countryside chapel with a bell gable over the door (+Z), stained glass and an altar inside. Use `church` for towns.',
  tags: ['church', 'religion', 'sanctuary', 'village', 'graveyard'],
  params: {
    width: { type: 'number', default: 6, min: 4.6, max: 9, description: 'Width of the nave in metres' },
    depth: { type: 'number', default: 8.5, min: 6, max: 13, description: 'Length of the nave in metres' },
    wall: { type: 'texture', default: 'plaster_white', description: 'Wall texture' },
    roof: { type: 'texture', default: 'slate_roof', description: 'Roof texture' },
    condition: { type: 'enum', default: 'new', options: ['new', 'worn', 'ruined'], description: 'ruined = roof fallen in' },
  },
  presets: { stone: { description: 'Grey stone chapel', params: { wall: 'stone_bricks', roof: 'wood_shingles' } }, ruined: { description: 'Roofless ruin', params: { condition: 'ruined', wall: 'mossy_stone_bricks' } } },
  footprint: (p) => ({ width: p.width + 1, depth: p.depth + 1.4, height: p.width * 0.65 + 6.6 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Chapel'), a = Math.floor(b.v(p.width) / 2), d = Math.floor(b.v(p.depth) / 2), h = 32, rise = Math.round(a * 1.25), ruined = p.condition === 'ruined', quoin = 'limestone';
    b.part('floor').box([-a, 0, -d], [a, 2, d], 'cobblestone').box([3 - a, 1, 3 - d], [a - 3, 2, d - 3], 'flagstone').box([-9, 0, d], [9, 1, d + 6], 'stone').box([-7, 1, d], [7, 2, d + 3], 'stone');
    b.part('walls').box([-a, 2, -d], [a, h, d], p.wall, { hollow: 3 }).carve([3 - a, h - 3, 3 - d], [a - 3, h, d - 3]).carve([3 - a, 2, 3 - d], [a - 3, 6, d - 3]).box([-a, 2, -d], [a, 7, d], 'cobblestone', { mode: 'paint' });
    b.part('quoins').box([a - 4, 2, d - 4], [a, h, d], quoin, { mode: 'paint', mirror: 'xz' });
    b.part('windows');
    const n = Math.max(1, Math.floor((2 * d - 16) / 24));
    for (let i = 0; i < n; i++) { const z = Math.round((i - (n - 1) / 2) * 24); b.box([a - 3, 11, z - 5], [a, 26, z + 5], quoin, { mirror: 'x', mode: 'paint' }).box([a - 3, 12, z - 3], [a - 1, 24, z + 3], ruined ? 'dark_stone' : 'stained_glass', { mirror: 'x' }).carve([a - 1, 12, z - 3], [a, 24, z + 3]).carve([-a, 12, z - 3], [1 - a, 24, z + 3]); }
    b.box([-4, 13, -d], [4, 27, 3 - d], ruined ? 'dark_stone' : 'stained_glass');
    b.part('roof');
    if (!ruined) b.roof('gable', [-a - 4, -d - 3], [a + 4, d + 3], h - 2, rise + 4, p.roof, { ridge: 'z', thickness: 3 });
    b.extrude('z', [[-a, h], [a, h], [0, h + rise]], -d, 3 - d, p.wall).extrude('z', [[-a, h], [a, h], [0, h + rise]], d - 3, d, p.wall);
    if (ruined) for (let z = 8 - d; z < d - 6; z += 12) { b.line([-a + 2, h, z], [-2, h + rise - 3, z], 1.1, 1.1, 'dark_oak_beam'); if (ctx.rng.chance(0.5)) b.line([a - 2, h, z], [2, h + rise - 3, z], 1.1, 1.1, 'dark_oak_beam'); }
    const top = h + rise;
    b.part('bell-gable').box([-9, h + Math.round(rise * 0.4), d - 4], [9, top + 14, d + 1], p.wall).carve([-4, top, d - 4], [4, top + 10, d + 1]).box([-11, top + 14, d - 5], [11, top + 16, d + 2], quoin).roof('gable', [-9, d - 5], [9, d + 2], top + 16, 7, p.roof, { ridge: 'z' }).box([-1, top + 22, d - 2], [1, top + 32, d], 'gold').box([-4, top + 27, d - 2], [4, top + 29, d], 'gold');
    if (!ruined) b.part('bell').cylinder([-0.5, top + 2, d - 2], 5, 3, 'bronze', { radiusTop: 1.5 }).box([-1, top + 7, d - 2], [1, top + 10, d - 1], 'dark_iron');
    b.part('door').box([-9, 2, d - 3], [9, 25, d + 1], quoin).carve([-6, 2, d - 4], [6, 22, d + 1]);
    if (!ruined) for (const [y0, y1, tex] of [[2, 22, 'dark_oak_boards'], [7, 8, 'dark_iron'], [17, 18, 'dark_iron']] as const) b.box([6, y0, d - 9], [7, y1, d - 3], tex, { mirror: 'x' });   // both leaves open
    b.part('rose-window').cylinder([-0.5, h + Math.round(rise * 0.12), d - 3], 4, 4.4, quoin, { axis: 'z' }).cylinder([-0.5, h + Math.round(rise * 0.12), d], 1, 3, ruined ? 'dark_stone' : 'stained_glass', { axis: 'z' });
    b.part('altar').box([-9, 2, 6 - d], [9, 11, 11 - d], 'marble').box([-3, 11, 6 - d], [3, 12, 11 - d], 'cloth_red').box([-2, 2, 11 - d], [2, 3, d - 4], 'carpet_red');
    b.part('pews'); for (let z = 20 - d; z < d - 12; z += 11) b.box([5, 2, z], [a - 5, 6, z + 3], 'oak_boards', { mirror: 'x' }).box([5, 6, z + 3], [a - 5, 11, z + 4], 'oak_boards', { mirror: 'x' });
    if (p.condition !== 'new') b.part('ivy').ellipsoid([-a, 10, 4], [5, 18, 18], 'hedge', { mode: 'paint', noise: 1 }).ellipsoid([a, 4, -d], [10, 20, 14], 'hedge', { mode: 'paint', noise: 1 });
    return b.anchor('door', 'door', [0, 2, d + 5], 0).anchor('altar', 'interact', [0, 2, 16 - d], 180).done();
  },
});
