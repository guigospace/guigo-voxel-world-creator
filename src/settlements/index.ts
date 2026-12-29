/** Villages, towns, cities and their pieces, plus the pure street/lot layout engine. */
export { village } from './village.js';
export { town } from './town.js';
export { city } from './city.js';
export { cityBlock } from './city-block.js';
export { plaza } from './plaza.js';
export { harbor } from './harbor.js';
export { composeSettlement } from './compose/settlement.js';
export { SETTLEMENT_STYLES, WATER_SIDES, type PublicBuilding, type SettlementSpec, type SettlementStyle, type WaterSide } from './compose/spec.js';
export {
  createDistricts, createStreetNetwork, defaultGates, DISTRICT_KINDS, LAYOUT_KINDS, layoutSettlement, listFrontages, LotAllocator, obbCorners, obbOverlap, Occupancy, pruneStreets,
  type Block, type Blocked, type DistrictKind, type DistrictMap, type DistrictOptions, type Frontage, type Gate, type LayoutKind, type LayoutOptions, type Lot, type LotRequest, type NetworkOptions, type Obb, type SettlementLayout,
  type Square, type Street, type StreetKind, type StreetNetwork,
} from './layout/index.js';
