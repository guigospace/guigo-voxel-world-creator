import type { Vec2 } from '../../core/types.js';

/**
 * Pure street/lot planning: no generator ids, no scene nodes. Metres, centred on the origin,
 * main entrance on +Z. Rotations follow the scene: 0 faces +Z, 90 faces +X.
 */

export type LayoutKind = 'organic' | 'grid' | 'radial' | 'medieval';
export const LAYOUT_KINDS = ['organic', 'grid', 'radial', 'medieval'] as const;

export type DistrictKind = 'market' | 'centre' | 'residential' | 'craft' | 'noble' | 'poor' | 'docks' | 'religious';
export const DISTRICT_KINDS = ['market', 'centre', 'residential', 'craft', 'noble', 'poor', 'docks', 'religious'] as const;

export type StreetKind = 'main' | 'street' | 'lane';

/** Oriented rectangle: `width` along its local X, `depth` along its local Z, turned by `rotation` degrees. */
export interface Obb { x: number; z: number; width: number; depth: number; rotation: number }

export interface Street { id: string; kind: StreetKind; points: Vec2[]; width: number }

/** Land between streets. `polygon` is inset, so it never covers a street. */
export interface Block { id: string; polygon: Vec2[]; center: Vec2; area: number; district: DistrictKind }

/** Open public space. */
export interface Square {
  id: string; center: Vec2; shape: 'square' | 'round';
  /** Side or diameter of the usable area. */
  size: number; rotation: number;
  /** Whole paved area; can be larger and irregular. */
  polygon: Vec2[];
  /** True when streets already surround it; otherwise lots front directly on its edges. */
  ringed: boolean;
}

/** Entrance of the settlement. `rotation` looks outwards (0 = +Z). */
export interface Gate { id: string; x: number; z: number; rotation: number }

/** One side of a street (or an edge of a square) where lots can open. */
export interface Frontage {
  id: string; street: string; kind: StreetKind | 'square'; points: Vec2[]; length: number;
  /** +1 or -1: which side of the direction of travel. */
  side: 1 | -1;
  /** Distance from the line to the edge of the carriageway. */
  offset: number;
}

/** A building plot with access to a street. */
export interface Lot extends Obb {
  id: string; street: string; frontage: string; kind: Frontage['kind']; district: DistrictKind;
  /** Block id, or null in layouts without closed blocks. */
  block: string | null;
  /** Position along the frontage, in metres. */
  along: number;
  /** Rectangle for the building, at the front of the lot. */
  building: Obb;
  /** Middle of the front edge of the building, and the point of the street in front of it. */
  door: Vec2; access: Vec2;
  /** Depth of the free land behind the building. */
  yard: number;
  area: number;
}

export interface NetworkOptions {
  layout: LayoutKind; width: number; depth: number;
  /** Convex border. By default a rounded shape (organic, medieval, radial) or the full rectangle (grid). */
  boundary?: Vec2[];
  /** Entrances; the first is the main one. By default one on +Z, plus others according to the size. */
  gates?: Gate[];
  /** Side or diameter of the main square; 0 = automatic. */
  squareSize?: number;
  /** Approximate distance between parallel streets; 0 = automatic. */
  blockSize?: number;
  streetWidths?: Partial<Record<StreetKind, number>>;
}

export interface StreetNetwork {
  layout: LayoutKind; width: number; depth: number; boundary: Vec2[]; gates: Gate[];
  streets: Street[]; squares: Square[]; blocks: Omit<Block, 'district'>[];
}
/** What every network generator receives, with the defaults already filled in. */
export interface NetworkInput {
  width: number; depth: number; boundary: Vec2[]; gates: Gate[]; squareSize: number; blockSize: number;
  widths: Record<StreetKind, number>;
}
export type NetworkOutput = Pick<StreetNetwork, 'streets' | 'squares' | 'blocks'>;
