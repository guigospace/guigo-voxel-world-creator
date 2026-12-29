import { rotate2 } from '../core/math.js';
import type { Rng } from '../core/rng.js';
import type { JsonValue, SceneNode, Vec2 } from '../core/types.js';
import { composeNode } from '../scene/resolve.js';
import type { NavGrid } from './nav-grid.js';
import type { Site } from './sites.js';

/** Metres between the mouths of two caves. */
const APART = 38;

/** Hillsides where a natural cave fits: dry ground in front, a steep rise behind and enough rock for the galleries. */
export function findCaves(grid: NavGrid, sites: readonly Site[], roads: readonly { points: readonly Vec2[]; width: number }[], count: number, params: Record<string, JsonValue>, rng: Rng): SceneNode[] {
  const h = (x: number, z: number): number => grid.height[grid.at(x, z)]!, dry = (x: number, z: number): boolean => grid.wet[grid.at(x, z)] === 0, places: { x: number; z: number; rotation: number; score: number }[] = [];
  const line = roads.flatMap((r) => r.points.map((p) => ({ x: p[0], z: p[1], radius: r.width / 2 + 5 })));
  for (let i = 0; i < grid.height.length; i++) {
    const x = Math.round(grid.x(i)), z = Math.round(grid.z(i));
    if (Math.abs(x) > grid.width / 2 - 14 || Math.abs(z) > grid.depth / 2 - 14) continue;
    const gx = h(x + 6, z) - h(x - 6, z), gz = h(x, z + 6) - h(x, z - 6), steep = Math.hypot(gx, gz);
    if (steep < 4) continue;
    // uphill is -Z of the cave
    const ux = gx / steep, uz = gz / steep, y = h(x, z), rise = h(x + ux * 9, z + uz * 9) - y, back = h(x + ux * 20, z + uz * 20) - y, far = h(x + ux * 34, z + uz * 34) - y, front = h(x - ux * 6, z - uz * 6) - y;
    if (rise < 5 || back < 8 || front < -4 || !dry(x, z) || !dry(x - ux * 5, z - uz * 5) || !dry(x + ux * 9, z + uz * 9)) continue;
    if (sites.some((s) => Math.hypot(s.x - x, s.z - z) < Math.hypot(s.width, s.depth) / 2 + 9) || line.some((l) => Math.hypot(l.x - x, l.z - z) < l.radius + 3)) continue;
    // steep right behind and level in front: the foot of a cliff
    places.push({ x, z, rotation: (Math.round((Math.atan2(-ux, -uz) * 180) / Math.PI / 5) * 5 + 360) % 360, score: Math.min(rise, 9) + Math.min(back, 16) * 0.3 + Math.min(far, 24) * 0.15 + front * 1.1 + rng.next() * 3 });
  }
  places.sort((a, b) => b.score - a.score);
  const out: SceneNode[] = [];
  let tries = 0;
  for (const p of places) {
    if (out.length >= count || tries >= count * 8) break;
    if (out.some((n) => Math.hypot(n.position[0] - p.x, n.position[2] - p.z) < APART)) continue;
    tries++;
    // galleries keep away from the cellars and pits of other places, and from other caves
    const around = [...sites.map((s) => ({ x: s.x, z: s.z, radius: Math.hypot(s.width, s.depth) / 2 })), ...out.map((n) => ({ x: n.position[0], z: n.position[2], radius: 12 }))]
      .filter((s) => Math.hypot(s.x - p.x, s.z - p.z) < 160 + s.radius).map((s) => { const [x, z] = rotate2(s.x - p.x, s.z - p.z, -p.rotation); return { x: Math.round(x), z: Math.round(z), radius: Math.round(s.radius) }; });
    const node: SceneNode = { id: `mountain-cave-${out.length + 1}`, asset: 'mountain-cave', params: { seed: rng.childSeed(), ...params, avoid: around }, position: [p.x, 0, p.z], rotation: p.rotation, snap: true, tags: ['poi', 'cave'] };
    // the same terrain and seed give the same route when the scene is resolved
    const world = { position: [p.x, grid.terrain.height(p.x, p.z), p.z] as [number, number, number], rotation: p.rotation, scale: 1 };
    if (composeNode(node, world, grid.terrain).terrain?.some((e) => e.type === 'cave')) out.push(node);
  }
  return out;
}
