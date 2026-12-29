import type { ParamSchema, ParamValues } from '../core/types.js';
import { INTERIORS, INTERIORS_TEXT } from '../structures/furnish.js';
import { DISTRICT_KINDS, LAYOUT_KINDS, type DistrictKind, type LayoutKind } from './layout/index.js';
import { civicProgram, hasWalls } from './compose/program.js';
import { SETTLEMENT_STYLES, WATER_SIDES, type SettlementSpec } from './compose/spec.js';

export const SQUARE_CENTERS = ['fountain', 'statue', 'well', 'tree', 'none'] as const;
interface Defaults { width: number; depth: number; min: number; max: number; layout: LayoutKind; density: number; wealth: number; walls: boolean; gates: number; center: (typeof SQUARE_CENTERS)[number] }

/** Params shared by village, town and city. */
export const settlementParams = (d: Defaults) => ({
  width: { type: 'number', default: d.width, min: d.min, max: d.max, description: 'Size along X in metres, walls, fields and water included' },
  depth: { type: 'number', default: d.depth, min: d.min, max: d.max, description: 'Size along Z in metres; the main entrance is in the middle of the +Z side' },
  layout: { type: 'enum', default: d.layout, options: LAYOUT_KINDS, description: 'Streets: organic = winding road with lanes, grid = planned, radial = rings around a round square, medieval = irregular old town' },
  style: { type: 'enum', default: 'medieval', options: SETTLEMENT_STYLES, description: 'Architecture, paving and vegetation: medieval (half-timbered), stone, desert (adobe), nordic (wood), elegant (white and slate)' },
  density: { type: 'number', default: d.density, min: 0, max: 1, description: '0 = scattered houses with large yards, 1 = continuous rows' },
  wealth: { type: 'number', default: d.wealth, min: 0, max: 1, description: '0 = poor huts and earth roads, 1 = rich houses, more shops, lamps and paving' },
  walls: { type: 'boolean', default: d.walls, description: 'Defensive wall around it (a palisade for villages). Ignored when the land (without the water strip) is under 88 m, or 70 m for villages: no room would be left inside' },
  gates: { type: 'int', default: d.gates, min: 1, max: 4, description: 'Entrances in order: +Z, -Z, +X, -X. Organic layouts only use the first two' },
  waterside: { type: 'enum', default: 'none', options: WATER_SIDES, description: 'Side with a quay, docks and boats: back = -Z, left = -X, right = +X. Water is dug unless the map already has it there' },
  squareCenter: { type: 'enum', default: d.center, options: SQUARE_CENTERS, description: 'Centre piece of the main square' },
  farmland: { type: 'number', default: 0, min: 0, max: 1, description: 'How much of the free land becomes crop fields' },
  interiors: { type: 'enum', default: 'auto', options: INTERIORS, description: INTERIORS_TEXT },
  districts: { type: 'json', default: [], description: `Districts to include, e.g. ["noble","craft"]; empty = automatic by size. Options: ${DISTRICT_KINDS.join(', ')}` },
}) as const satisfies ParamSchema;
export type SettlementValues = ParamValues<ReturnType<typeof settlementParams>>;

export function toSpec(kind: SettlementSpec['kind'], p: SettlementValues): SettlementSpec {
  const districts = (Array.isArray(p.districts) ? p.districts : []).filter((d): d is DistrictKind => (DISTRICT_KINDS as readonly unknown[]).includes(d));
  const spec = {
    kind, width: p.width, depth: p.depth, layout: p.layout, style: p.style, density: p.density, wealth: p.wealth, walls: p.walls, gates: p.layout === 'organic' ? Math.min(2, p.gates) : p.gates,
    waterside: p.waterside, districts, squareCenter: p.squareCenter, farmland: p.farmland, interiors: p.interiors,
  };
  return { ...spec, walls: hasWalls(spec), publics: civicProgram(spec) };
}
