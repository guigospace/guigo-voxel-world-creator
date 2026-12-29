import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import type { TextureRef, Vec3 } from '../../core/types.js';
import { dec, int, ring, shaded, v3 } from '../shape.js';
import { facetedRock } from '../rocks/facet.js';

const ROCK: Record<'stone' | 'ice' | 'sandstone' | 'volcanic', { wall: TextureRef; floor: TextureRef; outside: TextureRef }> = {
  stone: { wall: 'cave_rock', floor: 'cave_floor', outside: 'boulder' },
  ice: { wall: { id: 'ice', shade: 0.85 }, floor: 'snow', outside: 'snow' },
  sandstone: { wall: 'sand_rock', floor: 'sand', outside: 'sand_rock' },
  volcanic: { wall: 'basalt', floor: 'ash', outside: 'dark_stone' },
};
/** Size of the passages, in metres: chambers of any size connect edge to edge. */
export const PASSAGE = { width: 2.4, height: 2.8 } as const;
/** The cave floor is a slab on the ground. */
export const FLOOR_HEIGHT = 0.25;
const VOXEL = 0.25;

export const caveChamber = defineModel({
  id: 'cave-chamber', name: 'Cave chamber', category: 'cave',
  description: 'Hollow rock shell with an irregular walkable room inside. Passages open at the middle of the chosen sides, 2.4 m wide, and reach the edge of the footprint, so chambers placed edge to edge connect.',
  tags: ['cave', 'room', 'underground', 'tunnel', 'dungeon', 'shell'],
  params: {
    width: { type: 'number', default: 12, min: 7, max: 24, description: 'Outer width in metres (X)' },
    depth: { type: 'number', default: 12, min: 7, max: 24, description: 'Outer depth in metres (Z)' },
    height: { type: 'number', default: 4.5, min: 3, max: 9, description: 'Ceiling height at the centre in metres' },
    front: { type: 'boolean', default: true, description: 'Passage on +Z' },
    back: { type: 'boolean', default: false, description: 'Passage on -Z' },
    left: { type: 'boolean', default: false, description: 'Passage on -X' },
    right: { type: 'boolean', default: false, description: 'Passage on +X' },
    rock: { type: 'enum', default: 'stone', options: ['stone', 'ice', 'sandstone', 'volcanic'], description: 'Material of walls and floor' },
    skylight: { type: 'boolean', default: false, description: 'Hole in the ceiling that lets the light in' },
  },
  presets: { crossing: { description: 'Four passages', params: { back: true, left: true, right: true } }, hall: { description: 'Great hall with a skylight', params: { width: 18, depth: 17, height: 6.5, skylight: true } }, ice: { description: 'Ice cave', params: { rock: 'ice' } } },
  footprint: (p) => ({ width: p.width, depth: p.depth, height: p.height + 1.8 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(p.width * p.depth > 220 ? 0.3 : VOXEL, 'Cave chamber'), hw = Math.floor(b.v(p.width) / 2), hd = Math.floor(b.v(p.depth) / 2), H = b.v(p.height), tex = ROCK[p.rock];
    const pw = b.v(PASSAGE.width) / 2, ph = b.v(PASSAGE.height), open = { front: p.front, back: p.back, left: p.left, right: p.right };
    const passages: [Vec3, Vec3, 'x' | 'z'][] = [];
    if (open.front) passages.push([[-pw, 0, 0], [pw, ph, hd], 'z']);
    if (open.back) passages.push([[-pw, 0, -hd], [pw, ph, 0], 'z']);
    if (open.right) passages.push([[0, 0, -pw], [hw, ph, pw], 'x']);
    if (open.left) passages.push([[-hw, 0, -pw], [0, ph, pw], 'x']);
    const seed = rng.int(1, 9999), noise = { noise: 0.28, noiseScale: 8, noiseSeed: seed }, rx = dec((hw - 4) / 1.16), rz = dec((hd - 4) / 1.16);
    const cy = Math.round(H * 0.22), top = H + 1 - cy;
    // the widest point is above the floor, so the walls lean outwards at person height
    const room: [Vec3, Vec3][] = [[[0, cy, 0], [rx, top, rz]]];
    for (const a of ring(rng, 2)) room.push([v3(Math.cos(a) * hw * 0.24, cy, Math.sin(a) * hd * 0.24), [dec(rx * 0.68), dec(top * rng.range(0.7, 0.9)), dec(rz * 0.68)]]);
    // outside: a faceted hill plus a rough collar around each passage
    b.part('shell');
    for (const [from, to, axis] of passages) { // collar: a tight box for strength, a rough boulder around its mouth
      const g = 2, end = axis === 'z' ? (to[2] > 0 ? hd : -hd) : to[0] > 0 ? hw : -hw;
      b.box([from[0] - (axis === 'z' ? g : 0), 0, from[2] - (axis === 'x' ? g : 0)], [to[0] + (axis === 'z' ? g : 0), ph + g, to[2] + (axis === 'x' ? g : 0)], tex.wall, { mode: 'fill' });
      b.ellipsoid(axis === 'z' ? [0, 2, end] : [end, 2, 0], axis === 'z' ? [pw + 7, ph + 5, hd * 0.55] : [hw * 0.55, ph + 5, pw + 7], tex.outside, { mode: 'fill', noise: 0.35, noiseScale: 6, noiseSeed: seed + 1 });
    }
    // the inner skin goes first, so every face seen from inside is cave rock
    for (const [c, r] of room) b.ellipsoid(c, [dec(r[0] + 3), r[1] + 3, dec(r[2] + 3)], tex.wall, { ...noise, mode: 'fill' });
    b.ellipsoid([0, cy, 0], [dec(rx + 4.5), top + 5, dec(rz + 4.5)], tex.outside, { ...noise, mode: 'fill' });
    facetedRock(b, rng, { x: 0, z: 0, rx: hw * 0.98, rz: hd * 0.98, height: H + 6, tex: tex.outside, sides: 11, bulge: 3, chip: 0.3, step: 3, mode: 'fill' });
    // trim everything to the footprint and to the ground
    const o = Math.max(hw, hd) + 6, low = -H - 12, high = H + 14;
    b.carve([hw, low, -o], [hw + o, high, o]).carve([-hw - o, low, -o], [-hw, high, o]).carve([-hw, low, hd], [hw, high, hd + o]).carve([-hw, low, -hd - o], [hw, high, -hd]).carve([-hw, low, -hd], [hw, 0, hd]);
    b.part('interior');
    for (const [c, r] of room) b.op({ op: 'ellipsoid', center: c, radius: r, ...noise, mode: 'carve' });
    for (const [from, to, axis] of passages) {
      const spring = ph - Math.round(pw * 0.6), len = axis === 'z' ? to[2] - from[2] : to[0] - from[0];
      b.carve(from, [to[0], spring, to[2]]);
      b.op({ op: 'ellipsoid', center: axis === 'z' ? [-0.5, spring, from[2] + len / 2] : [from[0] + len / 2, spring, -0.5], radius: axis === 'z' ? [pw, pw * 0.6, len * 4] : [len * 4, pw * 0.6, pw], mode: 'carve' });
    }
    b.part('floor');
    for (const [c, r] of room) b.ellipsoid([c[0], 0, c[2]], [dec(r[0] * 1.14), 0.9, dec(r[2] * 1.14)], tex.floor);
    for (const [from, to] of passages) b.box(from, [to[0], 1, to[2]], tex.floor);
    pillars(b, rng, hw, hd, H, tex.wall, pw);
    if (p.skylight) {
      const x = int(hw * 0.22), z = int(-hd * 0.2);
      b.part('skylight').op({ op: 'cylinder', base: [x, Math.round(H * 0.5), z], height: H + 9, radius: Math.min(6, hw * 0.2), radiusTop: Math.min(8, hw * 0.25), mode: 'carve' });
      b.anchor('skylight', 'light', [x, H, z]);
    }
    b.part('ground-cut').carve([-hw, -3, -hd], [hw, 0, hd]);
    b.anchor('center', 'spawn', [0, 1, 0], 0);
    if (open.front) b.anchor('entrance', 'door', [0, 1, hd - 2], 0);
    return b.done();
  },
});

/** Stalactites everywhere and a few full columns, away from the passages. */
function pillars(b: BlueprintBuilder, rng: import('../../core/rng.js').Rng, hw: number, hd: number, H: number, wall: TextureRef, pw: number): void {
  b.part('columns');
  for (const [i, a] of ring(rng, 5, 0.7).entries()) {
    const x = int(Math.cos(a) * hw * 0.55), z = int(Math.sin(a) * hd * 0.55);
    if (i > 2 || Math.abs(x) < pw + 4 || Math.abs(z) < pw + 4) continue;
    const mid = Math.round(H * 0.45), r = rng.range(1.2, 1.9);
    b.cylinder([x, 0, z], mid, dec(r * 2), wall, { radiusTop: dec(r), mode: 'fill' }).cylinder([x, mid, z], H - mid, dec(r), shaded(wall, 1.05), { radiusTop: dec(r * 2.6), mode: 'fill' });
  }
  b.part('stalactites');
  const n = Math.round((hw * hd) / 40);
  for (let i = 0; i < n; i++) {
    const a = rng.next() * 6.283, d = Math.sqrt(rng.next()) * 0.72, x = int(Math.cos(a) * d * hw), z = int(Math.sin(a) * d * hd), roof = Math.round(H * (0.22 + 0.78 * Math.sqrt(Math.max(0, 1 - d * d))) * 0.92), len = Math.min(roof - 9, rng.int(2, 6));
    if (len < 2) continue;
    b.cylinder([x, roof - len, z], len + 2, 0.5, shaded(wall, rng.pick([0.9, 1.1])), { radiusTop: 1.8, mode: 'fill' });
  }
}
