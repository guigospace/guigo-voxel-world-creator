import { dist, pointAlong, type Lot, type LotAllocator } from '../layout/index.js';
import { pieceOf, type Piece } from './accept.js';
import type { ComposeContext, SettlementSpec } from './spec.js';
import { buildingStyles } from './style.js';

export interface PlacedBuilding { lot: Lot; piece: Piece; id: string; role: 'public' | 'home' | 'work'; label: string }

/** Values of `look` for churches, barns and windmills, which have their own materials. */
const LOOKS: Record<SettlementSpec['style'], string[]> = { medieval: ['stone', 'plaster', 'red'], stone: ['stone', 'weathered'], desert: ['white', 'plaster', 'weathered'], nordic: ['wood', 'weathered'], elegant: ['white', 'plaster', 'red'] };

/** Finds the best free frontage for each required building, before the houses take the land. */
export function placePublics(spec: SettlementSpec, land: LotAllocator, ctx: ComposeContext): PlacedBuilding[] {
  const out: PlacedBuilding[] = [], sq = land.net.squares[0], center = sq?.center ?? [0, 0], gate = land.net.gates[0] ?? { x: 0, z: spec.depth / 2 };
  const span = Math.max(spec.width, spec.depth), anchor = (kind: string): readonly [number, number] | null => land.districts.anchors.find((a) => a.kind === kind)?.at ?? null;
  for (const b of spec.publics) {
    const style = buildingStyles(spec, b.where === 'noble' || b.where === 'square' ? 'centre' : 'craft').map((s) => s[0]);
    const pieces = b.tries.map((t) => pieceOf(ctx, t.asset, { style, look: LOOKS[spec.style], ...t.params }, 1)).filter((p): p is Piece => !!p);
    if (!pieces.length) continue;
    const spots = land.frontages.flatMap((f) => {
      const list: { f: typeof f; s: number; score: number }[] = [];
      for (let s = 0; s < f.length - 4; s += 2) {
        const mid = pointAlong(f.points, s + pieces[0]!.size.width / 2), p = mid.point, d = dist(p, center as [number, number]) - (sq?.size ?? 0) / 2;
        const nx = mid.direction[1] * f.side, nz = -mid.direction[0] * f.side, facing = ((center[0] - p[0]) * -nx + (center[1] - p[1]) * -nz) / (Math.hypot(center[0] - p[0], center[1] - p[1]) || 1);
        const near = Math.max(0, d) / span, street = { square: 0, main: 0.04, street: 0.12, lane: 0.2 }[f.kind], a = anchor(b.where);
        let score: number;
        switch (b.where) {
          // looks at the square; the far side, seen from the gate, is the place of honour
          case 'square': score = near * 3 + (facing > 0.6 ? 0 : 0.5) + ((p[1] - center[1]) / span) * 0.6; break;
          case 'main': score = near + street * 2 + (facing > 0.6 ? -0.05 : 0); break;
          case 'gate': score = dist(p, [gate.x, gate.z]) / span + street * 2; break;
          case 'edge': score = -dist(p, center as [number, number]) / span + (f.kind === 'main' ? 0.15 : 0); break;
          case 'quay': score = (f.street.startsWith('quay') ? 0 : 1) + near; break;
          default: score = (a ? dist(p, a as [number, number]) / span : near) + street * 0.5;
        }
        list.push({ f, s, score });
      }
      return list;
    }).sort((x, y) => x.score - y.score);
    // every size looks for its best place; smaller ones need a clearly better one
    let best: { lot: Lot; piece: Piece; score: number } | null = null;
    for (const [i, piece] of pieces.entries()) for (const [k, setback] of [b.where === 'square' ? 1.6 : 1.2, 0.4].entries()) {
      const extra = i * 0.12 + k * 0.1;
      for (const { f, s, score } of spots) {
        if (best && score + extra >= best.score) break;
        const lot = land.fit(f, s, { width: piece.size.width, depth: piece.size.depth, yard: b.yard ?? 0, setback, side: 0.6 });
        if (lot) { best = { lot, piece, score: score + extra }; break; }
      }
    }
    if (best) out.push({ lot: land.reserve(best.lot), piece: best.piece, id: b.id, role: 'public', label: b.id });
  }
  return out;
}
