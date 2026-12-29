import type { Rng } from '../../core/rng.js';
import type { Vec2 } from '../../core/types.js';
import { distanceToLine, headingOf, insidePolygon, obbCorners, samplePoints, type Blocked, type LotAllocator, type Obb } from '../layout/index.js';
import { pieceOf, type Piece } from './accept.js';
import type { Groups } from './groups.js';
import type { ComposeContext, SettlementSpec } from './spec.js';
import { lookOf } from './style.js';
import type { Props } from './yards.js';

/** Crop fields around a village, aligned with the nearest street. They may use the corners outside the rounded border. */
export function placeFields(spec: SettlementSpec, land: LotAllocator, groups: Groups, ctx: ComposeContext, blocked: Blocked | null, terraces: boolean, rng: Rng): void {
  if (spec.farmland <= 0) return;
  const crops = lookOf(spec.style).crops, sizes = [[14, 10], [10, 8], [7, 6]] as const;
  const pieces = sizes.map(([w, d], i) => [0, 1].map((k) => pieceOf(ctx, 'crop-field', { width: w, depth: d, crop: [crops[(i + k * 2) % crops.length]!, ...crops] }, 1 + k)).filter((p): p is Piece => !!p));
  const scare = pieceOf(ctx, 'scarecrow'), hay = pieceOf(ctx, 'haystack', {}, 1), hw = spec.width / 2 - 0.5, hd = spec.depth / 2 - 0.5;
  let budget = spec.width * spec.depth * 0.3 * spec.farmland, n = 0;
  groups.open('fields', 'Crop fields', [0, 0], ['district:fields', 'role:farm']);
  for (const [tier, options] of pieces.entries()) for (let tries = 0; options.length && tries < 260 && budget > 0; tries++) {
    const p: Vec2 = [rng.range(-hw, hw), rng.range(-hd, hd)], piece = options[tries % options.length]!;
    let best = Infinity, dir: Vec2 = [0, 1];
    for (const s of land.net.streets) for (let i = 1; i < s.points.length; i++) { const a = s.points[i - 1]!, b = s.points[i]!, d = distanceToLine([a, b], p[0], p[1]); if (d < best) { best = d; dir = [b[0] - a[0], b[1] - a[1]]; } }
    const rotation = Math.round((headingOf(dir[0], dir[1]) + 90) / 5) * 5 % 360, box: Obb = { x: p[0], z: p[1], width: piece.size.width, depth: piece.size.depth, rotation };
    if (obbCorners(box).some((c) => Math.abs(c[0]) > hw || Math.abs(c[1]) > hd || (spec.walls && !insidePolygon(land.net.boundary, c))) || !land.occupancy.free(box, tier ? 1.4 : 1.8) || (blocked && samplePoints(box).some((c) => blocked(c[0], c[1]))) || (terraces && ctx.ground && samplePoints(box).some((c) => ctx.ground!.slope(...c) > 0.35))) continue;
    land.occupancy.add(box, 'field'); budget -= box.width * box.depth; n++;
    groups.place('fields', groups.nextId('field'), piece, box.x, box.z, { rotation });
    const extra = n % 3 === 1 ? scare : n % 3 === 2 ? hay : null;
    if (extra === scare && scare) groups.place('fields', groups.nextId('scarecrow'), scare, box.x, box.z, { rotation });
    else if (extra) { const b: Obb = { x: box.x, z: box.z, width: extra.size.width, depth: extra.size.depth, rotation }, a = (rotation * Math.PI) / 180, d = box.width / 2 + extra.size.width / 2 + 0.4; b.x += Math.cos(a) * d; b.z -= Math.sin(a) * d; if (Math.abs(b.x) < hw - 1 && Math.abs(b.z) < hd - 1 && (!spec.walls || insidePolygon(land.net.boundary, [b.x, b.z])) && land.occupancy.free(b, 0.2)) { land.occupancy.add(b, 'prop'); groups.place('fields', groups.nextId('haystack'), extra, b.x, b.z, { rotation }); } }
  }
}
/** Trees and bushes where nothing was built: inside the blocks and near the border. */
export function plantTrees(spec: SettlementSpec, land: LotAllocator, groups: Groups, props: Props, blocked: Blocked | null, groupAt: (x: number, z: number) => string, rng: Rng): void {
  const hw = spec.width / 2 - 2.5, hd = spec.depth / 2 - 2.5, trees = [props.tree1, props.tree2, props.tree3].filter((p): p is Piece => !!p);
  if (!trees.length || hw <= 0) return;
  const target = Math.round((spec.width * spec.depth) / (spec.kind === 'village' ? 130 : 170) * (spec.style === 'desert' ? 0.4 : 1));
  for (let i = 0, n = 0; i < target * 6 && n < target; i++) {
    const x = rng.range(-hw, hw), z = rng.range(-hd, hd), small = props.bush && rng.chance(0.3), piece = small ? props.bush! : rng.pick(trees);
    if (spec.walls && !insidePolygon(land.net.boundary, [x, z])) continue;
    const r = piece.size.width / 2;
    if (Math.abs(x) + r > spec.width / 2 || Math.abs(z) + r > spec.depth / 2 || blocked?.(x, z)) continue;
    // the crown may touch a roof edge, the trunk needs room
    const box: Obb = { x, z, width: piece.size.width * 0.72, depth: piece.size.depth * 0.72, rotation: 0 };
    if (!land.occupancy.free(box, 0.3)) continue;
    land.occupancy.add(box, 'prop'); n++;
    groups.place(groupAt(x, z), groups.nextId(small ? 'bush' : 'tree'), piece, x, z, { rotation: rng.int(0, 3) * 90 });
  }
}
