import { hasGenerator } from '../../core/registry.js';
import type { Vec2 } from '../../core/types.js';
import {
  centroid, createDistricts, createStreetNetwork, defaultBoundary, defaultGates, insetPolygon, intersectConvex, lineLength, LotAllocator, polygonArea, pruneStreets, rectPolygon, round,
  type Blocked, type Crossing, type DistrictMap, type Gate, type StreetNetwork,
} from '../layout/index.js';
import { placePublics, type PlacedBuilding } from './publics.js';
import type { ComposeContext, SettlementSpec } from './spec.js';
import { planWalls, type WallPlan } from './walls.js';
import { addQuay, QUAY_WIDTH, waterBox, type Waterfront } from './waterfront.js';

export interface LandArea { width: number; depth: number; x: number; z: number }
export interface Site { net: StreetNetwork; crossings: Crossing[]; districts: DistrictMap; land: LotAllocator; walls: WallPlan | null; buildings: PlacedBuilding[] }
const PLANS = 7;

/** Land rectangle left by the water strip: its size and centre. */
export function landArea(spec: SettlementSpec, w: Waterfront | null): LandArea {
  // a walled town keeps its quay outside the walls
  const s = w ? w.strip + (spec.walls ? QUAY_WIDTH + 1 : 0) : 0;
  switch (spec.waterside) {
    case 'back': return { width: spec.width, depth: spec.depth - s, x: 0, z: s / 2 };
    case 'left': return { width: spec.width - s, depth: spec.depth, x: s / 2, z: 0 };
    case 'right': return { width: spec.width - s, depth: spec.depth, x: -s / 2, z: 0 };
    default: return { width: spec.width, depth: spec.depth, x: 0, z: 0 };
  }
}
function moveNetwork(n: StreetNetwork, x: number, z: number): StreetNetwork {
  const m = (p: Vec2): Vec2 => [round(p[0] + x), round(p[1] + z)];
  return {
    ...n, boundary: n.boundary.map(m), gates: n.gates.map((g) => ({ ...g, x: g.x + x, z: g.z + z })), streets: n.streets.map((s) => ({ ...s, points: s.points.map(m) })),
    squares: n.squares.map((s) => ({ ...s, center: m(s.center), polygon: s.polygon.map(m) })), blocks: n.blocks.map((b) => ({ ...b, center: m(b.center), polygon: b.polygon.map(m) })),
  };
}

/** Lane just inside the wall, so the outer blocks have streets on every side. */
function addWallLane(net: StreetNetwork): StreetNetwork {
  const ring = insetPolygon(net.boundary, 1.6), inner = insetPolygon(net.boundary, 3.2);
  if (ring.length < 3) return net;
  const blocks = net.blocks.map((b) => {
    const polygon = intersectConvex(b.polygon, inner);
    return { ...b, polygon, center: polygon.length > 2 ? centroid(polygon) : b.center, area: polygonArea(polygon) };
  }).filter((b) => b.polygon.length > 2 && b.area > 60);
  return { ...net, blocks, streets: [...net.streets, { id: 'wall-lane', kind: 'lane', width: 3, points: [...ring, ring[0]!] }] };
}

/**
 * Draws up to seven street plans and keeps the best: first the one where every required building fits,
 * then the one that loses least to water and cliffs. On easy land the first plan is almost always kept.
 */
export function chooseSite(spec: SettlementSpec, ctx: ComposeContext, water: Waterfront | null, area: LandArea, blocked: Blocked | null): Site {
  const { rng } = ctx;
  let gates: Gate[] = defaultGates(area.width, area.depth, spec.gates);
  if (water && !gates.some((g) => g.rotation === water.heading)) gates = [...gates, ...defaultGates(area.width, area.depth, 4).filter((g) => g.rotation === water.heading)];
  const walls = planWalls(spec, area.width, area.depth, gates, ctx);
  const streets = (r: ComposeContext['rng'], attempt: number): StreetNetwork => {
    if (spec.network) return spec.network;
    const small = Math.min(area.width, area.depth), base = spec.kind === 'village' ? Math.max(32, Math.min(40, small * 0.3)) : Math.min(41 - spec.density * 8, Math.max(31, small * 0.29));
    // later attempts try wider blocks and a smaller square, which leave room for large buildings
    const blockSize = base * (1 + attempt * 0.05), squareSize = Math.min(34, Math.max(11, small * 0.17)) * (1 - attempt * 0.05);
    const boundary = walls?.boundary ?? (water && spec.layout !== 'organic' ? rectPolygon(area.width, area.depth) : defaultBoundary(spec.layout, area.width, area.depth));
    let n = createStreetNetwork({ layout: spec.layout, width: area.width, depth: area.depth, blockSize, squareSize, gates: walls?.gates ?? gates, boundary }, r);
    // radial towns already end in a ring street with a row of houses against the wall
    if (walls && (spec.layout === 'medieval' || spec.layout === 'grid')) n = addWallLane(n);
    n = moveNetwork(n, area.x, area.z);
    if (!water || walls) return n;
    return addQuay({ ...n, boundary: water.heading === 180 || spec.layout !== 'organic' ? n.boundary : rectPolygon(area.width, area.depth, area.x, area.z) }, water, (water.heading === 180 ? area.width : area.depth) / 2 - 1);
  };
  const wanted = spec.publics.filter((b) => b.tries.some((t) => hasGenerator(t.asset))).length;
  let best: Site | null = null, bestScore = -Infinity;
  for (let i = 0; i < (spec.network ? 1 : PLANS); i++) {
    const r = i ? rng.fork(`plan-${i}`) : rng, full = streets(r, i), { network: net, crossings } = pruneStreets(full, blocked);
    const districts = createDistricts(net, { kinds: spec.districts, waterside: water?.heading ?? null }, r.fork('districts')), land = new LotAllocator(net, districts, blocked);
    for (const g of net.gates) land.occupancy.add({ x: g.x, z: g.z, width: 6, depth: 5, rotation: g.rotation }, 'gate');
    if (water) land.occupancy.add(waterBox(water), 'water');
    const buildings = placePublics(spec, land, ctx), length = (n: StreetNetwork): number => n.streets.reduce((s, q) => s + lineLength(q.points), 0);
    const flooded = blocked ? net.squares.reduce((s, q) => s + [...q.polygon, q.center].filter((p) => blocked(p[0], p[1])).length, 0) : 0, lost = 1 - length(net) / length(full);
    const score = buildings.length * 1000 + (blocked ? length(net) - flooded * 60 : 0);
    if (score > bestScore) { bestScore = score; best = { net, crossings, districts, land, walls, buildings }; }
    if (buildings.length >= wanted && !flooded && lost < 0.05) break;
  }
  return best!;
}
