import { defineModel } from '../../core/registry.js';
import type { Vec3 } from '../../core/types.js';
import { Shaper } from './kit.js';

const COLORS = ['rift_violet', 'rift_blue', 'rift_cyan', 'rift_amber'] as const;

export const realityRift = defineModel({
  id: 'reality-rift', name: 'Reality rift', category: 'cave',
  description: 'Vertical tear of violet, blue, cyan and amber light with lightning around it and pieces of stone floating nearby. People walk through the light but not through the stones.',
  tags: ['magic', 'rift', 'portal', 'light', 'crystal', 'concept'],
  params: {
    height: { type: 'number', default: 42, min: 5, max: 45, description: 'Height in metres' },
    width: { type: 'number', default: 2.2, min: 0.8, max: 3, description: 'Widest half of the tear in metres' },
    debris: { type: 'int', default: 46, min: 0, max: 80, description: 'Floating stones' },
    debrisAt: { type: 'number', default: 0.48, min: 0, max: 1, description: 'Height of the densest stones, as a part of the total' },
  },
  presets: { small: { description: 'Small tear for a room', params: { height: 7, width: 0.9, debris: 10 } } },
  footprint: (p) => ({ width: p.width * 7, depth: p.width * 7, height: p.height }),
  build(p, { rng }) {
    const s = new Shaper(0.25, 'Reality rift'), H = p.height, W = p.width, n = Math.ceil(H / 2.2), spine: Vec3[] = [];
    for (let j = 0; j <= n; j++) spine.push([rng.range(-0.5, 0.5) * W, (j / n) * H, rng.range(-0.3, 0.3) * W]);
    const at = (t: number): Vec3 => { const u = Math.min(n - 0.001, Math.max(0, t * n)), i = Math.floor(u), a = spine[i]!, b = spine[i + 1]!; return [a[0] + (b[0] - a[0]) * (u - i), t * H, a[2] + (b[2] - a[2]) * (u - i)]; };
    // ribbons around the spine, thicker at the height of the plazas
    s.part('light').b.solid(false);
    const swell = (t: number): number => 0.45 + 0.75 * Math.exp(-(((t - 0.42) / 0.24) ** 2));
    for (let k = 0; k < 9; k++) {
      const phase = rng.range(0, 6.283), turn = rng.range(3, 7) * rng.pick([-1, 1]), line: Vec3[] = [];
      for (let j = 0; j <= n * 2; j++) { const t = j / (n * 2), c = at(t), d = W * swell(t) * rng.range(0.35, 0.85), a = phase + t * turn; line.push([c[0] + Math.cos(a) * d, c[1], c[2] + Math.sin(a) * d]); }
      const cut = Math.floor(rng.range(0, 0.25) * line.length), part = line.slice(cut, line.length - Math.floor(rng.range(0, 0.2) * line.length));
      s.tube(part, 0.42, 0.25, COLORS[k % 4]!);
    }
    s.tube(spine, 0.5, 0.35, 'rift_core');
    s.part('lightning').b.solid(false);
    for (let k = 0; k < 20; k++) {
      let q = at(rng.range(0.12, 0.8)); const a = rng.range(0, 6.283), line: Vec3[] = [q];
      for (let j = 0; j < 4; j++) { q = [q[0] + Math.cos(a + rng.range(-0.7, 0.7)) * W * 0.68, Math.min(H, Math.max(0, q[1] + rng.range(-0.6, 1.1) * W * 0.6)), q[2] + Math.sin(a + rng.range(-0.7, 0.7)) * W * 0.68]; line.push(q); }
      s.tube(line, 0.2, 0.12, COLORS[(k * 3 + 1) % 4]!);
    }
    s.part('debris');
    for (let k = 0; k < p.debris; k++) {
      const a = rng.range(0, 6.283), d = W * rng.range(1.1, 2.9), t = Math.min(0.95, Math.max(0.03, p.debrisAt + (rng.next() + rng.next() - 1) * 0.42)), r = Math.min(W * 0.34, rng.range(0.2, 0.85));
      s.ball([Math.cos(a) * d, t * H, Math.sin(a) * d], [r * rng.range(0.8, 1.3), r * rng.range(0.6, 1.1), r], k % 5 ? 'abyss_rock' : 'old_bone', { mode: 'fill', noise: 0.5, noiseScale: 2, noiseSeed: k });
    }
    s.light('rift-low', [0, H * 0.1, 0], '#5e9bff').light('rift-middle', [0, H * 0.42, 0], '#b07cff').light('rift-high', [0, H * 0.75, 0], '#62dfe0');
    return s.b.done();
  },
});
