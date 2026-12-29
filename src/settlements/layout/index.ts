import { Rng } from '../../core/rng.js';
import { LotAllocator, type Blocked } from './allocator.js';
import { createDistricts, type DistrictOptions } from './districts.js';
import { createStreetNetwork } from './network.js';
import type { Block, DistrictKind, Lot, NetworkOptions, StreetNetwork } from './types.js';
import { pruneStreets } from './terrain.js';

export * from './types.js';
export * from './geometry.js';
export { Occupancy } from './occupancy.js';
export { LotAllocator, listFrontages, samplePoints, type Blocked, type LotRequest } from './allocator.js';
export { createDistricts, type DistrictMap, type DistrictOptions } from './districts.js';
export { createStreetNetwork, defaultBoundary, defaultGates } from './network.js';
export { pruneStreets, type Crossing } from './terrain.js';

export interface LayoutOptions extends NetworkOptions {
  seed: number;
  /** Lot sizes by district: [min, max] frontage and depth. */
  lots?: Partial<Record<DistrictKind, { frontage: [number, number]; depth: [number, number] }>>;
  /** Space between lots. */
  gap?: number;
  districts?: DistrictOptions;
  blocked?: Blocked;
}
export interface SettlementLayout extends Omit<StreetNetwork, 'blocks'> { blocks: Block[]; lots: Lot[] }

/**
 * Complete plan of streets, blocks and lots, without choosing buildings.
 *
 *   const plan = layoutSettlement({ seed: 4, layout: 'medieval', width: 120, depth: 100 });
 *   plan.lots[0].building   // rectangle for the building; its rotation faces the street
 *   plan.lots[0].access     // point of the street in front of the door
 *
 * To choose the building sizes yourself use `createStreetNetwork`, `createDistricts` and `LotAllocator.walk`.
 */
export function layoutSettlement(options: LayoutOptions): SettlementLayout {
  const rng = new Rng(options.seed), net = pruneStreets(createStreetNetwork(options, rng), options.blocked ?? null).network;
  const districts = createDistricts(net, options.districts ?? {}, rng.fork('districts')), land = new LotAllocator(net, districts, options.blocked ?? null), r = rng.fork('lots');
  for (const f of land.frontages) land.walk(f, (p) => {
    const s = options.lots?.[districts.at(p[0], p[1])] ?? { frontage: [7, 12], depth: [12, 20] }, width = r.range(...s.frontage), depth = r.range(...s.depth), house = Math.min(depth, width * 1.1);
    return [{ width, depth: house, yard: depth - house }, { width: s.frontage[0], depth: Math.min(s.depth[0], house), yard: 0 }];
  }, () => options.gap ?? 0.5);
  return { ...net, blocks: net.blocks.map((b) => ({ ...b, district: districts.at(b.center[0], b.center[1]) })), lots: land.lots };
}
