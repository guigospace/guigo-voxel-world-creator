import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import type { TextureRef } from '../../core/types.js';
import { dec, int, shaded, v3 } from '../shape.js';
import { facetedRock } from '../rocks/facet.js';

const STYLES = ['mossy', 'bare', 'mine', 'snowy', 'sandstone', 'skull'] as const;
const STONE: Record<(typeof STYLES)[number], TextureRef> = { mossy: 'boulder', bare: 'boulder', mine: 'boulder', snowy: 'boulder', sandstone: 'red_rock', skull: 'dark_stone' };

export const caveEntrance = defineModel({
  id: 'cave-entrance', name: 'Cave entrance', category: 'cave',
  description: 'Rock mound with a dark walkable tunnel opening on the front (+Z), closed at the back. Use it as the door to an underground level or a hiding place; style mine adds timber props.',
  tags: ['cave', 'entrance', 'mine', 'rock', 'dungeon', 'portal'],
  params: {
    width: { type: 'number', default: 7, min: 5, max: 16, description: 'Width of the mound in metres' },
    opening: { type: 'number', default: 2.2, min: 1.4, max: 4, description: 'Width of the opening in metres (at most 40% of the mound)' },
    style: { type: 'enum', default: 'mossy', options: STYLES, description: 'mossy, bare, mine (timber frame and rails), snowy, sandstone, skull (carved stone skull above a dungeon)' },
  },
  presets: { mine: { description: 'Mine gallery with timber props and rails', params: { style: 'mine' } }, dragon: { description: 'Huge lair', params: { width: 14, opening: 4, style: 'bare' } }, desert: { description: 'Red rock cave', params: { style: 'sandstone' } }, dungeon: { description: 'Skull over the door', params: { style: 'skull', width: 9, opening: 2.6 } } },
  footprint: (p) => ({ width: p.width + 0.2, depth: p.width * 0.86 + 0.2, height: p.width * 0.68 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(p.width > 10 ? 0.2 : 0.1, 'Cave entrance'), W = b.v(p.width), D = b.v(p.width * 0.86), H = b.v(p.width * 0.64), hw = Math.round(b.v(Math.min(p.opening, p.width * 0.4)) / 2), stone = STONE[p.style];
    const oh = Math.round(hw * 1.15 + b.v(1.15)), front = Math.floor(D / 2), back = Math.round(-D * 0.12), step = Math.max(1, Math.round(b.v(0.2)));
    // mound: tall back mass, two shoulders that hug the opening, a brow over it
    b.part('mound');
    facetedRock(b, rng, { x: dec(rng.range(-0.06, 0.06) * W), z: -D * 0.1, rx: W * 0.43, rz: D * 0.4, height: H, tex: stone, sides: 8, bulge: 2.8, chip: 0.45, crown: 0.52, step });
    for (const s of [-1, 1]) {
      const inner = hw + 1, rx = (W * 0.5 - inner) * 0.56, tall = H * rng.range(0.55, 0.85);
      facetedRock(b, rng, { x: s * (W * 0.5 - rx), z: D * 0.06, rx, rz: D * 0.42, height: tall, tex: shaded(stone, 0.95), sides: 7, bulge: 2, chip: 0.45, step, lean: [-s * rx * 0.4, 0] });
      facetedRock(b, rng, { x: s * (inner + rx * 0.62), z: D * 0.24, rx: rx * 0.85, rz: D * 0.25, height: tall * rng.range(0.5, 0.8), tex: stone, sides: 6, bulge: 2.2, chip: 0.45, step });
    }
    facetedRock(b, rng, { x: 0, z: D * 0.12, rx: Math.min(W * 0.36, hw * 2.1), rz: D * 0.33, height: Math.max(H * 0.8, oh * 1.4), tex: shaded(stone, 1.04), sides: 9, bulge: 5, chip: 0.15, crown: 0.55, step });
    if (p.style === 'mossy') { b.part('moss'); for (let i = 0; i < 6; i++) b.ellipsoid(v3(rng.range(-0.36, 0.36) * W, H * rng.range(0.62, 1), rng.range(-0.35, 0.3) * D), [dec(W * 0.2), dec(H * 0.24), dec(D * 0.2)], 'moss', { mode: 'paint', noise: 0.8, noiseScale: 5, noiseSeed: rng.int(1, 999) }); }
    if (p.style === 'snowy') b.part('snow').ellipsoid(v3(0, H * 1.05, 0), [dec(W * 0.6), dec(H * 0.55), dec(D * 0.6)], 'snow', { mode: 'paint', noise: 0.5, noiseScale: 5, noiseSeed: rng.int(1, 999) });
    // tunnel: darker towards the back, then carved
    b.part('tunnel');
    const bands = 4;
    for (let i = 0; i < bands; i++) {
      const z1 = Math.round(front - D * 0.22 - ((front - D * 0.22 - back) * i) / bands), g = 2;
      b.box([-hw - g, 0, back - g], [hw + g, oh + g, z1], { id: 'cave_rock', shade: [0.62, 0.4, 0.22, 0.1][i]! }, { mode: 'paint' });
    }
    b.carve([-hw, 0, back], [hw, oh - hw, front + 2]);
    b.op({ op: 'cylinder', base: [0, oh - hw, back], height: front + 2 - back, radius: hw - 0.5, axis: 'z', mode: 'carve' });
    b.part('floor').box([-hw, 0, back], [hw, 1, Math.round(front - D * 0.1)], 'cave_floor', { mode: 'fill' });
    b.box([-hw, 0, back], [hw, 1, Math.round(back + D * 0.2)], '#17141A', { mode: 'paint' });
    // loose stones on both sides of the mouth
    b.part('stones');
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const r = W * rng.range(0.04, 0.075); facetedRock(b, rng, { x: s * (hw + r + 1 + i * r * 1.6), z: front - r - 1 - i * r, rx: r, rz: r, height: r * rng.range(0.9, 1.5), tex: stone, sides: 6, mode: 'fill' }); }
    const face = Math.round(D * 0.42);
    if (p.style === 'mossy') {
      b.part('vines');
      for (let i = 0; i < 9; i++) { const x = rng.int(-hw - 1, hw), len = int(oh * rng.range(0.1, 0.4) * (0.3 + 0.7 * Math.abs(x) / hw)); b.box([x, oh - len, face], [x + 1, oh + 3, face + 1], i % 2 ? '#4E8A3A' : '#3C7231'); }
    }
    if (p.style === 'mine') mineFrame(b, hw, oh, back, face + 3, front);
    if (p.style === 'skull') skull(b, oh + Math.round(hw * 0.95), face + 1, Math.max(3, Math.round(hw * 0.62)));
    b.anchor('entrance', 'door', [0, 1, front - 2], 0).anchor('inside', 'spawn', [0, 1, Math.round(back + D * 0.15)], 0);
    return b.done();
  },
});

function mineFrame(b: BlueprintBuilder, hw: number, oh: number, back: number, face: number, front: number): void {
  const t = Math.max(2, b.v(0.25));
  b.part('timber');
  for (let z = face; z > back + t * 2; z -= b.v(1.4)) b.box([hw - t, 0, z - t], [hw, oh, z], 'oak_beam', { mirror: 'x' }).box([-hw - 1, oh - t, z - t], [hw + 1, oh, z], 'dark_oak_beam');
  b.box([-hw - t, oh, face - t], [hw + t, oh + t, face + 1], 'dark_oak_beam');
  const gauge = Math.max(2, b.v(0.4)), ties = Math.floor((front - back - 2) / b.v(0.5));
  b.part('rails').box([-gauge - 2, 1, back + 1], [gauge + 2, 2, back + 3], 'old_planks', { repeat: { count: ties, step: [0, 0, b.v(0.5)] } }).box([gauge - 1, 2, back], [gauge, 3, front], 'iron', { mirror: 'x' });
  b.part('lantern').box([-1, oh - t - 4, face], [1, oh - t, face + 2], 'lamp_light').anchor('lantern', 'light', [0, oh - t - 2, face + 2]);
}
function skull(b: BlueprintBuilder, y: number, z: number, r: number): void {
  b.part('skull').ellipsoid(v3(0, y + r, z), [dec(r * 1.05), r, dec(r * 0.8)], 'bone').box([-Math.round(r * 0.6), y - Math.round(r * 0.35), z - 2], [Math.round(r * 0.6), y + Math.round(r * 0.5), z + Math.round(r * 0.6)], 'bone');
  const e = Math.max(1, Math.round(r * 0.3)), zf = z + Math.round(r * 0.35);
  b.box([Math.round(r * 0.2), y + Math.round(r * 0.75), zf], [Math.round(r * 0.2) + e + 1, y + Math.round(r * 0.75) + e + 1, z + r + 2], '#FF7A2A', { mirror: 'x', mode: 'paint', glow: true });
  b.box([-1, y + Math.round(r * 0.35), zf], [1, y + Math.round(r * 0.62), z + r + 2], '#1B1518', { mode: 'paint' });
  for (let x = -Math.round(r * 0.6) + 1; x < r * 0.6; x += 2) b.box([x, y - Math.round(r * 0.35), z], [x + 1, y, z + r + 2], '#2A2224', { mode: 'paint' });
}
