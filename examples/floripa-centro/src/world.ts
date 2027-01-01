/** The city as a document, and where to look at it from. */
import { createWorld, FLORIPA, type Vec3, type WorldDocument } from 'guigo-voxel-world-creator';

export const createCity = (seed: number): WorldDocument => {
  const doc = createWorld({ name: 'Centro Histórico de Florianópolis', seed });
  doc.terrain = { preset: 'floripa-bay', seed: 7, size: FLORIPA.size, voxelSize: 0.5 };
  // the continent is far: the scenery has to reach it
  doc.backdrop = { distance: 1050, hills: 0, trees: 0.75, undergrowth: 0.4 };
  doc.nodes.push({ id: 'centro', asset: 'floripa-centro', params: { seed }, position: [0, 0, 0] }, { id: 'horizonte', asset: 'floripa-horizonte', params: { seed }, position: [0, 0, 0] });
  return doc;
};
export const START = { x: 110, z: 70, heading: Math.PI };
/** `reach` = metres around `to` with shadows. */
export interface View { name: string; from: Vec3; to: Vec3; fov: number; reach: number }
export const VIEWS: View[] = [
  { name: 'Panorama', from: [205, 72, -128], to: [0, 4, 62], fov: 54, reach: 230 },
  { name: 'Mercado', from: [-70, 17, 66], to: [-122, 7, 101], fov: 58, reach: 90 },
  { name: 'Vão do Mercado', from: [-103, 5.4, 110.5], to: [-135, 4.6, 106], fov: 62, reach: 70 },
  { name: 'Praça XV', from: [112, 15, 70], to: [128, 8, 0], fov: 58, reach: 100 },
  { name: 'Figueira', from: [121, 7, -10], to: [133, 8.5, -28], fov: 66, reach: 50 },
  { name: 'Palácio', from: [103, 9.5, -46], to: [75, 11, -71], fov: 64, reach: 60 },
  { name: 'Ponte', from: [-62, 9, 148], to: [-420, 30, 400], fov: 50, reach: 120 },
];
export const HOURS = [{ name: 'Dia', hour: 10 }, { name: 'Pôr do sol', hour: 17.7 }, { name: 'Noite', hour: 20.5 }];
