import { BlueprintBuilder } from '../core/builder.js';
import { defineModel } from '../core/registry.js';
import { finish } from './parts.js';
import type { Rng } from '../core/rng.js';
import type { TextureRef } from '../core/types.js';
import { shaded } from './styles.js';

const LOG = 0.1;
/** Sharpened log standing at (x, z), 3 voxels wide. */
function log(b: BlueprintBuilder, x: number, z: number, h: number, tex: TextureRef): void {
  b.box([x, 0, z - 1], [x + 3, h, z + 2], tex);
  b.box([x, h, z], [x + 3, h + 1, z + 1], '#C9A36B').box([x + 1, h, z - 1], [x + 2, h + 2, z + 2], '#C9A36B').box([x + 1, h + 2, z], [x + 2, h + 4, z + 1], '#D6B27C');
}
const tone = (rng: Rng, tex: TextureRef): TextureRef => shaded(tex, rng.pick([0.82, 0.9, 1, 1.08]));

export const palisade = defineModel({
  id: 'palisade', name: 'Palisade', category: 'fortress',
  description: 'Wall of sharpened logs along X, outer face to +Z, with cross beams and an optional fighting platform behind. Cheap defence for camps, villages and level 1 forts; close corners with palisade-post.',
  tags: ['wall', 'wood', 'fence', 'camp', 'defense', 'stakes'],
  params: {
    length: { type: 'number', default: 6, min: 0.6, max: 20, description: 'Length in metres, rounded to 0.2' },
    height: { type: 'number', default: 3.4, min: 1.8, max: 6, description: 'Average height of the logs in metres' },
    walkway: { type: 'boolean', default: true, description: 'Fighting platform on the inner side (needs height 2.6 or more)' },
    stakes: { type: 'boolean', default: false, description: 'Leaning stakes in front of the wall' },
    wood: { type: 'texture', default: 'oak_bark', description: 'Texture of the logs' },
    mitre: { type: 'json', default: [0, 0], description: 'Turn of the wall in degrees at the -X and +X ends, so platforms meet cleanly in corners (90 = right angle)' },
  },
  presets: {
    fort: { description: 'High with platform', params: { height: 4 } },
    camp: { description: 'Low and simple', params: { height: 2.4, walkway: false } },
    spiked: { description: 'With leaning stakes outside', params: { stakes: true } },
  },
  footprint: (p) => ({ width: p.length, depth: p.stakes ? 3.2 : p.walkway ? 2.8 : 0.8, height: p.height + 0.7 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(LOG, 'Palisade'), hx = Math.round(p.length / 0.2), H = b.v(p.height), rng = ctx.rng;
    b.part('logs');
    const n = Math.max(1, Math.round((2 * hx) / 3.2));
    // a solid core closes the thin gaps between logs
    b.box([-hx, 0, -1], [hx, H - 5, 1], shaded(p.wood, 0.7));
    for (let i = 0; i < n; i++) log(b, Math.min(hx - 3, Math.round(-hx + (i * 2 * hx) / n)), 0, H + rng.int(-3, 2), tone(rng, p.wood));
    b.part('beams');
    for (const y of [Math.round(H * 0.28), Math.round(H * 0.7)]) b.box([-hx, y, -3], [hx, y + 2, -1], 'oak_beam').box([-hx, y, 2], [hx, y + 1, 3], 'hay');
    if (p.walkway && H >= 26) {
      const deck = H - 13;
      b.part('platform').box([-hx, deck - 1, -13], [hx, deck, -1], 'oak_floor').box([-hx, deck - 3, -13], [hx, deck - 1, -11], 'oak_beam');
      const posts = Math.max(1, Math.round((2 * hx) / 26));
      for (let i = 0; i < posts; i++) { const x = Math.round(-hx + ((i + 0.5) * 2 * hx) / posts); b.box([x - 1, 0, -13], [x + 1, deck - 3, -11], 'oak_beam').line([x, deck - 9, -11], [x, deck - 3, -3], 0.7, 0.7, 'oak_beam'); }
      const turns = Array.isArray(p.mitre) ? p.mitre : [];
      [-1, 1].forEach((side, i) => {
        const k = Math.tan((Math.max(0, Math.min(140, Number(turns[i]) || 0)) * Math.PI) / 360);
        if (k > 0) b.op({ op: 'extrude', axis: 'y', points: [[side * (hx + 3 - k * 3), -3], [side * (hx + 3 - k * 16), -16], [side * (hx + 20), -16], [side * (hx + 20), -3]], start: 0, end: deck, mode: 'carve' });
      });
      b.anchor('guard', 'spawn', [0, deck, -6], 0);
    }
    if (p.stakes) { b.part('stakes'); for (let x = -hx + 5; x < hx - 3; x += 9) b.line([x, 0, 5], [x, 13, 14], 1, 0.6, tone(rng, p.wood)); }
    return finish(b);
  },
});

export const palisadePost = defineModel({
  id: 'palisade-post', name: 'Palisade corner post', category: 'fortress',
  description: 'Thick bundle of tied logs that closes the corner between two palisade pieces at any angle.',
  tags: ['wall', 'wood', 'corner', 'camp'],
  params: { height: { type: 'number', default: 4.1, min: 2, max: 7, description: 'Height in metres' }, wood: { type: 'texture', default: 'oak_bark', description: 'Texture of the logs' } },
  presets: { fort: { description: 'For the high palisade', params: { height: 4.7 } }, camp: { description: 'For the low palisade', params: { height: 3 } } },
  footprint: (p) => ({ width: 1.1, depth: 1.1, height: p.height + 0.8 }),
  build(p) {
    const b = new BlueprintBuilder(LOG, 'Palisade post'), H = b.v(p.height);
    b.part('logs').cylinder([-0.5, 0, -0.5], H, 4.6, p.wood).cylinder([-0.5, H, -0.5], 6, 4, '#C9A36B', { radiusTop: 0.6 });
    b.part('ropes'); for (const y of [Math.round(H * 0.3), Math.round(H * 0.72), H - 3]) b.cylinder([-0.5, y, -0.5], 2, 5.2, 'hay', { hollow: 1 });
    return finish(b);
  },
});

export const palisadeGate = defineModel({
  id: 'palisade-gate', name: 'Palisade gate', category: 'fortress',
  description: 'Wooden gate for palisades: two log pylons, a guarded bridge over the passage and open plank doors. Passage 4 m wide.',
  tags: ['gate', 'wood', 'entrance', 'camp', 'fort'],
  params: {
    height: { type: 'number', default: 4.6, min: 4.4, max: 7, description: 'Height of the bridge over the passage in metres (clear height is about 0.4 less)' },
    roof: { type: 'boolean', default: true, description: 'Small roof over the bridge' },
    closed: { type: 'boolean', default: false, description: 'Doors shut' },
  },
  presets: { fort: { description: 'Roofed and open', params: {} }, simple: { description: 'Without roof', params: { roof: false } }, shut: { description: 'Doors closed', params: { closed: true } } },
  footprint: (p) => ({ width: 7.6, depth: 5, height: p.height + (p.roof ? 4 : 1.6) }),
  build(p) {
    const b = new BlueprintBuilder(LOG, 'Palisade gate'), H = b.v(p.height), g = 20, w = 34, d = 11;
    b.part('pylons');
    for (const x of [g, w - 4]) b.box([x, 0, d - 4], [x + 4, H + 11, d], 'oak_bark', { mirror: 'xz' });
    b.box([g + 1, 0, -d + 1], [w - 1, H, d - 1], 'log_wall', { mirror: 'x' });
    for (const y of [12, 30]) b.box([g, y, d - 4], [w, y + 2, d + 1], 'oak_beam', { mirror: 'xz' });
    b.part('bridge').box([-w, H - 3, -d], [w, H - 1, d], 'oak_beam').box([-w, H - 1, -d], [w, H, d], 'oak_floor');
    b.part('parapet').box([-w, H, d - 1], [w, H + 9, d + 1], 'oak_boards').box([-w, H + 9, d - 1], [w, H + 10, d + 1], 'oak_beam').box([-w, H + 7, -d], [w, H + 9, -d + 1], 'oak_beam');
    for (let x = -w + 6; x < w - 4; x += 8) b.carve([x, H + 6, d - 1], [x + 4, H + 10, d + 1]);
    if (p.roof) b.part('roof').box([w - 4, H, d - 4], [w, H + 24, d], 'oak_beam', { mirror: 'xz' }).roof('gable', [-w - 3, -d - 4], [w + 3, d + 4], H + 22, 13, 'wood_shingles', { ridge: 'x', thickness: 2, gableTex: 'oak_boards' });
    b.part('doors');
    if (p.closed) b.box([-g, 0, 4], [g, H - 3, 6], 'oak_boards').box([-g, 8, 6], [g, 10, 7], 'dark_iron').box([-g, 30, 6], [g, 32, 7], 'dark_iron').carve([-1, 0, 6], [1, H - 3, 7]);
    else b.box([g, 0, -d - 13], [g + 2, H - 6, -d], 'oak_boards', { mirror: 'x' }).box([g - 1, 8, -d - 12], [g, 10, -d], 'dark_iron', { mirror: 'x' }).box([g - 1, 30, -d - 12], [g, 32, -d], 'dark_iron', { mirror: 'x' });
    b.part('trophy').box([-3, H + 2, d + 1], [3, H + 7, d + 2], 'bone').box([-2, H, d + 1], [2, H + 2, d + 2], 'bone').box([1, H + 3, d + 1], [2, H + 5, d + 2], '#2A2320', { mirror: 'x' }).box([3, H + 6, d + 1], [7, H + 7, d + 2], 'bone', { mirror: 'x' }).box([6, H + 7, d + 1], [7, H + 10, d + 2], 'bone', { mirror: 'x' });
    b.anchor('gate', 'door', [0, 0, d], 0).anchor('guard', 'spawn', [0, H, 0], 0).anchor('ladder', 'interact', [w + 2, 0, -d], 180);
    return finish(b);
  },
});
