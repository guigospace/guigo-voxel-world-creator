import type { Interiors } from '../../structures/furnish.js';
import type { ComposeContext } from '../../core/types.js';
import type { DistrictKind, LayoutKind, StreetNetwork } from '../layout/index.js';

export const SETTLEMENT_STYLES = ['medieval', 'stone', 'desert', 'nordic', 'elegant'] as const;
export type SettlementStyle = (typeof SETTLEMENT_STYLES)[number];
export const WATER_SIDES = ['none', 'back', 'left', 'right'] as const;
export type WaterSide = (typeof WATER_SIDES)[number];

/** Building that must exist. `where` guides the search; `tries` are alternatives, best first. */
export interface PublicBuilding {
  id: string;
  tries: { asset: string; params?: Record<string, unknown> }[];
  where: 'square' | 'main' | 'gate' | 'religious' | 'craft' | 'noble' | 'edge' | 'quay';
  yard?: number;
}
/** Everything the shared pipeline needs; `village`, `town`, `city`... only fill this in. */
export interface SettlementSpec {
  kind: 'village' | 'town' | 'city' | 'block' | 'harbor';
  width: number; depth: number;
  layout: LayoutKind;
  style: SettlementStyle;
  /** 0 = scattered houses with large yards, 1 = continuous rows. */
  density: number;
  /** 0 = poor, 1 = rich. */
  wealth: number;
  walls: boolean; gates: number;
  waterside: WaterSide;
  /** Depth of the water strip; automatic when missing. */
  waterStrip?: number;
  districts: DistrictKind[];
  publics: PublicBuilding[];
  /** Fraction of the free outer land used by crops, 0..1. */
  farmland: number;
  /** Furniture inside the buildings, default `auto`. */
  interiors?: Interiors;
  /** What stands in the middle of the main square. */
  squareCenter: string;
  /** Ready network instead of a generated one (blocks and harbours). */
  network?: StreetNetwork;
}
export type { ComposeContext };
