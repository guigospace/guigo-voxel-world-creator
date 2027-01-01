import { defineModel } from '../../core/registry.js';
import { insidePolygon2, lerp, rotate2 } from '../../core/math.js';
import type { Rng } from '../../core/rng.js';
import type { Vec2, Vec3 } from '../../core/types.js';
import { BASIN, cavernRadius, circle, continues, FLOORS, NICHES, quad, RIFT, RIFT_LEVELS as L, RIFT_SIZE, WALKS, WELL, type Floor, type Walk } from './plan.js';
import { Shaper } from './kit.js';

const FLOOR = 'abyss_floor', BONE = 'calcified_bone', OLD = 'old_bone', CHITIN = 'chitin', SLAB = 0.75;

export const riftWalkways = defineModel({
  id: 'rift-walkways', name: 'Rift walkways', category: 'cave',
  description: 'Everything people walk on in the rift dungeon: plazas with wells, arched causeways, stairs, hanging bridges and a dry aqueduct with amber resin. Goes inside rift-cavern; use the composer rift-dungeon.',
  tags: ['dungeon', 'bridge', 'stairs', 'bone', 'concept'],
  params: { decay: { type: 'number', default: 0.35, min: 0, max: 0.9, description: 'How much of the railings is missing' }, resin: { type: 'boolean', default: true, description: 'Dried amber resin over the aqueduct' } },
  footprint: () => ({ ...RIFT_SIZE }),
  build(p, { rng }) {
    const s = new Shaper(0.25, 'Rift walkways');
    for (const f of FLOORS) if (!f.virtual) s.part(f.id).prism(f.points, f.y - 0.5, f.y, FLOOR, {}, f.hole && circle(f.hole.x, f.hole.z, f.hole.radius, 24));
    wellPlaza(s); basinPlaza(s, rng.fork('basin')); crater(s, rng.fork('crater'));
    for (const w of WALKS) { s.part(w.id); if (w.style === 'hanging') hanging(s, w, rng.fork(w.id)); else causeway(s, w, rng.fork(w.id)); }
    bigTrunk(s, rng.fork('trunk'));
    s.part('railings');
    const rail = rng.fork('rails');
    for (const f of FLOORS) if (f.y > 6) f.points.forEach((a, i) => { const b = f.points[(i + 1) % f.points.length]!; railing(s, [a[0], f.y, a[1]], [b[0], f.y, b[1]], f.id, p.decay, rail); });
    for (const w of WALKS) if (w.style !== 'hanging') for (let i = 0; i + 1 < w.points.length; i++) {
      const a = w.points[i]!, b = w.points[i + 1]!, q = quad([a[0], a[2]], [b[0], b[2]], w.width - 0.5);
      railing(s, [q[0]![0], a[1], q[0]![1]], [q[1]![0], b[1], q[1]![1]], w.id, p.decay, rail); railing(s, [q[3]![0], a[1], q[3]![1]], [q[2]![0], b[1], q[2]![1]], w.id, p.decay, rail);
    }
    // inside the rock the walls do that job
    s.part('niche-frames');
    for (const n of NICHES) {
      const [dx, dz] = rotate2(0, 1, n.facing), [rx, rz] = rotate2(1, 0, n.facing), hw = n.width / 2 + 0.25, arch: Vec3[] = [];
      for (let k = 0; k <= 10; k++) { const t = (k / 10) * Math.PI, u = -Math.cos(t) * hw, v = n.y + n.height - hw + Math.sin(t) * (hw + 0.2); arch.push([n.x + rx * u + dx * 0.5, v, n.z + rz * u + dz * 0.5]); }
      s.tube([[arch[0]![0], n.y, arch[0]![2]], ...arch, [arch[10]![0], n.y, arch[10]![2]]], 0.38, 0.38, OLD);
    }
    for (const f of FLOORS) if (f.mass?.bottom === 0 && f.y > 6) cliffRibs(s, f, rng.fork(`ribs-${f.id}`));
    roots(s, rng.fork('roots'));
    if (p.resin) resin(s, rng.fork('resin'));
    return s.b.done();
  },
});

/** Steps or level slabs; `vault` hangs arches between the piers, `solid` fills down to `bottom`. */
function causeway(s: Shaper, w: Walk, rng: Rng): void {
  // round landings where the path turns; the steps begin after them
  const turns = w.points.map((p, i) => {
    const o = w.points[i - 1], n = w.points[i + 1];
    if (!o || !n) return false;
    const u = Math.atan2(p[2] - o[2], p[0] - o[0]) - Math.atan2(n[2] - p[2], n[0] - p[0]);
    return Math.cos(u) < 0.9;
  });
  w.points.forEach((a, i) => {
    const b = w.points[i + 1];
    if (turns[i] && b) s.prism(circle(a[0], a[2], w.width / 2, 16), w.style === 'solid' ? w.bottom! : a[1] - SLAB, a[1], FLOOR);
    if (!b) return;
    const rise = b[1] - a[1], len = Math.hypot(b[0] - a[0], b[2] - a[2]), steps = rise ? Math.round(Math.abs(rise) / 0.25) : Math.ceil(len / 0.5), spans = Math.max(1, Math.round(len / 9)), deep = Math.min(4, len / spans / 2), pad = w.width / 2 / len, from = rise && turns[i] ? pad : 0, to = rise && turns[i + 1] ? 1 - pad : 1;
    for (let k = 0; k < steps; k++) {
      const t0 = lerp(from, to, k / steps), t1 = lerp(from, to, (k + 1) / steps), m = (t0 + t1) / 2, y = rise ? a[1] + Math.sign(rise) * 0.25 * (rise > 0 ? k + 1 : k) : a[1], u = (m * spans) % 1, arch = len < 4 ? 0 : deep * (1 - Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)));
      // the torn end gets narrower and uneven
      const torn = w.broken && i === w.points.length - 2 && m > 1 - 2.5 / len ? rng.range(0.35, 0.9) : 1;
      const at = (t: number): Vec2 => [lerp(a[0], b[0], t), lerp(a[2], b[2], t)], q = quad(at(t0), at(t1), w.width * torn), bottom = w.style === 'solid' ? w.bottom! : y - SLAB - arch;
      if (w.style === 'vault') s.prism(quad(at(t0), at(t1), Math.max(1, w.width * torn - 0.5)), bottom, y - 0.5, OLD);
      else s.prism(q, bottom, y - 0.5, OLD);
      s.prism(q, y - 0.5, y, FLOOR);
    }
    if (w.style === 'vault' && w.piers !== false && len >= 4) for (let k = i === 0 ? 1 : 0; k <= spans; k++) {
      if (k === spans && (i < w.points.length - 2 || !w.broken)) continue;
      const t = Math.min(k / spans, w.broken ? 1 - 3 / len : 1); pier(s, lerp(a[0], b[0], t), lerp(a[2], b[2], t), lerp(a[1], b[1], t) - SLAB - 0.5, w.width * 0.36, rng);
    }
  });
}
/** Trunk of strands twisted together, wide at both ends. */
function pier(s: Shaper, x: number, z: number, top: number, r: number, rng: Rng): void {
  if (top < 2) return;
  s.cone([x, 0, z], top, r, r * 0.9, OLD, { mode: 'fill' });
  const turn = rng.range(0, 6), twist = rng.range(0.4, 0.9) * rng.pick([-1, 1]);
  for (let k = 0; k < 5; k++) {
    const line: Vec3[] = [];
    for (let j = 0; j <= 6; j++) { const t = j / 6, a = turn + (k / 5) * 6.283 + t * twist * 2, d = r * (0.95 + 1.1 * Math.abs(t - 0.55) ** 2.2 * 4); line.push([x + Math.cos(a) * d, t * top, z + Math.sin(a) * d]); }
    s.tube(line, 0.4, 0.34, BONE, { mode: 'fill' });
  }
}
/** Bridge of chitin that sags between its ends. */
function hanging(s: Shaper, w: Walk, rng: Rng): void {
  const a = w.points[0]!, b = w.points[1]!, len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.ceil(len / 0.3), sag = w.broken ? 0 : Math.min(1.2, len * 0.05), nx = -(b[2] - a[2]) / len, nz = (b[0] - a[0]) / len;
  const y = (t: number): number => lerp(a[1], b[1], t) - sag * 4 * t * (1 - t) - (w.broken ? 0.9 * Math.max(0, t - 0.5) ** 2 * 4 : 0), at = (t: number, side: number, up: number): Vec3 => [lerp(a[0], b[0], t) + nx * side, y(t) + up, lerp(a[2], b[2], t) + nz * side];
  for (let k = 0; k < n; k++) {
    const t0 = k / n, t1 = (k + 1) / n, h = Math.round(y((t0 + t1) / 2) * 4) / 4, torn = w.broken && t0 > 1 - 2 / len ? rng.range(0.3, 0.9) : 1;
    s.prism(quad([lerp(a[0], b[0], t0), lerp(a[2], b[2], t0)], [lerp(a[0], b[0], t1), lerp(a[2], b[2], t1)], w.width * torn), h - 0.5, h, k % 3 ? CHITIN : OLD);
  }
  const ts = Array.from({ length: 13 }, (_, i) => i / 12), hw = w.width / 2;
  for (const side of [-hw - 0.1, hw + 0.1]) {
    s.tube(ts.map((t) => at(t, side, -0.5)), 0.32, 0.24, CHITIN).tube(ts.map((t) => at(t, side, 1.05)), 0.13, 0.13, CHITIN);
    for (let d = 0.8; d < len - 0.3; d += 1.5) s.tube([at(d / len, side, -0.3), at(d / len, side, 1.3)], 0.13, 0.13, OLD);
    for (let d = 1; d < len; d += rng.range(1.5, 3)) s.tube([at(d / len, side, -0.7), at(d / len, side * 1.1, -0.7 - rng.range(0.5, 2.2))], 0.13, 0.13, 'dead_root');
  }
}
/** Posts like vertebrae and a rail between some of them. Left out where another path begins. */
function railing(s: Shaper, a: Vec3, b: Vec3, self: string, decay: number, rng: Rng): void {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(len / 1.8)), at = (t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const free = (q: Vec3): boolean => !continues(q[0], q[1], q[2], self, 0.5) && Math.hypot(q[0], q[2]) < cavernRadius(Math.atan2(q[2], q[0]), q[1]) - 0.5;
  for (let i = 0; i < n; i++) {
    const p = at(i / n), q = at((i + 1) / n);
    if (!free(p)) continue;
    const tall = rng.chance(0.25) ? 1.5 : 1;
    if (rng.chance(1 - decay * 0.5)) { s.tube([p, [p[0], p[1] + tall, p[2]]], 0.24, 0.18, BONE); if (tall > 1) s.ball([p[0], p[1] + tall, p[2]], [0.36, 0.3, 0.36], BONE); }
    if (rng.chance(1 - decay) && [0.25, 0.5, 0.75, 1].every((t) => free([lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)]))) s.tube([[p[0], p[1] + 0.8, p[2]], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 0.68, (p[2] + q[2]) / 2], [q[0], q[1] + 0.8, q[2]]], 0.13, 0.13, OLD);
  }
}
/** Plaza on a hollow stem: the well opens into a chamber at the level of the water. */
function wellPlaza(s: Shaper): void {
  const { x, z, radius, shaft } = WELL, top = L.ring;
  s.part('well-stem').cone([x, 0, z], top - 5, shaft, shaft - 0.3, OLD, { hollow: 1 }).cone([x, top - 5, z], 4.5, shaft - 0.3, 6.3, OLD, { hollow: 1.2 });
  for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283, e = a + 0.35; s.tube([[x + Math.cos(a) * (shaft + 0.9), 0, z + Math.sin(a) * (shaft + 0.9)], [x + Math.cos(a) * shaft, 5, z + Math.sin(a) * shaft], [x + Math.cos(e) * (shaft + 0.3), 8, z + Math.sin(e) * (shaft + 0.3)], [x + Math.cos(e) * 6.2, top - 0.6, z + Math.sin(e) * 6.2]], 0.42, 0.36, BONE); }
  s.prism(circle(x, z, shaft - 0.9), 0, L.low, FLOOR);
  s.part('well-doors').bore([x, L.low + 1.25, z], [x + 2, L.low + 1.25, z + 6.5], 1.3).bore([x, L.low + 1.25, z], [x + 5.2, L.low + 1.25, z - 4.6], 1.3);
  rim(s, 'well-rim', x, z, radius);
}
function basinPlaza(s: Shaper, rng: Rng): void {
  const { x, z, radius } = BASIN;
  s.part('basin-stem').cone([x, L.ring - 5, z], 4.5, 2.4, 6.8, OLD);
  pier(s, x, z, L.ring - 5, 2.3, rng);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283; s.tube([[x + Math.cos(a) * 2.4, L.ring - 5.5, z + Math.sin(a) * 2.4], [x + Math.cos(a) * 3.8, L.ring - 2.6, z + Math.sin(a) * 3.8], [x + Math.cos(a) * 6.7, L.ring - 0.7, z + Math.sin(a) * 6.7]], 0.36, 0.3, BONE); }
  s.part('basin-glow').cone([x, L.ring - 0.5, z], 0.25, radius, radius, 'rift_cyan');
  rim(s, 'basin-rim', x, z, radius);
  s.light('basin', [x, L.ring + 0.6, z], '#4fd8dc');
}
function rim(s: Shaper, part: string, x: number, z: number, r: number): void {
  s.part(part).cone([x, L.ring, z], 0.75, r + 0.7, r + 0.5, BONE, { hollow: 0.5 });
  for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283; s.tube([[x + Math.cos(a) * (r + 0.8), L.ring, z + Math.sin(a) * (r + 0.8)], [x + Math.cos(a) * (r + 0.4), L.ring + 0.9, z + Math.sin(a) * (r + 0.4)]], 0.28, 0.2, OLD); }
}
/** Spikes of rock pushed up around the rift and the piers that still hold the ring. */
function crater(s: Shaper, rng: Rng): void {
  s.part('crater-piers');
  for (const a of [0.4, 2.3, 4.2]) pier(s, RIFT.x + Math.cos(a) * 6.3, RIFT.z + Math.sin(a) * 6.3, L.ring - 2, 0.9, rng);
  s.part('crater-spikes');
  for (let k = 0; k < 15; k++) {
    const a = (k / 15) * 6.283 + rng.range(-0.1, 0.1), front = Math.sin(a) > 0.55, h = front ? rng.range(0.8, 1.6) : rng.range(2.5, 7), r = 5, x = RIFT.x + Math.cos(a) * r, z = RIFT.z + Math.sin(a) * r, lean = h * 0.25;
    s.tube([[x, L.ring - 0.5, z], [x - Math.cos(a) * lean * 0.3, L.ring + h * 0.5, z - Math.sin(a) * lean * 0.3], [x - Math.cos(a) * lean, L.ring + h, z - Math.sin(a) * lean]], front ? 0.6 : 1, 0.2, 'abyss_rock');
    if (k % 3 === 0) s.tube([[x, L.ring, z], [x - Math.cos(a) * lean, L.ring + h, z - Math.sin(a) * lean]], 0.5, 0.3, 'rift_violet', { mode: 'paint' });
  }
}
/** Trunk under the gallery on the right, seen from the whole cavern. */
function bigTrunk(s: Shaper, rng: Rng): void {
  s.part('right-trunk');
  const x = 36.5, z = -21;
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * 6.283, line: Vec3[] = [], tw = rng.range(0.3, 0.8);
    for (let j = 0; j <= 9; j++) { const t = j / 9, d = 2.6 + 3.4 * Math.abs(t - 0.5) ** 2 * 4, e = a + t * tw; line.push([x + Math.cos(e) * d, t * (L.upper - 0.5), z + Math.sin(e) * d]); }
    s.tube(line, 0.75, 0.55, k % 3 ? BONE : OLD);
  }
  s.cone([x, 0, z], L.upper - 1, 2.5, 2.5, 'abyss_rock', { mode: 'fill' });
}
/** Ribs of bone that climb the cliffs and join in arches under the edge. */
function cliffRibs(s: Shaper, f: Floor, rng: Rng): void {
  s.part(`ribs-${f.id}`);
  const cx = f.points.reduce((n, p) => n + p[0], 0) / f.points.length, cz = f.points.reduce((n, p) => n + p[1], 0) / f.points.length, { flare } = f.mass!;
  const at = (x: number, z: number, y: number): Vec3 => { const d = Math.hypot(x - cx, z - cz) || 1, k = 1 + (0.45 + flare * (f.y - y)) / d; return [cx + (x - cx) * k, y, cz + (z - cz) * k]; };
  const open = (x: number, z: number): boolean => {
    const [ox, , oz] = at(x, z, f.y - 2), dx = (ox - cx) * 0.06, dz = (oz - cz) * 0.06;
    return Math.hypot(ox, oz) < cavernRadius(Math.atan2(oz, ox), f.y) - 1 && !NICHES.some((n) => Math.hypot(n.x - x, n.z - z) < n.width / 2 + 1.1) && !FLOORS.some((o) => o !== f && o.mass && insidePolygon2(ox + dx, oz + dz, o.points))
      && !WALKS.some((w) => w.points.some((q) => q[1] < f.y - 2 && Math.hypot(q[0] - ox, q[2] - oz) < w.width));
  };
  f.points.forEach((a, i) => {
    const b = f.points[(i + 1) % f.points.length]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 4));
    for (let k = 0; k < n; k++) {
      const p: Vec2 = [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)], q: Vec2 = [lerp(a[0], b[0], (k + 1) / n), lerp(a[1], b[1], (k + 1) / n)];
      if (!open(...p)) continue;
      const top = f.y - 3 + rng.range(-0.6, 0.6);
      s.tube([at(p[0], p[1], f.y - 0.6), at(p[0], p[1], top), at(p[0], p[1], top * 0.5), at(p[0], p[1], 0)], 0.4, 0.55, rng.chance(0.3) ? OLD : BONE);
      if (open(...q)) s.tube([at(p[0], p[1], top), at(lerp(p[0], q[0], 0.25), lerp(p[1], q[1], 0.25), f.y - 1.3), at(lerp(p[0], q[0], 0.5), lerp(p[1], q[1], 0.5), f.y - 0.8), at(lerp(p[0], q[0], 0.75), lerp(p[1], q[1], 0.75), f.y - 1.3), at(q[0], q[1], top)], 0.32, 0.32, OLD);
    }
  });
}
/** Dry roots under the edges. */
function roots(s: Shaper, rng: Rng): void {
  s.part('roots').b.solid(false);
  const hang = (x: number, y: number, z: number, len: number, r = 0.18): void => { const sway = rng.range(-1, 1); s.tube([[x, y, z], [x + sway * 0.4, y - len * 0.5, z + sway * 0.3], [x + sway, y - len, z + rng.range(-0.5, 0.5)]], r, 0.12, 'dead_root'); };
  for (const f of FLOORS) if (f.y > 6 && !f.virtual) for (let i = 0; i < f.points.length; i += 2) { const [x, z] = f.points[i]!; if (Math.hypot(x, z) < 42) hang(x, f.y - 0.5, z, rng.range(1.5, 4)); }
}
/** Flow of resin along the aqueduct to the well, with drops over the edges. */
function resin(s: Shaper, rng: Rng): void {
  s.part('resin');
  const aqueduct = WALKS.find((w) => w.id === 'aqueduct')!, [a, b] = [aqueduct.points[0]!, aqueduct.points[1]!], flow: Vec3[] = [];
  for (let k = 0; k <= 10; k++) { const t = k / 10; flow.push([lerp(a[0], b[0], t) + Math.sin(k * 1.4) * 0.7, L.ring - 0.2, lerp(a[2], b[2], t)]); }
  s.tube(flow, 0.95, 0.6, 'amber_resin', { mode: 'paint' }).tube([[a[0], L.ring - 0.2, a[2]], [-2, L.ring - 0.2, 13], [-3.5, L.ring - 0.2, 9.6], [-10, L.ring - 0.2, 7]], 0.8, 0.5, 'amber_resin', { mode: 'paint' });
  const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
  for (let k = 0; k < 16; k++) {
    const t = rng.range(0.1, 0.92), side = rng.pick([-1, 1]) * 2.05, x = lerp(a[0], b[0], t) + nx * side, z = lerp(a[2], b[2], t) + nz * side, drop = rng.range(1.2, 5);
    s.tube([[x - nx * side * 0.3, L.ring, z - nz * side * 0.3], [x, L.ring, z], [x, L.ring - drop, z]], 0.3, 0.14, 'amber_resin');
  }
}
