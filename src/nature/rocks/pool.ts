import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import type { TextureRef, Vec2 } from '../../core/types.js';
import { dec, ring } from '../shape.js';
import { facetedRock } from './facet.js';

const LIQUID: Record<'water' | 'spring' | 'swamp' | 'lava', { surface: TextureRef; glow?: true; rim: TextureRef; bank: TextureRef }> = {
  water: { surface: 'water', rim: 'boulder', bank: 'sand' },
  spring: { surface: { id: 'water', tint: '#A8FFF0', shade: 1.5 }, glow: true, rim: 'cave_rock', bank: 'cave_floor' },
  swamp: { surface: { id: 'swamp', shade: 0.9 }, rim: 'moss', bank: 'mud' },
  lava: { surface: 'lava', rim: 'basalt', bank: 'ash' },
};
export const rockPool = defineModel({
  id: 'rock-pool', name: 'Rock pool', category: 'nature',
  description: 'Small irregular pool with a stone rim, standing on the ground without digging it: garden pool, glowing cave spring, swamp hole or lava pit.',
  tags: ['water', 'pool', 'garden', 'cave', 'lava', 'swamp'],
  params: {
    size: { type: 'number', default: 4, min: 1.2, max: 14, description: 'Width in metres' },
    liquid: { type: 'enum', default: 'water', options: ['water', 'spring', 'swamp', 'lava'], description: 'spring is a glowing cave pool' },
  },
  presets: { spring: { description: 'Glowing cave pool', params: { liquid: 'spring', size: 3 } }, lava: { description: 'Lava pit', params: { liquid: 'lava' } } },
  footprint: (p) => ({ width: p.size + 0.1, depth: p.size + 0.1, height: 0.5 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(0.1, 'Rock pool'), R = b.v(p.size) / 2, L = LIQUID[p.liquid], n = 9;
    const corners = ring(rng, n, 0.4).map((a) => ({ a, k: rng.range(0.78, 0.95) }));
    const outline = (inset: number): Vec2[] => corners.map(({ a, k }) => [dec(Math.cos(a) * (R * k - inset)), dec(Math.sin(a) * (R * k - inset) * 0.92)]);
    b.part('bank').extrude('y', outline(0), 0, 1, L.bank);
    b.part('rim');
    const stones = Math.max(9, Math.round(R * 0.95)), pts = outline(1);
    for (let i = 0; i < stones; i++) {
      const f = (i / stones) * n, j = Math.floor(f), p0 = pts[j]!, p1 = pts[(j + 1) % n]!, t = f - j, r = rng.range(1.7, Math.min(3.6, 1.8 + R * 0.09));
      facetedRock(b, rng, { x: dec(p0[0] + (p1[0] - p0[0]) * t), z: dec(p0[1] + (p1[1] - p0[1]) * t), rx: r, rz: r, height: rng.range(2, 4.4), tex: L.rim, sides: 6, chip: 0.3 });
    }
    b.part('liquid').extrude('y', outline(Math.min(3, R * 0.25)), 1, 2, L.surface, { mode: 'fill', ...(L.glow ? { glow: true } : {}) });
    if (L.glow || p.liquid === 'lava') b.anchor('glow', 'light', [0, 8, 0], undefined, L.glow && p.liquid !== 'lava' ? '#7FF0E0' : '#FF7A3C');
    b.anchor('draw-water', 'interact', [0, 0, Math.round(R)], 180);
    return b.done();
  },
});
