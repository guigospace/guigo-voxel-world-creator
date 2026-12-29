/** The place: a small valley with a village, an inn, a fishing hamlet, a river and roads. All of it comes from one seed. */
import { generateWorld, type WorldDocument } from 'guigo-voxel-world-creator';

export type Point = readonly [x: number, z: number];

// ground voxels of 0.25 m (the default is 0.5): gentle steps for somebody small
export const createValley = (seed: number, mountains = false): WorldDocument =>
  generateWorld({ name: mountains ? 'Serra' : 'Vale', seed, size: 176, terrain: { preset: mountains ? 'mountains' : 'hills', voxelSize: 0.25 }, rivers: 1, settlements: { village: 1 }, pois: 3 });

/** In front of every natural cave, looking in. */
export const caveMouths = (doc: WorldDocument): { x: number; z: number; heading: number }[] => doc.nodes.filter((n) => n.asset === 'mountain-cave').map((n) => {
  const turn = ((n.rotation ?? 0) * Math.PI) / 180;
  return { x: n.position[0] + Math.sin(turn) * 6, z: n.position[2] + Math.cos(turn) * 6, heading: turn + Math.PI };
});

/** Longest road of the world: a good place to start and to stroll along. */
export function longestRoad(doc: WorldDocument): Point[] {
  const length = (p: readonly Point[]): number => p.slice(1).reduce((sum, b, i) => sum + Math.hypot(b[0] - p[i]![0], b[1] - p[i]![1]), 0);
  let best: Point[] = [[0, 0], [0, 10]];
  for (const e of doc.terrain?.edits ?? []) if (e.type === 'path' && length(e.points) > length(best)) best = e.points.map(([x, z]) => [x, z] as const);
  return best;
}
