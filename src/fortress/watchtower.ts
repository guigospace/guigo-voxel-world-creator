import { BlueprintBuilder } from '../core/builder.js';
import { defineModel } from '../core/registry.js';
import { finish, opening } from './parts.js';
import { spot, type Plan } from './plan.js';

export const watchtower = defineModel({
  id: 'watchtower', name: 'Watchtower', category: 'fortress',
  description: 'Small isolated look-out: wooden legs with braces, or a stone shaft with a timber head. Ladder, railing, roof and alarm bell. For camps, roads, palisade forts and borders.',
  tags: ['tower', 'lookout', 'guard', 'camp', 'wood', 'border'],
  params: {
    height: { type: 'number', default: 6.4, min: 3.5, max: 14, description: 'Height of the platform in metres' },
    width: { type: 'number', default: 3, min: 2.4, max: 5, description: 'Width of the platform in metres' },
    style: { type: 'enum', default: 'wood', options: ['wood', 'stone'], description: 'Open wooden legs or closed stone shaft with a door' },
    roof: { type: 'boolean', default: true, description: 'Pointed roof over the platform' },
    roofTexture: { type: 'texture', default: 'wood_shingles', description: 'Roof texture' },
  },
  presets: {
    wood: { description: 'Wooden look-out', params: {} },
    stone: { description: 'Stone shaft with timber head', params: { style: 'stone', height: 8, width: 3.6, roofTexture: 'slate_roof' } },
    camp: { description: 'Low and open, no roof', params: { height: 4, roof: false } },
  },
  footprint: (p) => ({ width: p.width + 1.4, depth: p.width + 1.6, height: p.height + (p.roof ? 5 : 1.3) }),
  build(p, ctx) {
    const b = new BlueprintBuilder(0.1, 'Watchtower'), H = b.v(p.height), r = Math.round(p.width * 5), wood = p.style === 'wood', shaft = r - 2;
    if (wood) {
      b.part('footings').box([r - 5, 0, r - 5], [r + 1, 2, r + 1], 'cobblestone', { mirror: 'xz' });
      b.part('legs').box([r - 4, 0, r - 4], [r, H, r], 'oak_bark', { mirror: 'xz' });
      b.part('braces');
      const bays = Math.max(1, Math.round(H / 26));
      for (let i = 0; i < bays; i++) {
        const y0 = 3 + Math.round((i * (H - 6)) / bays), y1 = 3 + Math.round(((i + 1) * (H - 6)) / bays);
        for (const z of [r - 2, -r + 1]) b.line([-r + 3, y0, z], [r - 4, y1, z], 0.9, 0.9, 'oak_beam').line([r - 4, y0, z], [-r + 3, y1, z], 0.9, 0.9, 'oak_beam');
        for (const x of [r - 2, -r + 1]) b.line([x, y0, -r + 3], [x, y1, r - 4], 0.9, 0.9, 'oak_beam');
        b.box([-r, y1 - 1, r - 3], [r, y1 + 1, r - 1], 'dark_oak_beam', { mirror: 'z' }).box([r - 3, y1 - 1, -r], [r - 1, y1 + 1, r], 'dark_oak_beam', { mirror: 'x' });
      }
      b.part('ladder').box([-4, 0, -r - 2], [-3, H + 8, -r], 'oak_beam', { mirror: 'x' }).box([-3, 2, -r - 1], [3, 3, -r], 'oak_beam', { repeat: { count: Math.floor(H / 3), step: [0, 3, 0] } });
    } else {
      const plan: Plan = { kind: 'square', r: shaft };
      b.part('shaft').box([-shaft, 0, -shaft], [shaft, H, shaft], 'stone_bricks').box([-shaft - 2, 0, -shaft - 2], [shaft + 2, 5, shaft + 2], 'cobblestone').box([-shaft - 1, 5, -shaft - 1], [shaft + 1, 10, shaft + 1], 'cobblestone');
      b.box([-shaft, Math.round(H * 0.55), -shaft], [shaft, Math.round(H * 0.55) + 2, shaft], 'stone', { mode: 'paint' });
      for (let i = 0; i < 40; i++) { const x = ctx.rng.int(-shaft, shaft - 5), y = ctx.rng.int(10, H - 5), z = ctx.rng.pick([-shaft, shaft - 1]); b.box([x, y, z], [x + 5, y + 3, z + 1], { id: 'stone_bricks', shade: ctx.rng.pick([0.84, 0.92, 1.1]) }, { mode: 'paint' }); }
      b.part('room').carve([-shaft + 5, 1, -shaft + 5], [shaft - 5, H - 1, shaft - 5]).box([-shaft + 5, 0, -shaft + 5], [shaft - 5, 1, shaft - 5], 'flagstone');
      b.part('door').box([-7, 0, -shaft - 2], [7, 24, -shaft + 5], 'stone', { mode: 'paint' }).carve([-5, 1, -shaft - 3], [5, 21, -shaft + 6]).carve([-4, 21, -shaft - 3], [4, 22, -shaft + 6]).box([5, 1, -shaft + 5], [6, 21, -shaft + 14], 'oak_boards');
      b.part('slits'); for (const a of [0, 90, 270]) for (const y of [Math.round(H * 0.35), Math.round(H * 0.7)]) opening(b, plan, spot(plan, a), y, 9, 1, '#1B1A1E', 'stone');
      b.part('ladder').box([-4, 1, shaft - 6], [-3, H + 8, shaft - 5], 'oak_beam', { mirror: 'x' }).box([-3, 3, shaft - 6], [3, 4, shaft - 5], 'oak_beam', { repeat: { count: Math.floor(H / 3), step: [0, 3, 0] } });
    }
    const w = r + 2;
    b.part('platform').box([-w, H, -w], [w, H + 2, w], 'oak_floor').box([-w, H - 2, r - 3], [w, H, r], 'dark_oak_beam', { mirror: 'z' });
    for (const o of [-r + 1, 0, r - 2]) b.line([o, H - 9, r - 1], [o, H - 1, w], 0.8, 0.8, 'oak_beam').line([o, H - 9, -r], [o, H - 1, -w - 1], 0.8, 0.8, 'oak_beam');
    if (wood) b.carve([-3, H, -w], [3, H + 2, -r + 4]); else b.carve([-3, H - 1, shaft - 11], [3, H + 2, shaft - 5]);
    b.part('railing').box([-w, H + 2, w - 2], [w, H + 11, w], 'oak_boards').box([w - 2, H + 2, -w], [w, H + 11, w], 'oak_boards', { mirror: 'x' }).box([-w, H + 2, -w], [w, H + 11, -w + 2], 'oak_boards');
    b.box([-w, H + 11, w - 3], [w, H + 12, w], 'oak_beam', { mirror: 'z' }).box([w - 3, H + 11, -w], [w, H + 12, w], 'oak_beam', { mirror: 'x' });
    if (wood) b.carve([-3, H + 2, -w], [3, H + 12, -w + 3]);
    if (p.roof) {
      b.part('posts').box([w - 3, H + 2, w - 3], [w, H + 25, w], 'oak_beam', { mirror: 'xz' }).box([-w, H + 23, w - 3], [w, H + 25, w], 'oak_beam', { mirror: 'z' }).box([w - 3, H + 23, -w], [w, H + 25, w], 'oak_beam', { mirror: 'x' });
      b.part('roof').roof('pyramid', [-w - 4, -w - 4], [w + 4, w + 4], H + 24, Math.round(w * 1.3), p.roofTexture, { thickness: 3 }).box([-1, H + 23 + Math.round(w * 1.3), -1], [1, H + 30 + Math.round(w * 1.3), 1], 'dark_oak_beam');
      b.part('bell').box([-1, H + 19, 5], [1, H + 24, 7], 'dark_iron').cylinder([-0.5, H + 14, 5.5], 5, 3, 'bronze', { radiusTop: 1.6 });
    }
    b.anchor('lookout', 'spawn', [0, H + 2, 0], 0).anchor('ladder', 'interact', [0, 0, wood ? -r - 5 : 0], wood ? 180 : 0);
    if (!wood) b.anchor('door', 'door', [0, 0, -shaft], 180);
    return finish(b);
  },
});
