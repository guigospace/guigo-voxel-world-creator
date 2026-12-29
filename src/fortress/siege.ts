import { BlueprintBuilder } from '../core/builder.js';
import { defineModel } from '../core/registry.js';
import { finish } from './parts.js';
import type { TextureRef } from '../core/types.js';

/** Spoked wheel in the YZ plane, mirrored to the other side. */
function wheel(b: BlueprintBuilder, x: number, z: number, r: number, wood: TextureRef): void {
  b.cylinder([x, r, z], 3, r, wood, { axis: 'x', hollow: 3, mirror: 'x' });
  b.box([x, 1, z - 1], [x + 2, 2 * r, z + 1], wood, { mirror: 'x' }).box([x, r - 1, z - r + 1], [x + 2, r + 1, z + r], wood, { mirror: 'x' });
  b.cylinder([x - 1, r, z], 5, 2.5, 'dark_iron', { axis: 'x', mirror: 'x' });
}

export const ballista = defineModel({
  id: 'ballista', name: 'Ballista', category: 'fortress',
  description: 'Giant crossbow on a turning post (for walls and tower tops) or on a wheeled carriage, loaded with an iron bolt. Shoots towards +Z.',
  tags: ['siege', 'weapon', 'defense', 'crossbow', 'military'],
  params: {
    base: { type: 'enum', default: 'post', options: ['post', 'wheels'], description: 'Fixed post or wheeled carriage' },
    loaded: { type: 'boolean', default: true, description: 'Drawn string with a bolt' },
    wood: { type: 'texture', default: 'oak_beam', description: 'Main wood' },
  },
  presets: { wall: { description: 'On a post', params: {} }, field: { description: 'Wheeled', params: { base: 'wheels', wood: 'dark_oak_beam' } } },
  footprint: () => ({ width: 2.8, depth: 2.8, height: 1.8 }),
  build(p) {
    const b = new BlueprintBuilder(0.05, 'Ballista'), y = p.base === 'wheels' ? 21 : 20, w = p.wood;
    if (p.base === 'wheels') { b.part('carriage').box([-9, 10, -20], [9, 13, 14], w).box([-14, 10, 4], [14, 12, 6], 'dark_oak_beam').box([-3, 5, -28], [3, 10, -18], w).box([-4, 13, -4], [4, y, 4], w); wheel(b.part('wheels'), 11, 5, 11, 'dark_oak_beam'); }
    else {
      b.part('stand').box([-3, 0, -3], [3, y, 3], w).box([-16, 0, -2], [16, 3, 2], w).box([-2, 0, -16], [2, 3, 16], w);
      b.line([-12, 3, 0], [-2, 13, 0], 1.2, 1.2, 'dark_oak_beam', { mirror: 'x' }).line([0, 3, -12], [0, 13, -2], 1.2, 1.2, 'dark_oak_beam', { mirror: 'z' }).box([-4, 14, -4], [4, 16, 4], 'dark_iron');
    }
    b.part('stock').box([-3, y, -26], [3, y + 4, 22], w).box([-1, y + 3, -24], [1, y + 5, 22], 'dark_oak_beam').box([-4, y, -27], [4, y + 5, -23], 'dark_iron');
    b.box([-7, y + 1, -25], [7, y + 2, -24], 'dark_iron').box([7, y - 2, -25], [8, y + 5, -24], 'dark_oak_beam', { mirror: 'x' });
    b.part('frame').box([-9, y - 1, 14], [9, y + 1, 19], w).box([-9, y + 11, 14], [9, y + 13, 19], w).box([7, y + 1, 14], [9, y + 11, 19], w, { mirror: 'x' }).box([3, y + 1, 15], [5, y + 11, 18], 'hay', { mirror: 'x' });
    for (const q of [y - 1, y + 11]) b.box([-9, q, 19], [9, q + 2, 20], 'dark_iron');
    b.part('bow').curve([[4, y + 6, 17], [14, y + 6, 18], [22, y + 6, 14], [26, y + 6, 8]], 1.8, 1, 'dark_oak_beam', { mirror: 'x' });
    b.part('string');
    if (p.loaded) {
      b.line([26, y + 6, 8], [1, y + 6, -14], 0.5, 0.5, 'canvas', { mirror: 'x' });
      b.part('bolt').box([-1, y + 5, -14], [1, y + 7, 22], 'birch_planks').cylinder([-0.5, y + 5.5, 22], 6, 2, 'iron', { axis: 'z', radiusTop: 0.5 }).box([-3, y + 5, -13], [3, y + 6, -7], 'cloth_red').box([-1, y + 6, -13], [1, y + 9, -7], 'cloth_red');
    } else b.line([26, y + 6, 8], [0, y + 6, 4], 0.5, 0.5, 'canvas', { mirror: 'x' });
    b.anchor('gunner', 'work', [0, 0, -34], 0).anchor('muzzle', 'interact', [0, y + 6, 28], 0);
    return finish(b);
  },
});

export const catapult = defineModel({
  id: 'catapult', name: 'Catapult', category: 'fortress',
  description: 'Wheeled siege catapult with a throwing arm, rope winch and a pile of stones. Shoots towards +Z.',
  tags: ['siege', 'weapon', 'military', 'attack', 'stone'],
  params: {
    armed: { type: 'boolean', default: true, description: 'Arm pulled down and loaded; false = just fired' },
    burning: { type: 'boolean', default: false, description: 'Burning projectile' },
    ammo: { type: 'boolean', default: true, description: 'Pile of stones beside it' },
    wood: { type: 'texture', default: 'oak_beam', description: 'Main wood' },
  },
  presets: { armed: { description: 'Ready to fire', params: {} }, fire: { description: 'Burning shot', params: { burning: true, wood: 'dark_oak_beam' } }, fired: { description: 'Arm up', params: { armed: false } } },
  footprint: (p) => ({ width: p.ammo ? 4 : 2.4, depth: 4.2, height: p.armed ? 2.2 : 3.4 }),
  build(p) {
    const b = new BlueprintBuilder(0.05, 'Catapult'), w = p.wood, d = 'dark_oak_beam';
    b.part('frame').box([12, 10, -34], [16, 15, 34], w, { mirror: 'x' });
    for (const z of [-33, -12, 12, 29]) b.box([-12, 10, z], [12, 14, z + 4], w);
    b.box([12, 15, 2], [16, 38, 7], w, { mirror: 'x' }).line([14, 15, 26], [14, 34, 6], 1.7, 1.7, d, { mirror: 'x' }).line([14, 15, -14], [14, 34, 3], 1.7, 1.7, d, { mirror: 'x' });
    b.box([-17, 36, 1], [17, 41, 8], d).box([-6, 35, 0], [6, 42, 9], 'leather').box([11, 35, 0], [13, 42, 9], 'dark_iron', { mirror: 'x' });
    b.part('axle').cylinder([-16, 17, 1.5], 32, 4, 'hay', { axis: 'x' }).box([16, 13, -2], [18, 21, 5], 'dark_iron', { mirror: 'x' });
    b.part('arm');
    const cup: [number, number, number] = p.armed ? [0, 20, -36] : [0, 62, -6];
    b.line([0, 16, 1], cup, 2.4, 1.8, w).ellipsoid(p.armed ? [0, 21, -38] : [0, 65, -5], [6, 3, 6], d);
    if (p.armed) { b.part('shot').ellipsoid([0, 26, -38], [4.5, 4.5, 4.5], p.burning ? 'fire' : 'stone', { noise: 0.2 }); b.part('rope').line([0, 19, -26], [0, 14, -31], 0.7, 0.7, 'canvas'); }
    b.part('winch').cylinder([-14, 13, -31], 28, 2, 'hay', { axis: 'x' }).box([17, 8, -32], [18, 19, -30], d, { mirror: 'x' }).box([17, 12, -37], [18, 14, -25], d, { mirror: 'x' });
    b.part('wheels'); wheel(b, 18, 22, 11, d); wheel(b, 18, -20, 11, d);
    if (p.ammo) { b.part('ammo'); [[30, 4, 6], [35, 4, 0], [29, 4, -5], [32, 10, 0]].forEach(([x, y, z], i) => b.ellipsoid([x!, y!, z!], [4.4, 4.4, 4.4], 'stone', { noise: 0.25, noiseSeed: i })); }
    b.anchor('crew', 'work', [0, 0, -44], 0).anchor('launch', 'interact', [0, 60, 0], 0);
    return finish(b);
  },
});

export const trainingDummy = defineModel({
  id: 'training-dummy', name: 'Training dummy', category: 'fortress',
  description: 'Practice target for soldiers: straw man with helmet and shield, archery butt or a swinging quintain.',
  tags: ['training', 'soldiers', 'target', 'archery', 'courtyard', 'military'],
  params: { type: { type: 'enum', default: 'dummy', options: ['dummy', 'archery', 'quintain'], description: 'Straw man, archery target or rotating quintain' } },
  presets: { dummy: { description: 'Straw man', params: {} }, archery: { description: 'Archery target', params: { type: 'archery' } }, quintain: { description: 'Quintain', params: { type: 'quintain' } } },
  footprint: () => ({ width: 1.8, depth: 1.4, height: 2.3 }),
  build(p) {
    const b = new BlueprintBuilder(0.05, 'Training dummy');
    if (p.type === 'archery') {
      b.part('stand').line([-11, 0, 4], [-4, 34, -2], 1.2, 1.2, 'oak_beam', { mirror: 'x' }).line([0, 0, -12], [0, 32, -3], 1.2, 1.2, 'oak_beam').box([-11, 8, 1], [11, 10, 4], 'oak_beam');
      b.part('target').cylinder([-0.5, 22, 0], 5, 13, 'hay', { axis: 'z' });
      ([[11, 'cloth_white'], [8.5, 'cloth_blue'], [6, 'cloth_red'], [3, 'cloth_yellow']] as const).forEach(([r, t]) => b.cylinder([-0.5, 22, 5], 1, r, t, { axis: 'z' }));
      b.part('arrows'); for (const [x, y] of [[-3, 24], [2, 20], [6, 27]] as const) b.box([x, y, 6], [x + 1, y + 1, 14], 'birch_planks').box([x - 1, y, 12], [x + 2, y + 1, 14], 'cloth_red');
    } else {
      b.part('post').box([-2, 0, -2], [2, 32, 2], 'oak_beam').box([-10, 0, -2], [10, 2, 2], 'dark_oak_beam').box([-2, 0, -10], [2, 2, 10], 'dark_oak_beam');
      if (p.type === 'quintain') {
        b.part('beam').box([-17, 32, -1], [17, 35, 2], 'dark_oak_beam').box([-3, 31, -3], [3, 36, 3], 'dark_iron');
        b.part('shield').box([-17, 20, -1], [-7, 32, 1], 'cloth_red').box([-15, 17, -1], [-9, 20, 1], 'cloth_red').box([-13, 18, 1], [-11, 32, 2], 'cloth_white').box([-17, 25, 1], [-7, 27, 2], 'cloth_white');
        b.part('weight').box([13, 22, 0], [14, 32, 1], 'canvas').ellipsoid([13, 18, 0], [4, 5, 4], 'leather');
      } else {
        b.part('body').cylinder([-0.5, 15, -0.5], 16, 5, 'hay', { radiusTop: 7 }).box([-16, 26, -2], [16, 29, 2], 'oak_beam').box([7, 25, -3], [14, 30, 3], 'hay', { mirror: 'x' }).cylinder([-0.5, 22, -0.5], 2, 6.6, 'leather').cylinder([-0.5, 15, -0.5], 1, 6, 'canvas');
        b.part('head').ellipsoid([-0.5, 36, -0.5], [4.5, 5, 4.5], 'canvas').cylinder([-0.5, 38, -0.5], 4, 5.2, 'iron', { radiusTop: 2 }).box([-1, 34, 4], [1, 40, 5], 'iron');
        b.part('shield').cylinder([-13, 26, 3], 2, 7, 'oak_boards', { axis: 'z' }).cylinder([-13, 26, 5], 1, 2, 'iron', { axis: 'z' });
      }
    }
    b.anchor('trainee', 'work', [0, 0, 26], 180);
    return finish(b);
  },
});
