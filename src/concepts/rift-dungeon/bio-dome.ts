import { defineModel } from '../../core/registry.js';
import type { Vec3 } from '../../core/types.js';
import { circle } from './plan.js';
import { Shaper } from './kit.js';

export const bioDome = defineModel({
  id: 'bio-dome', name: 'Organic dome', category: 'building',
  description: 'Cracked dome grown from bone, with ribs and a round iris door on +Z. Inside, a growth chamber with pods around a basin. A closed iris blocks the way, so add `sideDoor` to let people in on +X.',
  tags: ['dome', 'bone', 'organic', 'chamber', 'iris', 'concept'],
  params: {
    radius: { type: 'number', default: 6.5, min: 4, max: 9, description: 'Radius in metres' },
    iris: { type: 'enum', default: 'open', options: ['open', 'closed'], description: 'Diaphragm of the round door' },
    sideDoor: { type: 'boolean', default: false, description: 'Small round door on +X' },
    cracked: { type: 'boolean', default: true, description: 'Broken hole in the roof' },
    light: { type: 'enum', default: 'amber', options: ['amber', 'cyan'], description: 'Light of the pods' },
  },
  presets: { sealed: { description: 'Great dome with its iris closed', params: { radius: 8, iris: 'closed', sideDoor: true } }, cold: { description: 'Small, with cold light', params: { radius: 4.5, light: 'cyan' } } },
  footprint: (p) => ({ width: p.radius * 2.5, depth: p.radius * 2.5, height: p.radius * 1.15 }),
  build(p, { rng }) {
    const s = new Shaper(0.25, 'Organic dome'), R = p.radius, CY = R * 0.22, V = R * 0.86, glow = p.light === 'amber' ? 'rift_amber' : 'rift_cyan', hex = p.light === 'amber' ? '#ffab52' : '#4fd8dc';
    const on = (a: number, e: number, k = 1): Vec3 => [Math.cos(a) * Math.cos(e) * R * k, Math.max(0, CY + Math.sin(e) * V * k), Math.sin(a) * Math.cos(e) * R * k];
    s.part('shell').ball([0, CY, 0], [R, V, R], 'dome_shell');
    s.part('ribs');
    const n = Math.round(R * 1.7);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.283 + rng.range(-0.1, 0.1), bend = rng.range(-0.35, 0.35), line: Vec3[] = [];
      for (let j = 0; j <= 7; j++) { const t = j / 7; line.push(on(a + bend * t, -0.25 + t * 1.55, 1.01)); }
      s.tube(line, 0.4, 0.24, k % 3 ? 'calcified_bone' : 'old_bone');
      // branches that join the next rib
      if (k % 2) { const e = rng.range(0.35, 0.8), d = 6.283 / n; s.tube([on(a, e, 1.01), on(a + d * 0.5, e + 0.14, 1.02), on(a + d, e - 0.05, 1.01)], 0.24, 0.24, 'old_bone'); }
      // feet, none in front of a door
      if (!(Math.sin(a) > 0 && Math.abs(Math.cos(a)) * R < R * 0.42 + 0.9) && !(p.sideDoor && Math.cos(a) > 0 && Math.abs(Math.sin(a)) * R < 2.2)) s.tube([on(a, 0.25, 1.02), [Math.cos(a) * R * 1.1, R * 0.16, Math.sin(a) * R * 1.1], [Math.cos(a) * R * 1.17, 0, Math.sin(a) * R * 1.17]], 0.34, 0.46, 'calcified_bone');
    }
    s.part('chamber').ball([0, CY, 0], [R - 0.75, V - 0.75, R - 0.75], 'stone', { mode: 'carve' });
    s.carve([[-R * 2, -R * 2], [R * 2, -R * 2], [R * 2, R * 2], [-R * 2, R * 2]], -R, 0);
    if (p.cracked) { const a = rng.range(3.6, 5.4); s.part('crack').ball(on(a, 0.85), [R * 0.3, R * 0.26, R * 0.22], 'stone', { mode: 'carve', noise: 0.9, noiseScale: 3, noiseSeed: rng.int(1, 999) }); }
    s.part('floor').prism(circle(0, 0, R * 0.96, 28), 0, 0.25, 'abyss_floor');
    // the portal: a drum that leaves the dome, with rings of bone
    const pr = p.iris === 'closed' ? R * 0.42 : Math.max(1.6, R * 0.33), cy = p.iris === 'closed' ? pr + 0.5 : pr + 0.05, z = R * 1.02;
    const ring = (r: number, zz: number): Vec3[] => Array.from({ length: 21 }, (_, i) => [Math.cos((i / 20) * 6.283) * r, Math.max(0.1, cy + Math.sin((i / 20) * 6.283) * r), zz]);
    s.part('portal').b.cylinder([0, Math.round(s.b.v(cy)), s.b.v(R * 0.72)], s.b.v(z - R * 0.72), s.b.v(pr + 0.6), 'old_bone', { axis: 'z', hollow: s.b.v(0.6) });
    s.tube(ring(pr + 0.45, z), 0.42, 0.42, 'calcified_bone').tube(ring(pr + 0.95, z - 0.5), 0.3, 0.3, 'old_bone');
    s.part('opening').b.cylinder([0, s.b.v(cy), s.b.v(R * 0.45)], s.b.v(R * 0.72), s.b.v(pr), 'stone', { axis: 'z', mode: 'carve' });
    s.carve([[-R * 2, -R * 2], [R * 2, -R * 2], [R * 2, R * 2], [-R * 2, R * 2]], -R, 0);
    s.prism([[-pr * 0.8, R * 0.5], [pr * 0.8, R * 0.5], [pr * 0.8, z + 0.3], [-pr * 0.8, z + 0.3]], 0, 0.25, 'abyss_floor');
    // the rings of the portal must not become a threshold
    if (p.iris === 'open') s.carve([[-pr * 0.62, R * 0.5], [pr * 0.62, R * 0.5], [pr * 0.62, z + 1], [-pr * 0.62, z + 1]], 0.25, cy);
    s.part('iris');
    const leaves = 12, closed = p.iris === 'closed', eye = closed ? 0.16 : 0.86;
    if (closed) s.b.cylinder([0, s.b.v(cy), s.b.v(z - 0.75)], 1, s.b.v(pr), 'iris_blade', { axis: 'z' });
    for (let k = 0; k < leaves; k++) {
      const a = (k / leaves) * 6.283, line: Vec3[] = [];
      for (let j = 0; j <= 5; j++) { const t = j / 5, r = pr * (1 - (1 - eye) * t), e = a + t * (closed ? 1.15 : 0.35); line.push([Math.cos(e) * r, cy + Math.sin(e) * r, z - 0.4]); }
      if (closed || Math.sin(a) > -0.3) s.tube(line, 0.2, 0.13, closed ? 'chitin' : 'iris_blade');
    }
    if (closed) s.ball([0, cy, z - 0.45], [0.4, 0.4, 0.25], glow);
    if (p.sideDoor) {
      const arch: Vec3[] = Array.from({ length: 13 }, (_, i) => [R * 1.05, Math.max(0, 1.3 + Math.sin((i / 12) * 6.283) * 1.6), Math.cos((i / 12) * 6.283) * 1.6]);
      s.part('side-door').tube(arch, 0.34, 0.34, 'calcified_bone').bore([R * 0.7, 1.45, 0], [R * 1.3, 1.45, 0], 1.25);
      s.prism([[R * 0.7, -1], [R * 1.1, -1], [R * 1.1, 1], [R * 0.7, 1]], 0, 0.25, 'abyss_floor');
      s.b.anchor('side-door', 'door', [s.b.v(R * 1.15), 1, 0], 90);
    }
    s.part('pods');
    const pods = R > 6 ? 5 : 3;
    for (let k = 0; k < pods; k++) {
      const a = Math.PI * (1.12 + (0.76 * k) / (pods - 1)), d = R * 0.66, x = Math.cos(a) * d, zz = Math.sin(a) * d;
      s.cone([x, 0.25, zz], 0.5, 0.8, 0.6, 'chitin').ball([x, 1.6, zz], [0.55, 1, 0.55], glow).tube([[x, 2.5, zz], [x * 1.06, 3.1, zz * 1.06], [x * 1.1, R * 0.62, zz * 1.1]], 0.25, 0.2, 'chitin');
      for (const e of [0, 2.1, 4.2]) s.tube([[x + Math.cos(e) * 0.65, 0.5, zz + Math.sin(e) * 0.65], [x + Math.cos(e) * 0.75, 1.6, zz + Math.sin(e) * 0.75], [x, 2.6, zz]], 0.15, 0.15, 'old_bone');
    }
    s.part('basin').cone([0, 0.25, 0], 0.5, 1.1, 1.3, 'old_bone', { hollow: 0.35 }).cone([0, 0.25, 0], 0.25, 0.8, 0.8, glow);
    s.light('pods', [0, 2.4, -R * 0.25], hex);
    s.b.anchor('entrance', 'door', [0, 1, s.b.v(R * 1.15)], 0);
    return s.b.done();
  },
});
