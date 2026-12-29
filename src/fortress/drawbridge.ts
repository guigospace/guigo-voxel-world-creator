import { BlueprintBuilder } from '../core/builder.js';
import { defineModel } from '../core/registry.js';
import { finish } from './parts.js';
import { fortressStyle, styleParam } from './styles.js';

export const drawbridge = defineModel({
  id: 'drawbridge', name: 'Drawbridge', category: 'fortress',
  description: 'Plank bridge over a moat, hinged at the back (-Z, the gate side) with chains; lowered it lies along Z from gate to bank, raised it stands against the gate.',
  tags: ['bridge', 'moat', 'gate', 'castle', 'entrance'],
  params: {
    length: { type: 'number', default: 8, min: 3, max: 16, description: 'Length along Z in metres' },
    width: { type: 'number', default: 4, min: 2.4, max: 7, description: 'Width in metres' },
    raised: { type: 'boolean', default: false, description: 'Lifted: closes the gate' },
    piers: { type: 'boolean', default: true, description: 'Posts under the deck (3 m deep) for a wide moat' },
    style: styleParam(),
  },
  presets: { lowered: { description: 'Down, passable', params: {} }, raised: { description: 'Lifted', params: { raised: true, piers: false } }, short: { description: 'Small ditch', params: { length: 4, piers: false } } },
  footprint: (p) => ({ width: p.width + 0.8, depth: p.length, height: p.raised ? p.length : 3.4 }),
  build(p) {
    const b = new BlueprintBuilder(0.1, 'Drawbridge'), s = fortressStyle(p.style), w = b.v(p.width / 2), l = b.v(p.length / 2), L = 2 * l;
    if (p.raised) {
      b.part('deck').box([-w, 0, -l], [w, L, -l + 2], s.boards).box([w - 2, 0, -l + 2], [w, L, -l + 3], s.timber, { mirror: 'x' });
      for (let y = 6; y < L - 3; y += 14) b.box([-w, y, -l + 2], [w, y + 2, -l + 3], s.metal);
      return finish(b.anchor('hinge', 'interact', [0, 0, -l], 0));
    }
    b.part('deck').box([-w, 0, -l], [w, 2, l], { id: 'oak_planks', mapping: 'topRotated' }).box([w - 2, 2, -l], [w, 3, l], s.timber, { mirror: 'x' });
    for (let z = -l + 4; z < l - 3; z += 14) b.box([-w, 2, z], [w, 3, z + 1], s.metal);
    b.part('chains');
    const reach = Math.min(L - 4, 40), top = 33;
    for (let i = 0; i <= reach; i++) { const y = Math.round(top - (i / reach) * (top - 3) - Math.sin((i / reach) * Math.PI) * 3); b.box([w, y, -l + i], [w + 1, y + (i % 2 ? 1 : 2), -l + i + 1], s.metal, { mirror: 'x' }); }
    if (p.piers) {
      b.part('piers');
      const n = Math.max(1, Math.round(L / 45));
      for (let i = 1; i <= n; i++) { const z = Math.round(-l + (i * L) / (n + 1)); b.box([w - 5, -30, z - 2], [w - 1, 0, z + 2], s.timber, { mirror: 'x' }).box([-w, -4, z - 2], [w, 0, z + 2], s.timber); }
    }
    b.anchor('gate-end', 'interact', [0, 2, -l], 180).anchor('bank-end', 'interact', [0, 2, l], 0);
    return finish(b);
  },
});

export const wallStairs = defineModel({
  id: 'wall-stairs', name: 'Wall stairs', category: 'fortress',
  description: 'Solid stairs along the inner side of a wall-segment: they climb towards +X up to the walkway. Back (-Z) goes against the wall, so rotate 180 degrees from the wall.',
  tags: ['stairs', 'wall', 'castle', 'access'],
  params: {
    height: { type: 'number', default: 6, min: 2, max: 16, description: 'Height of the walkway in metres' },
    width: { type: 'number', default: 1.4, min: 1, max: 3, description: 'Width of the steps in metres' },
    style: styleParam(),
  },
  presets: { castle: { description: 'For the standard wall', params: {} }, town: { description: 'For a lower wall', params: { height: 5.2 } } },
  footprint: (p) => ({ width: p.height + 1.6, depth: p.width + 0.4, height: p.height }),
  build(p) {
    const b = new BlueprintBuilder(0.2, 'Wall stairs'), s = fortressStyle(p.style), H = b.v(p.height), w = Math.round(p.width / 0.4), half = Math.round((H + 8) / 2), x0 = -half;
    b.part('body').extrude('z', [[x0, 0], [x0 + H, H], [x0 + H + 8, H], [x0 + H + 8, 0]], -w, w, s.wall);
    b.part('steps'); for (let i = 0; i < H; i++) b.box([x0 + i, i, -w], [x0 + i + 1, i + 1, w], s.trim);
    b.box([x0 + H, H - 1, -w], [x0 + H + 8, H, w], s.floor);
    if (H > 20) b.part('niche').box([x0 + H, 0, w - 4], [x0 + H + 6, 11, w], s.trim, { mode: 'paint' }).carve([x0 + H + 1, 0, w - 4], [x0 + H + 5, 10, w]);
    b.anchor('bottom', 'interact', [x0 - 3, 0, 0], 270).anchor('top', 'interact', [x0 + H + 4, H, 0], 180);
    return finish(b);
  },
});
