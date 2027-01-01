/** The dungeon as a document, and where to look at it from. */
import { createWorld, RIFT_LEVELS, RIFT_SIZE, type Vec3, type WorldDocument } from 'guigo-voxel-world-creator';
import type { Ground } from '../../walking-girl/src/player.js';

export const createDungeon = (seed: number): WorldDocument => {
  const doc = createWorld({ name: 'Masmorra da Fenda', seed });
  doc.nodes.push({ id: 'masmorra', asset: 'rift-dungeon', params: { seed }, position: [0, 0, 0] });
  return doc;
};
export const RIFT: Vec3 = [19, 0, -19], SKYLIGHT: Vec3 = [-13, 42, -6];
export const START = { x: -18, y: RIFT_LEVELS.lookout, z: 33, heading: Math.PI * 0.94 };

export interface View { name: string; from: Vec3; to: Vec3; fov: number }
export const VIEWS: View[] = [
  { name: 'Conceito', from: [-5, 26.5, 45], to: [-0.5, 12.5, 2], fov: 64 },
  { name: 'Fenda', from: [5, 17, 6], to: [20, 17, -22], fov: 62 },
  { name: 'Cúpula', from: [-13, 20, 15], to: [-25, 17, -12], fov: 58 },
  { name: 'Torre', from: [14, 27, 6], to: [-4, 20, -18], fov: 60 },
  { name: 'Abismo', from: [13, 6.5, 31], to: [-4, 7, 2], fov: 66 },
  { name: 'Galeria', from: [36, 25.5, -13], to: [-8, 15, -8], fov: 64 },
];

/** There is no terrain: only the flooded bottom of the abyss. */
export const ground: Ground = {
  spec: { preset: 'flat', seed: 1, size: [RIFT_SIZE.width, RIFT_SIZE.depth] },
  height: () => 0, floorBelow: () => 0, ceilingAbove: () => Infinity,
  waterSurface: () => RIFT_LEVELS.water,
};
