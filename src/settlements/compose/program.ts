import type { PublicBuilding, SettlementSpec } from './spec.js';

const CHURCHES = [{ width: 9, length: 15, tower: 'front' }, { width: 7, length: 10, tower: 'front' }, { width: 7, length: 10, tower: 'none' }];
/** `from` skips the largest versions. */
const church = (id: string, where: PublicBuilding['where'], from: number, yard = 3): PublicBuilding => ({ id, where, yard, tries: CHURCHES.slice(from).map((params) => ({ asset: 'church', params })) });
/** Smaller versions, tried when the normal one does not fit. */
const COMPACT: Record<string, Record<string, unknown>> = {
  tavern: { terrace: false, width: 10, depth: 9 }, blacksmith: { width: 10, depth: 7 }, stable: { stalls: 2, depth: 5 }, barn: { width: 7, depth: 9 }, warehouse: { width: 7, depth: 9 }, bakery: { width: 7, depth: 7 },
  'town-hall': { width: 14, depth: 9 }, 'guild-hall': { width: 10, depth: 11 }, manor: { width: 18, depth: 11 },
};
/** Required building with its normal and compact sizes. */
export const one = (id: string, where: PublicBuilding['where'], asset = id, yard = 0, params: Record<string, unknown> = {}): PublicBuilding => ({ id, where, yard, tries: [{ asset, params }, ...(COMPACT[asset] ? [{ asset, params: { ...params, ...COMPACT[asset] } }] : [])] });

/** Smaller places have no room left inside a wall. */
export function hasWalls(spec: Pick<SettlementSpec, 'walls' | 'kind' | 'width' | 'depth' | 'waterside'>): boolean {
  const strip = 21, width = spec.width - (spec.waterside === 'left' || spec.waterside === 'right' ? strip : 0), depth = spec.depth - (spec.waterside === 'back' ? strip : 0);
  return spec.walls && Math.min(width, depth) >= (spec.kind === 'village' ? 70 : 88);
}

/** Buildings every settlement of this kind and size must have, most important first. */
export function civicProgram(spec: Pick<SettlementSpec, 'kind' | 'width' | 'depth' | 'wealth' | 'waterside' | 'walls'>): PublicBuilding[] {
  // land left by walls and water
  const ring = hasWalls(spec) ? (spec.kind === 'village' ? 9 : 17) : 0, strip = spec.waterside === 'none' ? 0 : 18;
  const area = Math.max(0, spec.width - ring - (spec.waterside === 'back' ? 0 : strip)) * Math.max(0, spec.depth - ring - (spec.waterside === 'back' ? strip : 0)), wet = spec.waterside !== 'none', out: PublicBuilding[] = [];
  if (spec.kind === 'village') {
    out.push(one('tavern', 'main'), one('blacksmith', 'gate'));
    if (area > 3800) out.push(church('church', 'square', 1), one('barn', 'edge', 'barn', 3));
    if (area > 6500) out.push(one('windmill', 'edge'));
    if (area > 9000) out.push(one('bakery', 'main'), one('stable', 'gate', 'stable', 3));
    if (wet) out.unshift(one('warehouse', 'quay'));
    return out;
  }
  // the widest first: they have the fewest places to go
  out.push(one('town-hall', 'square'));
  if (spec.kind === 'city' || area > 13000) out.push(one('manor', 'noble', 'manor', 6));
  out.push(church('church', area > 20000 ? 'religious' : 'square', spec.wealth > 0.35 ? 0 : 1), one('tavern', 'main'), one('blacksmith', 'craft'), one('bakery', 'main'));
  if (wet || area > 8000) out.push(one('warehouse', wet ? 'quay' : 'craft'));
  if (area > 8000) out.push(one('guild-hall', 'square'), one('stable', 'gate', 'stable', 3));
  if (area > 24000) out.push(one('gate-tavern', 'gate', 'tavern'), church('chapel', 'edge', 2, 2));
  if (wet && area > 11000) out.push(one('harbor-tavern', 'quay', 'tavern'), one('harbor-warehouse', 'quay', 'warehouse'));
  return out;
}
