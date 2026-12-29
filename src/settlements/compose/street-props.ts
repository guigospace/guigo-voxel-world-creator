import type { Rng } from '../../core/rng.js';
import { headingOf, lineLength, pointAlong, type LotAllocator, type Obb, type Street } from '../layout/index.js';
import { pieceOf } from './accept.js';
import type { Groups } from './groups.js';
import type { ComposeContext, SettlementSpec } from './spec.js';

/** Lamps at a regular pace on alternating sides, plus benches and a signpost at the entrances. */
export function furnishStreets(spec: SettlementSpec, land: LotAllocator, groups: Groups, groupOf: (s: Street) => string, ctx: ComposeContext, rng: Rng): void {
  const lamp = pieceOf(ctx, 'lamp-post'), bench = pieceOf(ctx, 'bench', {}, 1), sign = pieceOf(ctx, 'signpost'), village = spec.kind === 'village';
  for (const s of land.net.streets) {
    const len = lineLength(s.points), pace = (s.kind === 'main' ? 13 : 17) * (village ? 1.5 : 1) * (1.25 - spec.wealth * 0.4), n = Math.floor(len / pace), start = (len - (n - 1) * pace) / 2;
    if (s.kind === 'lane' && (village || spec.wealth < 0.4)) continue;
    for (let i = 0; i < n; i++) {
      const { point, direction } = pointAlong(s.points, start + i * pace), first = i % 2 ? 1 : -1;
      for (const side of [first, -first]) {
        const nx = direction[1] * side, nz = -direction[0] * side, rotation = headingOf(-nx, -nz);
        const spot = (piece: { size: { width: number; depth: number } }, shift: number): Obb => { const d = s.width / 2 + piece.size.depth / 2 + 0.04; return { x: point[0] + nx * d + direction[0] * shift, z: point[1] + nz * d + direction[1] * shift, width: piece.size.width, depth: piece.size.depth, rotation }; };
        if (!lamp) break;
        const box = spot(lamp, 0);
        if (!land.buildable(box)) continue;
        land.occupancy.add(box, 'prop'); groups.place(groupOf(s), groups.nextId('lamp'), lamp, box.x, box.z, { rotation });
        if (bench && s.kind === 'main' && rng.chance(0.3)) { const b = spot(bench, 2.2); if (land.buildable(b, 0.05)) { land.occupancy.add(b, 'prop'); groups.place(groupOf(s), groups.nextId('bench'), bench, b.x, b.z, { rotation }); } }
        break;
      }
    }
  }
  const gate = land.net.gates[0], main = land.net.streets.find((s) => s.kind === 'main');
  if (sign && gate && main) for (const [along, side] of [[3, 1], [3, -1], [6, 1], [6, -1], [10, 1], [10, -1]] as const) {
    const { point, direction } = pointAlong(main.points, along), d = main.width / 2 + sign.size.depth / 2 + 0.2, box: Obb = { x: point[0] + direction[1] * side * d, z: point[1] - direction[0] * side * d, width: sign.size.width, depth: sign.size.depth, rotation: 0 };
    if (!land.buildable(box)) continue;
    land.occupancy.add(box, 'prop'); groups.place(groupOf(main), 'signpost', sign, box.x, box.z);
    break;
  }
}
