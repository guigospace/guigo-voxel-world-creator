import type { JsonValue, TerrainEdit, Vec2 } from '../../core/types.js';
import { hasGenerator } from '../../core/registry.js';
import { townWallGates, townWallInner } from '../../fortress/index.js';
import { insetPolygon, roundPoint, type Gate } from '../layout/index.js';
import { pieceOf, type Piece } from './accept.js';
import { hasWalls } from './program.js';
import type { ComposeContext, SettlementSpec } from './spec.js';
import { lookOf } from './style.js';

export interface WallPlan { piece: Piece; boundary: Vec2[]; gates: Gate[]; roads: TerrainEdit[] }
const SIDE_OF: Record<number, string> = { 0: 'front', 90: 'right', 180: 'back', 270: 'left' };

/** Wall around a rectangle, with the free polygon inside and the points where streets must arrive. Null without a wall generator. */
export function planWalls(spec: SettlementSpec, width: number, depth: number, gates: readonly Gate[], ctx: ComposeContext): WallPlan | null {
  if (!hasWalls(spec) || !hasGenerator('town-wall') || Math.min(width, depth) < 50) return null;
  const wooden = spec.kind === 'village', shape = spec.layout === 'grid' ? 'rect' : 'polygon';
  const wanted = {
    width, depth, shape, gates: gates.map((g) => SIDE_OF[g.rotation]!) as JsonValue, height: wooden ? 3.6 : 6, style: wooden ? 'palisade' : lookOf(spec.style).wall,
  };
  const piece = pieceOf(ctx, 'town-wall', wanted, 1);
  if (!piece) return null;
  const inner = townWallInner(piece.params), boundary = insetPolygon(inner.polygon, 0.3), out: Gate[] = [], roads: TerrainEdit[] = [], texture = lookOf(spec.style).streets.main;
  for (const g of townWallGates(piece.params)) {
    const a = (g.rotation * Math.PI) / 180, dir: Vec2 = [Math.sin(a), Math.cos(a)], reach = (Math.abs(dir[0]) * inner.width + Math.abs(dir[1]) * inner.depth) / 2 - 0.3;
    const x = Math.abs(dir[0]) > 0.5 ? dir[0] * reach : g.x, z = Math.abs(dir[1]) > 0.5 ? dir[1] * reach : g.z;
    out.push({ id: gates.find((q) => q.rotation === Math.round(g.rotation) % 360)?.id ?? `gate-${out.length + 1}`, x, z, rotation: Math.round(g.rotation) % 360 });
    // a water gate opens to the quay, a few metres further
    const reachOut = spec.waterside !== 'none' && g.rotation === { back: 180, right: 90, left: 270 }[spec.waterside] ? 3 : 0;
    const outer: Vec2 = [Math.abs(dir[0]) > 0.5 ? (dir[0] * width) / 2 : x, Math.abs(dir[1]) > 0.5 ? (dir[1] * depth) / 2 : z];
    roads.push({ type: 'path', points: [roundPoint([outer[0] + dir[0] * reachOut, outer[1] + dir[1] * reachOut]), roundPoint([x - dir[0] * 2, z - dir[1] * 2])], width: Math.min(g.width, 4.5), texture });
  }
  return { piece, boundary, gates: out, roads };
}
