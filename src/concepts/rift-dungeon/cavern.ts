import { defineModel } from '../../core/registry.js';
import type { Rng } from '../../core/rng.js';
import type { Vec2, Vec3 } from '../../core/types.js';
import { rotate2 } from '../../core/math.js';
import { cavernRadius, circle, CORRIDOR, FLOORS, NICHES, quad, RIFT, RIFT_LEVELS as L, RIFT_SIZE, SPIRE, WALKS, WELL, type Floor } from './plan.js';
import { Shaper } from './kit.js';

const SKYLIGHT = { x: -13, z: -6 }, ROCK = 'abyss_rock', WALL = 4, N = 72;
const loop = (y: number, extra: number): Vec2[] => Array.from({ length: N }, (_, i) => {
  const a = (i / N) * Math.PI * 2, r = cavernRadius(a, y) + extra, x = Math.cos(a) * r, z = Math.sin(a) * r;
  return [Math.max(-RIFT_SIZE.width / 2, Math.min(RIFT_SIZE.width / 2, x)), Math.max(-RIFT_SIZE.depth / 2, Math.min(RIFT_SIZE.depth / 2, z))];
});

export const riftCavern = defineModel({
  id: 'rift-cavern', name: 'Rift cavern', category: 'cave',
  description: 'Rock of the rift dungeon: a cavern 94 m wide and 42 m high with two openings to the sky, a flooded abyss, cliffs and niches. Only makes sense together with rift-walkways; use the composer rift-dungeon.',
  tags: ['cave', 'dungeon', 'abyss', 'concept'],
  params: { open: { type: 'boolean', default: false, description: 'Leaves out the ceiling and the front wall, to look at it like a diorama' } },
  presets: { diorama: { description: 'Without ceiling and front wall', params: { open: true } } },
  footprint: () => ({ ...RIFT_SIZE }),
  build(p, { rng }) {
    const s = new Shaper(0.5, 'Rift cavern'), top = p.open ? 24 : L.ceiling;
    s.part('bed').prism(loop(0, WALL), 0, 0.5, ROCK);
    s.part('walls');
    for (let y = 0; y < top;) { const h = y < 20 ? rng.pick([1, 1.5, 2]) : 1, to = Math.min(top, y + h); s.prism(loop(y, WALL), y, to, ROCK, {}, loop(y + h / 2 + rng.range(-1, 1), 0)); y = to; }
    if (!p.open) s.part('ceiling').prism(loop(L.ceiling, WALL), L.ceiling, L.ceiling + 3, ROCK);
    buttresses(s, rng.fork('walls'), top, p.open);
    if (!p.open) {
      stalactites(s, rng.fork('roof'));
      s.part('skylights');
      for (const [x, z, r] of [[SKYLIGHT.x, SKYLIGHT.z, 6], [RIFT.x, RIFT.z, 6.5]] as const) for (let k = 0; k < 3; k++) s.cone([x + rng.range(-2, 2), 34, z + rng.range(-2, 2)], 14, r * rng.range(0.6, 0.8), r * rng.range(0.9, 1.1), ROCK, { mode: 'carve' });
    }
    if (!p.open) roots(s, rng.fork('roots'));
    // no boulder in the way of a path
    s.part('clearance');
    for (const f of FLOORS) s.carve(f.points, f.y, f.y + 4);
    for (const w of WALKS) for (let i = 0; i + 1 < w.points.length; i++) { const a = w.points[i]!, b = w.points[i + 1]!; s.carve(quad([a[0], a[2]], [b[0], b[2]], w.width + 1), Math.min(a[1], b[1]), Math.max(a[1], b[1]) + 3.5); }
    for (const f of FLOORS) if (f.mass) { s.part(`rock-${f.id}`); mass(s, f, rng.fork(f.id)); }
    spire(s, rng.fork('spire'), top);
    s.part('niches');
    for (const n of NICHES) {
      const [dx, dz] = rotate2(0, 1, n.facing), box = (w: number): Vec2[] => quad([n.x + dx * 1.5, n.z + dz * 1.5], [n.x - dx * n.depth, n.z - dz * n.depth], w);
      s.carve(box(n.width), n.y, n.y + n.height - 1).carve(box(n.width - 1), n.y, n.y + n.height - 0.5).carve(box(n.width - 2), n.y, n.y + n.height);
    }
    s.carve([[CORRIDOR.x0, CORRIDOR.z0], [CORRIDOR.x1, CORRIDOR.z0], [CORRIDOR.x1, CORRIDOR.z1], [CORRIDOR.x0, CORRIDOR.z1]], CORRIDOR.y, CORRIDOR.y + CORRIDOR.height);
    // rubble in the water
    s.part('rubble');
    for (let i = 0; i < 46; i++) {
      const a = rng.range(0, Math.PI * 2), r = rng.range(8, 42), x = Math.cos(a) * r, z = Math.sin(a) * r, k = rng.range(0.7, 2);
      if (Math.hypot(x - WELL.x, z - WELL.z) < 8 || nearLowPath(x, z)) continue;
      s.ball([x, 0, z], [k * 1.3, k, k], ROCK, { mode: 'fill', noise: 0.4, noiseScale: 3, noiseSeed: i });
    }
    veins(s, rng.fork('veins'), top);
    if (p.open) { const w = RIFT_SIZE.width; s.part('cutaway').carve([[-w, 41], [w, 41], [w, 80], [-w, 80]], 0.5, 60); }
    // nothing outside the footprint or under the floor
    const ex = RIFT_SIZE.width / 2, ez = RIFT_SIZE.depth / 2, strip = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number): void => { s.carve([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1); };
    s.part('trim');
    strip(ex, -ez - 8, ex + 8, ez + 8, -6, 50); strip(-ex - 8, -ez - 8, -ex, ez + 8, -6, 50); strip(-ex, ez, ex, ez + 8, -6, 50); strip(-ex, -ez - 8, ex, -ez, -6, 50); strip(-ex, -ez, ex, ez, -6, 0);
    s.part('water').b.solid(false); s.prism(loop(0, 0.5), L.water - 0.5, L.water, 'abyss_water', { mode: 'fill' });
    return s.b.done();
  },
});

/** Cliff under a floor, in strata that do not line up. */
function mass(s: Shaper, f: Floor, rng: Rng): void {
  const { bottom, flare } = f.mass!, cx = f.points.reduce((n, p) => n + p[0], 0) / f.points.length, cz = f.points.reduce((n, p) => n + p[1], 0) / f.points.length, points: Vec2[] = [];
  f.points.forEach((a, i) => { const b = f.points[(i + 1) % f.points.length]!, n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.5)); for (let k = 0; k < n; k++) points.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });
  for (let y = f.y - 0.5; y > bottom;) {
    const from = Math.max(bottom, y - rng.pick([0.5, 1, 1, 1.5])), depth = f.y - y, phase = rng.range(0, 6);
    const ring = points.map(([x, z], i): Vec2 => {
      const d = Math.hypot(x - cx, z - cz) || 1, out = flare * depth + Math.min(1, depth) * (0.35 * Math.sin(i * 1.3 + phase * 0.5) + 0.3 * Math.sin(i * 0.47 + y * 0.35) + rng.range(-0.2, 0.15)), k = Math.max(0.15, 1 + out / d);
      return [cx + (x - cx) * k, cz + (z - cz) * k];
    });
    s.prism(ring, from, y, ROCK, {}, f.hole && circle(f.hole.x, f.hole.z, f.hole.radius + rng.range(-0.3, 0.4) + depth * 0.1, 20));
    y = from;
  }
}
function spire(s: Shaper, rng: Rng, top: number): void {
  s.part('spire');
  const { x, z, radius } = SPIRE;
  for (let y: number = L.lookout; y < top;) { const h = rng.pick([1, 1.5, 2]), t = (y - L.lookout) / (L.ceiling - L.lookout), r = radius * (1 - 1.1 * t + 1.9 * t * t) + rng.range(-0.3, 0.3); s.prism(circle(x + rng.range(-0.3, 0.3), z + rng.range(-0.3, 0.3), r, 16, 0.08), y, Math.min(top, y + h), ROCK, { mode: 'fill' }); y += h; }
  for (let i = 0; i < 4; i++) { const a = -0.7 + i * 0.6; s.part('roots').tube([[x + Math.cos(a) * radius * 1.3, L.lookout, z + Math.sin(a) * radius * 1.3], [x + Math.cos(a) * radius, L.lookout + 6, z + Math.sin(a) * radius], [x + Math.cos(a + 0.5) * radius * 0.9, L.lookout + 9, z + Math.sin(a + 0.5) * radius * 0.9]], 0.3, 0.25, 'dead_root'); }
}
function buttresses(s: Shaper, rng: Rng, top: number, open: boolean): void {
  s.part('buttresses');
  for (let i = 0; i < 30; i++) {
    const a = ((i + rng.range(-0.3, 0.3)) / 30) * Math.PI * 2, y = rng.range(2, top - 5), r = cavernRadius(a, y) + 1, k = rng.range(3, 5.5);
    if (open && Math.sin(a) > 0.6) continue;
    s.ball([Math.cos(a) * r, y, Math.sin(a) * r], [k, k * rng.range(1.2, 2), k], ROCK, { mode: 'fill', noise: 0.5, noiseScale: 5, noiseSeed: i });
  }
}
function stalactites(s: Shaper, rng: Rng): void {
  s.part('stalactites');
  for (let i = 0; i < 110; i++) {
    const a = rng.range(0, Math.PI * 2), y = rng.range(29, 42), r = y > 41 ? rng.range(0, 17) : cavernRadius(a, y) - 0.5, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x - RIFT.x, z - RIFT.z) < 7 || Math.hypot(x - SKYLIGHT.x, z - SKYLIGHT.z) < 6) continue;
    const len = rng.range(2, 7), w = rng.range(0.7, 1.7);
    s.cone([x, y - len, z], len + 2, 0.3, w, ROCK, { mode: 'fill' });
  }
}
/** Dry roots around the openings, and thick ones over the corner of the lookout. */
function roots(s: Shaper, rng: Rng): void {
  s.part('roots').b.solid(false);
  for (const [cx, cz, r] of [[SKYLIGHT.x, SKYLIGHT.z, 6], [RIFT.x, RIFT.z, 7]] as const) for (let i = 0; i < 24; i++) {
    const a = rng.range(0, 6.283), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, len = rng.range(2, 9), sway = rng.range(-1, 1);
    s.tube([[x, 42.5, z], [x + sway * 0.4, 42 - len * 0.5, z + sway * 0.3], [x + sway, 42 - len, z]], 0.25, 0.25, 'dead_root');
  }
  for (let i = 0; i < 5; i++) s.tube([[-45, 27 + i * 1.3, 22 - i * 1.5], [-39, 25 + i, 21 - i], [-33, 28 + i * 1.2, 20 - i * 2], [-28, 36 + i, 17 - i * 3]], 0.5, 0.3, 'dead_root');
}
/** Cracks that glow, climbing the walls; more of them near the rift. */
function veins(s: Shaper, rng: Rng, top: number): void {
  s.part('veins');
  for (let i = 0; i < 22; i++) {
    let a = i < 8 ? rng.range(-1.1, -0.2) : rng.range(0, Math.PI * 2), y = rng.range(4, top - 12);
    const crack: Vec3[] = [];
    for (let k = 0; k < 12 && y < top - 1; k++) { const r = cavernRadius(a, y) + 0.4; crack.push([Math.cos(a) * r, y, Math.sin(a) * r]); a += rng.range(-0.045, 0.045); y += rng.range(0.7, 1.8); }
    // paints only what is there: the face of the wall
    if (crack.length > 2) s.tube(crack, 0.7, 0.5, i % 4 === 0 ? 'rift_violet' : 'rift_cyan', { mode: 'paint' });
  }
}
const nearLowPath = (x: number, z: number): boolean => WALKS.some((w) => w.points.some((p, i) => {
  const b = w.points[i + 1];
  if (!b || Math.min(p[1], b[1]) > 6) return false;
  const dx = b[0] - p[0], dz = b[2] - p[2], t = Math.min(1, Math.max(0, ((x - p[0]) * dx + (z - p[2]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - p[0] - dx * t, z - p[2] - dz * t) < 5;
}));
