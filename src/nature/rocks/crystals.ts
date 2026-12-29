import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import type { TextureRef, Vec2 } from '../../core/types.js';
import { dec, int, ring, shaded } from '../shape.js';
import { facetedRock, prism } from './facet.js';

const CRYSTAL = { blue: 'gem_blue', purple: 'gem_purple', green: 'gem_green', pink: 'gem_pink', amber: 'gem_amber', red: 'gem_red' } as const;
const GLOW = { blue: '#6FA8FF', purple: '#B57BFF', green: '#6BF0A0', pink: '#FF8FD0', amber: '#FFC45E', red: '#FF6A55' } as const;
export const CRYSTAL_COLORS = ['blue', 'purple', 'green', 'pink', 'amber', 'red'] as const;

/** Group of tilted prisms opening like a fan around the tallest one. */
function spikes(b: BlueprintBuilder, rng: import('../../core/rng.js').Rng, h: number, reach: number, count: number, thick: number, tex: TextureRef): void {
  prism(b, [0, 0, 0], thick, h, [dec(rng.range(-1, 1) * h * 0.06), dec(rng.range(-1, 1) * h * 0.06)], tex, rng.next());
  for (const [i, a] of ring(rng, count - 1, 0.6).entries()) {
    const tall = h * rng.range(0.34, 0.72), r = Math.max(1, thick * rng.range(0.5, 0.8)), start = Math.min(reach - r, thick * rng.range(0.9, 1.5)), out = Math.min(reach - start - r - 0.5, tall * rng.range(0.3, 0.65));
    const tilt: Vec2 = [dec(Math.cos(a) * out), dec(Math.sin(a) * out)];
    prism(b, [int(Math.cos(a) * start), 0, int(Math.sin(a) * start)], r, tall, tilt, shaded(tex, i % 2 ? 0.86 : 1), rng.next());
  }
}

export const crystalCluster = defineModel({
  id: 'crystal-cluster', name: 'Crystal cluster', category: 'nature',
  description: 'Glowing crystals growing from a stone base. Light and landmark for caves, mines, magic groves and wizard places.',
  tags: ['crystal', 'gem', 'cave', 'magic', 'glow', 'light', 'mine'],
  params: {
    height: { type: 'number', default: 1.2, min: 0.2, max: 8, description: 'Height of the tallest crystal in metres' },
    color: { type: 'enum', default: 'blue', options: CRYSTAL_COLORS, description: 'Glow colour' },
    count: { type: 'int', default: 7, min: 1, max: 16, description: 'Number of crystals' },
    base: { type: 'boolean', default: true, description: 'Stone base' },
  },
  presets: { small: { description: 'Small wall-side cluster', params: { height: 0.5, count: 5 } }, giant: { description: 'Huge purple landmark', params: { height: 5, color: 'purple', count: 10 } }, amber: { description: 'Warm crystals', params: { color: 'amber' } } },
  footprint: (p) => ({ width: p.height * 1.15 + 0.2, depth: p.height * 1.15 + 0.2, height: p.height }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(p.height < 1.6 ? 0.05 : p.height < 4 ? 0.1 : 0.2, 'Crystal cluster'), h = Math.max(4, b.v(p.height)), reach = h * 0.57;
    if (p.base) facetedRock(b.part('base'), rng, { x: 0, z: 0, rx: reach * 0.72, rz: reach * 0.66, height: Math.max(2, h * 0.13), bulge: 2, tex: 'dark_stone' });
    spikes(b.part('crystals'), rng, h, reach, p.count, Math.max(1.2, h * 0.095), CRYSTAL[p.color]);
    b.anchor('glow', 'light', [0, int(h * 0.6), 0], undefined, GLOW[p.color]);
    return b.done();
  },
});

export const iceSpikes = defineModel({
  id: 'ice-spikes', name: 'Ice spikes', category: 'nature',
  description: 'Blue ice shards rising from a snow mound. Frozen lands, snowy caves and lairs.',
  tags: ['ice', 'snow', 'winter', 'frozen', 'cave'],
  params: {
    height: { type: 'number', default: 2.5, min: 0.4, max: 10, description: 'Height of the tallest shard in metres' },
    count: { type: 'int', default: 6, min: 1, max: 14, description: 'Number of shards' },
  },
  presets: { wall: { description: 'Dense group', params: { count: 12, height: 2 } }, giant: { description: 'Frozen landmark', params: { height: 7, count: 8 } } },
  footprint: (p) => ({ width: p.height * 1.1 + 0.2, depth: p.height * 1.1 + 0.2, height: p.height }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(p.height < 1.6 ? 0.05 : p.height < 5 ? 0.1 : 0.2, 'Ice spikes'), h = Math.max(4, b.v(p.height)), reach = h * 0.55;
    b.part('snow').ellipsoid([0, 0, 0], [dec(reach * 0.75), dec(h * 0.12), dec(reach * 0.7)], 'snow', { noise: 0.4 });
    spikes(b.part('ice'), rng, h, reach, p.count, Math.max(1.2, h * 0.1), { id: 'ice', mapping: 'wall' });
    const r = Math.ceil(reach) + 2;
    b.part('ground-cut').carve([-r, -int(h * 0.3) - 1, -r], [r, 0, r]);
    return b.done();
  },
});

export const stalagmites = defineModel({
  id: 'stalagmites', name: 'Stalagmites', category: 'cave',
  description: 'Group of stone cones rising from a cave floor. With `hanging` they become stalactites: the pivot is then the ceiling and they point down.',
  tags: ['cave', 'stone', 'stalactite', 'underground', 'scatter'],
  params: {
    height: { type: 'number', default: 1.4, min: 0.3, max: 6, description: 'Tallest cone in metres' },
    width: { type: 'number', default: 1.6, min: 0.4, max: 5, description: 'Width of the group in metres' },
    count: { type: 'int', default: 5, min: 1, max: 14, description: 'Number of cones' },
    hanging: { type: 'boolean', default: false, description: 'Stalactites hanging below y = 0' },
    stone: { type: 'texture', default: 'cave_rock', description: 'Stone texture' },
  },
  presets: { stalactites: { description: 'Hanging group', params: { hanging: true } }, icicles: { description: 'Hanging ice', params: { hanging: true, stone: 'ice', height: 1 } } },
  footprint: (p) => ({ width: p.width + 0.2, depth: p.width + 0.2, height: p.height }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(p.height > 1.6 ? 0.1 : 0.05, 'Stalagmites'), h = b.v(p.height), R = b.v(p.width) / 2;
    b.part('cones');
    for (const [i, a] of [0, ...ring(rng, p.count - 1, 0.8)].entries()) {
      const tall = Math.max(2, int(h * (i ? rng.range(0.25, 0.7) : 1))), r = Math.min(R * 0.6, Math.max(1, tall * 0.16 + 0.6)), d = i ? Math.min(R - r, R * rng.range(0.45, 0.9)) : 0, x = int(Math.cos(a) * d), z = int(Math.sin(a) * d);
      const foot = Math.max(1, int(tall * 0.25)), tex = shaded(p.stone, i % 2 ? 0.92 : 1.04);
      if (p.hanging) b.cylinder([x, -tall, z], tall - foot, 0.5, tex, { radiusTop: dec(r * 0.6) }).cylinder([x, -foot, z], foot, dec(r * 0.6), tex, { radiusTop: dec(r) });
      else b.cylinder([x, 0, z], foot, dec(r), tex, { radiusTop: dec(r * 0.6) }).cylinder([x, foot, z], tall - foot, dec(r * 0.6), tex, { radiusTop: 0.5 });
    }
    return b.done();
  },
});
