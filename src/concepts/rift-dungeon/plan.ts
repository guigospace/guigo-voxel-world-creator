/**
 * Plan of the rift dungeon, in metres around its centre: the one place that says where things are.
 * X right, Z towards the entrance lookout, y = 0 the bottom of the abyss.
 */
import { insidePolygon2, lerp } from '../../core/math.js';
import type { Vec2, Vec3 } from '../../core/types.js';

export const RIFT_SIZE = { width: 108, depth: 114, height: 47 } as const;
export const RIFT_LEVELS = { water: 1.5, low: 2.5, ring: 12, lookout: 14, tower: 14, right: 15, left: 17, upper: 22, ceiling: 42 } as const;
const L = RIFT_LEVELS;

/** Level floor. `mass` = rock under it down to this height; `flare` = metres it widens per metre downwards. */
export interface Floor { id: string; points: Vec2[]; hole?: { x: number; z: number; radius: number }; y: number; mass?: { bottom: number; flare: number }; /** Built by another model: only railings are added. */ virtual?: boolean }
/** Path through points [x, y, z]; where the height changes it has steps. */
export interface Walk { id: string; points: Vec3[]; width: number; style: 'vault' | 'solid' | 'hanging'; /** Lowest point of `solid`. */ bottom?: number; /** The far end is torn off. */ broken?: boolean; piers?: boolean }
export interface Niche { x: number; z: number; y: number; width: number; height: number; depth: number; /** Degrees: where it looks. */ facing: number }

export const circle = (x: number, z: number, r: number, n = 28, wobble = 0): Vec2[] => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2, k = r * (1 + wobble * Math.sin(3 * a + x) + wobble * 0.7 * Math.sin(5 * a + z));
  return [round(x + Math.cos(a) * k), round(z + Math.sin(a) * k)];
});
export const round = (v: number): number => Math.round(v * 100) / 100 + 0;

export const TOWER = { x: -1, z: -17 }, RIFT = { x: 19, z: -19 }, WELL = { x: 3, z: 11, radius: 2.2, shaft: 4.4 }, BASIN = { x: 12, z: -4, radius: 2.4 };
export const DOMES = [
  { id: 'great-dome', x: -24, y: L.left, z: -14, rotation: 14, radius: 8, iris: 'closed', sideDoor: true },
  { id: 'right-dome', x: 38.5, y: L.right, z: 6, rotation: -58, radius: 6, iris: 'open', sideDoor: false },
  { id: 'far-dome-left', x: 8, y: L.tower, z: -37, rotation: 0, radius: 4.5, iris: 'open', sideDoor: false },
  { id: 'far-dome-right', x: 29, y: L.tower, z: -37, rotation: -12, radius: 4.5, iris: 'open', sideDoor: false },
] as const;

export const FLOORS: Floor[] = [
  { id: 'lookout', y: L.lookout, points: [[-40, 21], [-33, 20.5], [-27, 21], [-20, 20], [-15, 22], [-12.5, 26], [-13, 31], [-15, 36], [-21, 39], [-30, 40], [-38, 37], [-42, 29]], mass: { bottom: 0, flare: -0.1 } },
  { id: 'court', y: L.ring, points: [[-44, -3], [-11, -3], [-10.5, 4], [-11.5, 9], [-15, 12], [-21, 11.5], [-30, 12.5], [-37, 12], [-44, 13]], mass: { bottom: 0, flare: 0.04 } },
  { id: 'left-terrace', y: L.left, points: [[-44, -26], [-30, -27], [-18, -26], [-12.5, -22], [-12, -12], [-12, -1], [-22, -1], [-33, -1], [-44, -1]], mass: { bottom: 0, flare: 0.02 } },
  { id: 'tower-base', y: L.tower, points: circle(TOWER.x, TOWER.z, 8, 28, 0.02), mass: { bottom: 0, flare: -0.12 } },
  { id: 'tower-platform', y: L.upper, points: circle(TOWER.x, TOWER.z, 6.5), virtual: true },
  { id: 'well-plaza', y: L.ring, points: circle(WELL.x, WELL.z, 6.5), hole: WELL },
  { id: 'basin-plaza', y: L.ring, points: circle(BASIN.x, BASIN.z, 7), hole: BASIN },
  { id: 'crater', y: L.ring, points: circle(RIFT.x, RIFT.z, 8.5, 28, 0.04), hole: { ...RIFT, radius: 4.4 }, mass: { bottom: 8, flare: -0.45 } },
  { id: 'right-landing', y: L.ring, points: [[14, 9], [18, 7], [25, 7], [32, 7], [32, 22], [25, 22.5], [18, 22], [14.5, 18], [13.5, 13]], mass: { bottom: 0, flare: -0.02 } },
  { id: 'right-terrace', y: L.right, points: [[28.5, -3], [31, -5.5], [39, -6], [46, -6], [46, 23], [38, 23.5], [32.5, 22.5], [30.5, 20], [30, 12], [28.5, 8.5], [28.5, 1]], mass: { bottom: 0, flare: 0.03 } },
  { id: 'right-gallery', y: L.upper, points: circle(36.5, -21, 6.2, 24, 0.04), mass: { bottom: 9, flare: -0.25 } },
  { id: 'far-gallery', y: L.tower, points: [[-14, -45], [-13, -33], [-6, -30.5], [2, -31], [14, -29.5], [24, -30.5], [34, -30], [39, -33], [39, -45]], mass: { bottom: 0, flare: 0.03 } },
  { id: 'upper-alcove', y: L.upper, points: [[-38, -42], [-37, -33], [-31, -29.5], [-25, -31], [-22, -36], [-22, -45]], mass: { bottom: 14, flare: -0.5 } },
  { id: 'rift-island', y: L.low, points: circle(RIFT.x, RIFT.z, 7, 24, 0.06), hole: { ...RIFT, radius: 3 }, mass: { bottom: 0, flare: 0.2 } },
  { id: 'well-chamber', y: L.low, points: circle(WELL.x, WELL.z, 4.2), virtual: true },
];
export const WALKS: Walk[] = [
  { id: 'lookout-path', width: 3, style: 'vault', points: [[-33, L.lookout, 22.5], [-32.5, L.lookout, 20], [-31, L.ring, 11]] },
  { id: 'terrace-stairs', width: 3.5, style: 'solid', bottom: L.ring, points: [[-36.5, L.ring, 10.5], [-36.5, L.left, -0.5], [-36.5, L.left, -2]] },
  { id: 'court-to-well', width: 3.6, style: 'vault', points: [[-12, L.ring, 6.5], [-3, L.ring, 10]] },
  { id: 'court-to-tower', width: 3, style: 'vault', points: [[-12, L.ring, 3], [-9, L.ring, 0], [-4.8, L.tower, -9.4], [-4.3, L.tower, -10.5]] },
  { id: 'tower-to-basin', width: 3.4, style: 'vault', piers: false, points: [[3.9, L.tower, -12.1], [4.9, L.tower, -11.1], [7.9, L.ring, -8.1], [8.6, L.ring, -7.4]] },
  { id: 'tower-to-crater', width: 2.6, style: 'vault', piers: false, points: [[5.8, L.tower, -18], [7, L.tower, -18], [11.2, L.ring, -18.4], [12, L.ring, -18.5]] },
  { id: 'well-to-basin', width: 3.6, style: 'vault', piers: false, points: [[6.2, L.ring, 5.9], [9, L.ring, 1.5]] },
  { id: 'basin-to-crater', width: 3.2, style: 'vault', piers: false, points: [[15, L.ring, -9.8], [16, L.ring, -12]] },
  { id: 'arcade', width: 3.2, style: 'vault', piers: false, points: [[17, L.ring, 0], [20, L.ring, 8]] },
  { id: 'torn-link', width: 3.2, style: 'vault', piers: false, broken: true, points: [[9, L.ring, 12], [11.4, L.ring, 12.4]] },
  { id: 'aqueduct', width: 4, style: 'vault', broken: true, points: [[1, L.ring, 16.8], [-7, L.ring, 37]] },
  { id: 'right-stairs', width: 3.6, style: 'solid', bottom: L.ring, points: [[24, L.ring, 18.2], [30.5, L.right, 18.2], [32, L.right, 18.2]] },
  { id: 'wall-stairs', width: 2.6, style: 'vault', points: [[41.6, L.right, -2.5], [41.4, L.right, -3.8], [39.8, L.upper, -14.2], [39.5, L.upper, -15.5]] },
  { id: 'to-the-far-gallery', width: 3, style: 'vault', points: [[-3, L.tower, -24], [-4, L.tower, -32]] },
  { id: 'stair-bridge', width: 2, style: 'hanging', points: [[-13.2, L.left, -4.2], [-5.6, L.upper, -12.6]] },
  { id: 'alcove-bridge', width: 1.8, style: 'hanging', points: [[-25.5, L.upper, -32], [-6.6, L.upper, -19.5]] },
  { id: 'torn-bridge-left', width: 2, style: 'hanging', broken: true, points: [[4.8, L.upper, -17.2], [13.6, L.upper, -18.2]] },
  { id: 'torn-bridge-right', width: 2, style: 'hanging', broken: true, points: [[31, L.upper, -20.6], [24.6, L.upper, -19.8]] },
  { id: 'great-ramp', width: 3.2, style: 'vault', points: [[22, L.ring, 21], [23, L.ring, 23], [25, 8, 32], [15, 5, 38], [5, L.low, 32], [5.5, L.low, 30]] },
  { id: 'low-front', width: 3, style: 'solid', bottom: 0, points: [[5, L.low, 32], [6.5, L.low, 24], [4.2, L.low, 14]] },
  { id: 'low-back', width: 3, style: 'solid', bottom: 0, points: [[5.5, L.low, 8], [10.5, L.low, 4.6], [20, L.low, 2.5], [22, L.low, -6], [20.5, L.low, -13]] },
  { id: 'water-steps', width: 2.6, style: 'solid', bottom: 0, points: [[6.5, L.low, 24], [5, L.low, 24], [0, 0.25, 24]] },
];
/** Pillar of rock where the giant bones lean. */
export const SPIRE = { x: -27.5, z: 26.5, radius: 3.4 } as const;
/** Hollows in the rock: arches with guardians, lit cells and one short corridor. */
export const NICHES: Niche[] = [
  { x: -29.5, z: -1, y: L.ring, width: 3, height: 4, depth: 2.5, facing: 0 }, { x: -24, z: -1, y: L.ring, width: 3, height: 3.5, depth: 7, facing: 0 }, { x: -18, z: -1, y: L.ring, width: 3, height: 3.5, depth: 7, facing: 0 },
  { x: -18, z: 12, y: 5, width: 3.5, height: 4.5, depth: 3, facing: 0 }, { x: -33, z: 12.5, y: 4, width: 4, height: 5, depth: 4, facing: 0 },
  { x: 29.7, z: 10.5, y: L.ring, width: 2.5, height: 2.5, depth: 4, facing: -90 }, { x: 22, z: 22.3, y: 4, width: 4, height: 5, depth: 4, facing: 0 }, { x: 37, z: 23.5, y: 8, width: 3.5, height: 4.5, depth: 3.5, facing: 0 },
  ...[-9, 1, 11, 20, 30].map((x): Niche => ({ x, z: -30.4, y: 7, width: 4, height: 5, depth: 4, facing: 0 })),
];
/** Corridor behind the two doors of the great terrace: x0, x1, z0, z1, floor, height. */
export const CORRIDOR = { x0: -25.5, x1: -16.5, z0: -10, z1: -7, y: L.ring, height: 3.5 } as const;

/** Quad of one stretch of a walk. */
export function quad(a: Vec2, b: Vec2, width: number): Vec2[] {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / d) * (width / 2), nz = ((b[0] - a[0]) / d) * (width / 2);
  return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]].map(([x, z]) => [round(x!), round(z!)] as Vec2);
}
/** Height of the walking surface `id` at a point, or null when the point is outside. */
function surfaceAt(s: Floor | Walk, x: number, z: number, margin: number): number | null {
  if ('y' in s) return insidePolygon2(x, z, s.points) ? s.y : null;
  for (let i = 0; i + 1 < s.points.length; i++) {
    const a = s.points[i]!, b = s.points[i + 1]!, dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz), t = ((x - a[0]) * dx + (z - a[2]) * dz) / (len * len);
    const side = Math.abs((x - a[0]) * dz - (z - a[2]) * dx) / len;
    if (side <= s.width / 2 + margin && t >= -margin / len && t <= 1 + margin / len) return lerp(a[1], b[1], Math.min(1, Math.max(0, t)));
  }
  return null;
}
/** True when another surface continues at this point, near the same height: no railing there. */
export const continues = (x: number, y: number, z: number, self: string, margin = 0.35): boolean =>
  [...FLOORS, ...WALKS].some((s) => { if (s.id === self) return false; const h = surfaceAt(s, x, z, margin); return h !== null && Math.abs(h - y) < 2.2; });

/** Inner radius of the cavern for an angle and a height, before its roughness. */
export function cavernRadius(angle: number, y: number): number {
  const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle)), n = 2.7, flat = 1 / ((c / 47) ** n + (s / 50) ** n) ** (1 / n);
  const t = Math.min(1, Math.max(0, (y - 20) / (L.ceiling - 20)));
  const rough = 0.03 * Math.sin(5 * angle + y * 0.13) + 0.025 * Math.sin(11 * angle - y * 0.21 + 1) + 0.015 * Math.sin(23 * angle + y * 0.5);
  return flat * (1 - 0.62 * t ** 2.4) * (1 + rough);
}
