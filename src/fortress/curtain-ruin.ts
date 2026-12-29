import { BlueprintBuilder } from '../core/builder.js';
import { defineModel } from '../core/registry.js';
import { finish } from './parts.js';
import type { Vec2 } from '../core/types.js';
import { VOXEL, WALL_HEIGHT, WALL_THICKNESS } from './dims.js';
import { shaded } from './styles.js';

export const curtainRuin = defineModel({
  id: 'curtain-ruin', name: 'Ruined curtain wall', category: 'fortress',
  description: 'Broken remains of a fortress wall with a jagged outline, a breach that can be crossed, fallen blocks, moss and ivy. For ruins, battlefields and abandoned forts; does not close a perimeter.',
  tags: ['ruin', 'wall', 'broken', 'abandoned', 'castle', 'breach'],
  params: {
    length: { type: 'number', default: 10, min: 3, max: 24, description: 'Length in metres' },
    height: { type: 'number', default: WALL_HEIGHT, min: 2, max: 10, description: 'Highest point in metres' },
    decay: { type: 'number', default: 0.6, min: 0.1, max: 1, description: 'How much has fallen: 0.1 cracked, 1 only the foot remains' },
    breach: { type: 'boolean', default: true, description: 'Opening down to the ground near the middle' },
    stone: { type: 'texture', default: 'mossy_stone_bricks', description: 'Wall texture' },
  },
  presets: { breached: { description: 'Wall with a breach', params: {} }, stump: { description: 'Low remains', params: { decay: 1, height: 3.4 } }, sandstone: { description: 'Desert ruin', params: { stone: 'sandstone', decay: 0.4 } } },
  footprint: (p) => ({ width: p.length + 0.8, depth: WALL_THICKNESS + 3.6, height: p.height + 0.6 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(VOXEL, 'Ruined wall'), rng = ctx.rng, hx = b.v(p.length / 2), H = b.v(p.height), t = b.v(WALL_THICKNESS / 2), gap = p.breach ? rng.int(Math.round(-hx * 0.25), Math.round(hx * 0.25)) : 1e6, gw = Math.min(7, Math.round(hx * 0.4));
    // jagged silhouettes: the core stands higher than the faces, like real rubble-filled walls
    const tops: number[] = [];
    let h = H * (1 - p.decay * 0.3);
    for (let x = -hx; x <= hx; x += 3) {
      h += rng.range(-1, 1) * H * 0.16; h = Math.min(H, Math.max(H * (1 - p.decay) * 0.8 + 3, h));
      const d = Math.abs(x - gap); tops.push(Math.round(d < gw ? 1 : d < gw + 8 ? Math.min(h, 1 + (d - gw + 1) * H * 0.12) : h));
    }
    const outline = (k: number, cut: number): Vec2[] => {
      const pts: Vec2[] = [[-hx, 0]];
      tops.forEach((y, i) => { const x = Math.min(hx, -hx + i * 3), v = Math.max(1, y - (i % k ? cut : 0)); pts.push([x, v], [Math.min(hx, x + 3), v]); });
      return [...pts, [hx, 0]];
    };
    b.part('core').extrude('z', outline(5, 0), -t + 2, t - 2, 'cobblestone');
    b.part('faces').extrude('z', outline(3, 2), t - 2, t, p.stone).extrude('z', outline(2, 3), -t, -t + 2, p.stone);
    b.part('foot').box([-hx, 0, t], [hx, 3, t + 1], shaded(p.stone, 0.85));
    if (p.breach) b.carve([gap - gw, 0, t], [gap + gw, 3, t + 1]);
    for (let i = 0; i < hx * 2; i++) { const x = rng.int(-hx, hx - 4), y = rng.int(1, H), z = rng.pick([-t, t - 1]); b.box([x, y, z], [x + 4, y + 2, z + 1], shaded(p.stone, rng.pick([0.82, 0.9, 1.1])), { mode: 'paint' }); }
    b.part('slits'); for (let x = -hx + 8; x < hx - 6; x += 14) b.carve([x, 7, -t], [x + 1, 13, t]);
    b.part('rubble');
    for (let i = 0; i < 10 + hx * 0.7; i++) {
      const near = p.breach && rng.chance(0.5), x = Math.round(near ? gap + rng.pick([-1, 1]) * rng.range(gw - 1, gw + 7) : rng.range(-hx, hx - 4)), z = rng.pick([-1, 1]) * rng.int(t - 1, t + 7), s = rng.int(1, 3);
      if (x < -hx || x > hx - 4 || (Math.abs(x + 1 - gap) < gw - 2)) continue;
      b.box([x, 0, z - 1], [x + s + 1, s, z + s], shaded(p.stone, rng.range(0.85, 1.1)));
    }
    b.part('ivy');
    for (let i = 0; i < 3 + hx / 6; i++) { const x = rng.int(-hx + 3, hx - 3), z = rng.pick([-1, 1]) * t; b.ellipsoid([x, rng.int(0, Math.round(H * 0.7)), z], [rng.int(2, 4), rng.int(4, 9), 2], rng.pick(['moss', 'hedge']), { mode: 'paint', noise: 0.9, noiseSeed: i + 1 }); }
    if (p.breach) b.anchor('breach', 'door', [gap, 0, t], 0);
    return finish(b);
  },
});
