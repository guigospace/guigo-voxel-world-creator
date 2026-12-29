import type { TextureRef } from '../../core/types.js';
import type { DistrictKind } from '../layout/index.js';
import type { SettlementSpec, SettlementStyle } from './spec.js';

/** Building styles by wealth: [style id, weight]. Ids of the structures module. */
interface Look {
  poor: [string, number][]; common: [string, number][]; rich: [string, number][];
  wall: string[]; trees: string[]; crops: string[];
  streets: { main: TextureRef; street: TextureRef; lane: TextureRef; curb: TextureRef; square: TextureRef };
  yard: TextureRef; packed: TextureRef;
}
const LOOKS: Record<SettlementStyle, Look> = {
  medieval: {
    poor: [['timber', 3], ['log', 1]], common: [['timber', 5], ['plaster', 1], ['brick', 1], ['stone', 1]], rich: [['brick', 2], ['stone', 2], ['timber', 2]],
    wall: ['castle'], trees: ['oak', 'birch', 'oak'], crops: ['wheat', 'carrot', 'cabbage', 'corn'],
    streets: { main: 'cobbled_street', street: { id: 'cobbled_street', shade: 0.94 }, lane: 'gravel', curb: 'flagstone', square: 'paving_stone' }, yard: 'grass', packed: 'dirt',
  },
  stone: {
    poor: [['stone', 3], ['timber', 1]], common: [['stone', 4], ['brick', 1]], rich: [['stone', 2], ['elegant', 1]],
    wall: ['castle', 'dark'], trees: ['oak', 'pine', 'birch'], crops: ['cabbage', 'wheat', 'carrot'],
    streets: { main: 'flagstone', street: 'cobbled_street', lane: 'gravel', curb: { id: 'stone_bricks', mapping: 'top' }, square: 'flagstone' }, yard: 'grass', packed: 'gravel',
  },
  desert: {
    poor: [['adobe', 1]], common: [['adobe', 1]], rich: [['adobe', 2], ['plaster', 3]],
    wall: ['desert'], trees: ['palm', 'acacia'], crops: ['wheat', 'corn', 'cabbage'],
    streets: { main: 'sandstone', street: { id: 'sandstone', shade: 0.92 }, lane: 'sand', curb: { id: 'sandstone', shade: 0.8 }, square: 'mosaic_sun' }, yard: 'sand', packed: 'sand',
  },
  nordic: {
    poor: [['log', 2], ['nordic', 1]], common: [['nordic', 4], ['log', 2]], rich: [['nordic', 3], ['stone', 1]],
    wall: ['nordic'], trees: ['pine', 'birch'], crops: ['cabbage', 'carrot', 'wheat'],
    streets: { main: 'gravel', street: 'dirt_path', lane: 'dirt_path', curb: 'dirt', square: { id: 'cobblestone', mapping: 'top' } }, yard: 'grass_dark', packed: 'dirt',
  },
  elegant: {
    poor: [['plaster', 2], ['brick', 1]], common: [['plaster', 3], ['brick', 2], ['elegant', 2]], rich: [['elegant', 1]],
    wall: ['elven', 'castle'], trees: ['cherry', 'birch', 'willow'], crops: ['wheat', 'cabbage', 'corn'],
    streets: { main: 'paving_stone', street: 'flagstone', lane: 'cobbled_street', curb: 'limestone', square: 'checker_marble' }, yard: 'grass', packed: 'gravel',
  },
};
export const lookOf = (style: SettlementStyle): Look => LOOKS[style];
export type { Look };

/** Street surface: villages have earth roads, richer places paved ones. */
export function streetTextures(spec: SettlementSpec): Look['streets'] {
  const s = lookOf(spec.style).streets;
  if (spec.kind !== 'village') return spec.wealth < 0.3 ? { ...s, street: s.lane, lane: 'dirt_path' } : s;
  const soft: TextureRef = spec.style === 'desert' ? 'sand_ripples' : 'dirt_path';
  return { main: spec.wealth > 0.65 ? s.main : soft, street: soft, lane: soft, curb: spec.style === 'desert' ? 'sand' : 'dirt', square: spec.style === 'desert' ? 'sandstone' : spec.wealth > 0.65 ? s.square : 'grass_flowers' };
}
/** Ground of a block, or null to leave the natural one. */
export function districtGround(spec: SettlementSpec, d: DistrictKind): TextureRef | null {
  if (spec.kind === 'village') return null;
  const look = lookOf(spec.style);
  if (d === 'market' || d === 'centre' || d === 'docks') return spec.style === 'desert' ? look.packed : { id: 'cobblestone', shade: 0.9, mapping: 'top' };
  return d === 'craft' || d === 'poor' ? look.packed : null;
}
/** Building style preferences for a district, most likely first. */
export function buildingStyles(spec: SettlementSpec, d: DistrictKind): [string, number][] {
  const look = lookOf(spec.style), rich = d === 'noble' || (spec.wealth > 0.75 && (d === 'centre' || d === 'market'));
  return rich ? look.rich : d === 'poor' || spec.wealth < 0.25 ? look.poor : look.common;
}
