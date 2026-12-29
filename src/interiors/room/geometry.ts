import type { JsonValue, TextureRef } from '../../core/types.js';

/** Axis-aligned box in metres. */
export interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
export interface Rect { x: number; z: number; width: number; depth: number }
export type Side = 'back' | 'left' | 'right' | 'front';
export interface WindowSpec { side: Side; at: number; width: number; sill: number; top: number }

const EPS = 0.006;
export const intersects = (a: Box, b: Box): boolean =>
  a.x0 < b.x1 - EPS && b.x0 < a.x1 - EPS && a.z0 < b.z1 - EPS && b.z0 < a.z1 - EPS && a.y0 < b.y1 - EPS && b.y0 < a.y1 - EPS;
export const grow = (b: Box, m: number): Box => ({ ...b, x0: b.x0 - m, x1: b.x1 + m, z0: b.z0 - m, z1: b.z1 + m });
/** Rotation of a piece whose back is against that wall. */
export const SIDE_ROTATION: Record<Side, number> = { back: 0, left: 90, front: 180, right: 270 };
export const mod360 = (a: number): number => ((a % 360) + 360) % 360;
/** Removes floating point noise from stored positions. */
export const tidy = (n: number): number => Math.round(n * 1000) / 1000 || 0;

/** One piece of a group, in the local frame of the group. */
export interface Part {
  asset: string;
  params?: Record<string, JsonValue | TextureRef>;
  x?: number; y?: number; z?: number;
  /** 0, 90, 180 or 270. */
  rot?: number;
  /** Name used for the node id (default: the asset). */
  label?: string;
  /** Depth of the free space needed in front of it. */
  front?: number;
  /** Rugs: ignored by collisions with furniture. */
  flat?: boolean;
  /** Left out, instead of failing the whole group, when it does not fit. */
  optional?: boolean;
  /** Walkable gap in the middle of the piece (barred door), in metres. */
  gap?: number;
}

const objects = (value: JsonValue): { [key: string]: JsonValue }[] =>
  (Array.isArray(value) ? value : []).flatMap((v) => (typeof v === 'object' && v !== null && !Array.isArray(v) ? [v] : []));
const n = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
/** Reads the free-form `blocked` param, ignoring malformed entries. */
export function readRects(value: JsonValue): Rect[] {
  return objects(value).map((r) => ({ x: n(r.x, 0), z: n(r.z, 0), width: n(r.width, 0), depth: n(r.depth, 0) })).filter((r) => r.width > 0 && r.depth > 0);
}
export function readWindows(value: JsonValue): WindowSpec[] {
  return objects(value)
    .filter((w) => w.side === 'back' || w.side === 'left' || w.side === 'right' || w.side === 'front')
    .map((w) => ({ side: w.side as Side, at: n(w.at, 0), width: n(w.width, 1), sill: n(w.sill, 0.9), top: n(w.top, 2.1) }));
}
