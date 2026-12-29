import type { Rng } from '../../core/rng.js';
import type { Vec2 } from '../../core/types.js';
import { rectPolygon, round, superellipse } from './geometry.js';
import { gridNetwork } from './networks/grid.js';
import { medievalNetwork } from './networks/medieval.js';
import { organicNetwork } from './networks/organic.js';
import { radialNetwork } from './networks/radial.js';
import type { Gate, LayoutKind, NetworkInput, NetworkOptions, NetworkOutput, StreetNetwork } from './types.js';

const NETWORKS: Record<LayoutKind, (input: NetworkInput, rng: Rng) => NetworkOutput> = {
  organic: organicNetwork, grid: gridNetwork, radial: radialNetwork, medieval: medievalNetwork,
};

/** Gates in the middle of the sides: +Z, then -Z, +X, -X. */
export function defaultGates(width: number, depth: number, count: number): Gate[] {
  const all: Gate[] = [
    { id: 'south', x: 0, z: depth / 2, rotation: 0 }, { id: 'north', x: 0, z: -depth / 2, rotation: 180 },
    { id: 'east', x: width / 2, z: 0, rotation: 90 }, { id: 'west', x: -width / 2, z: 0, rotation: 270 },
  ];
  return all.slice(0, Math.max(1, Math.min(4, count)));
}
export function defaultBoundary(layout: LayoutKind, width: number, depth: number): Vec2[] {
  return layout === 'grid' ? rectPolygon(width, depth) : superellipse(width, depth, layout === 'organic' ? 2.6 : 3.4);
}

/** Streets, square and blocks of a settlement. Deterministic for the same options and rng. */
export function createStreetNetwork(options: NetworkOptions, rng: Rng): StreetNetwork {
  const { layout, width, depth } = options, small = Math.min(width, depth);
  const boundary = options.boundary ?? defaultBoundary(layout, width, depth), gates = options.gates ?? defaultGates(width, depth, small > 110 ? 4 : 2);
  const input: NetworkInput = {
    width, depth, boundary, gates,
    squareSize: round(options.squareSize || Math.min(34, Math.max(11, small * 0.17)), 0.5),
    blockSize: options.blockSize || Math.min(40, Math.max(32, small * 0.3)),
    widths: { main: small > 110 ? 6 : 4.5, street: small > 110 ? 4.5 : 3.5, lane: 3, ...options.streetWidths },
  };
  return { layout, width, depth, boundary, gates, ...NETWORKS[layout](input, rng.fork(`network:${layout}`)) };
}
