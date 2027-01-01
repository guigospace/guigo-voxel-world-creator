import { clamp, lerp, smoothstep } from '../../core/math.js';
import type { Vec2 } from '../../core/types.js';

/**
 * Street plan after OpenStreetMap (© OpenStreetMap contributors, ODbL), turned so that +X follows Rua Conselheiro Mafra from the
 * market to the square and +Z looks at the sea. Metres; water at 0. Two liberties: the sea is where it was before the landfill
 * of the 1970s, and the bridge stands at about half its real distance and a little turned, so its whole
 * length shows from the town, in its real size.
 */
export const FLORIPA = {
  size: [440, 400] as Vec2, shore: 160,
  market: { x: -133.5, z: 107.5 }, customs: { x: -37, z: 86 }, palace: { x: 68, z: -69 }, cathedral: { x: 112, z: -153 },
  fig: { x: 133, z: -28 }, bandstand: { x: 124, z: 16 }, monument: { x: 137, z: -72 },
  /** Island end of the bridge, direction towards the continent and length. */
  bridge: { x: -430, z: 175, dx: -0.42, dz: 0.9075, length: 820 },
} as const;

const { fig, bandstand, monument, shore, bridge } = FLORIPA;
/** Praça XV narrows towards the sea. */
export const SQUARE = { west: 92, north: -92, south: 48, east: (z: number): number => lerp(184, 146, clamp((z + 92) / 140, 0, 1)) };
const middle = (z: number): number => (SQUARE.west + SQUARE.east(z)) / 2;
/** Distance to the edge of the square, negative outside. */
export const insideSquare = (x: number, z: number): number => Math.min(x - SQUARE.west, SQUARE.east(z) - x, z - SQUARE.north, SQUARE.south - z);
const toSegment = (x: number, z: number, a: Vec2, b: Vec2): number => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const CORNERS: Vec2[] = [[92, -92], [184, -92], [92, 48], [146, 48]];
/** How deep a point is in a garden bed: positive on the lawn, negative on the paths of the square. */
export function bed(x: number, z: number): number {
  const d = insideSquare(x, z);
  if (d < 0) return -1;
  const ring = Math.hypot(x - fig.x, z - fig.z), c: Vec2 = [fig.x, fig.z];
  const paths = Math.min(Math.abs(x - middle(z)) - 2.5, Math.abs(z - fig.z) - 2.25, ...CORNERS.map((k) => toSegment(x, z, c, k) - 1.75), ring - 17, Math.hypot(x - bandstand.x, z - bandstand.z) - 9, Math.hypot(x - monument.x, z - monument.z) - 8);
  return Math.max(Math.min(d - 4, paths), 4.5 - ring);
}

/** Street level: flat by the sea, rising towards the cathedral. */
export const streetLevel = (z: number): number => 2.5 + Math.round(smoothstep(-20, -125, z) * 6) / 2;
/** Metres along the bridge, from the island. */
const along = (x: number, z: number): number => (x - bridge.x) * bridge.dx + (z - bridge.z) * bridge.dz;
const bump = (x: number, z: number, cx: number, cz: number, rx: number, rz: number): number => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);
/** Natural ground without noise. `n` = noise of each purpose, -1 to 1. */
export function landHeight(x: number, z: number, n: (k: number, size: number) => number = () => 0): number {
  const city = Math.max(Math.abs(x) - 222, Math.abs(z) - 202), t = along(x, z);
  const rough = smoothstep(0, 60, city), coast = shore + smoothstep(-290, -410, x) * 70 + smoothstep(300, 900, x) * 260 + n(1, 120) * 26 * rough;
  const island = Math.min(coast - z, 75 - t + n(2, 90) * 22 * rough, x + 640 + n(2, 90) * 40), far = Math.max(t - 735, -1120 - x) + n(3, 130) * 45;
  if (island > 0) {
    const hills = 125 * bump(x, z, 620, -330, 260, 330) + 90 * bump(x, z, 250, -760, 300, 220) + 60 * bump(x, z, -330, -640, 240, 190), ridge = 0.8 + 0.35 * n(4, 150);
    return lerp(city > 0 && island < 12 ? -3 : 2.5, 2.5, smoothstep(0, 12, island)) + streetLevel(z) - 2.5 + rough * (hills * ridge + 23 * bump(x, z, -405, 135, 75, 62) * smoothstep(0, 40, island) + n(5, 60) * 1.5);
  }
  if (far > 0) return Math.min(1, far / 12) * 2.5 + smoothstep(0, 75, far) * 22 + smoothstep(150, 700, far) * (70 + 55 * n(6, 210)) + n(5, 60) * 1.5;
  return -5.5;
}
export type Zone = 'sea' | 'street' | 'bed' | 'mosaic' | 'town' | 'wild';
export function zoneAt(x: number, z: number, height: number): Zone {
  if (height < 0) return 'sea';
  if (insideSquare(x, z) >= 0) return bed(x, z) > 0 ? 'bed' : 'mosaic';
  if (Math.abs(x) < 236 && Math.abs(z) < 216) return 'street';
  return height < 34 && (along(x, z) > 700 || (x < 330 && z > -420)) ? 'town' : 'wild';
}
