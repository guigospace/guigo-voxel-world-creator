import { defineComposer } from '../core/registry.js';
import type { SceneNode, TerrainEdit, Vec2 } from '../core/types.js';
import { hasTexture } from '../textures/index.js';
import { headingOf, Occupancy, round, type Obb } from './layout/index.js';
import { firstPiece, pieceOf, type Piece } from './compose/accept.js';

const CENTERS = ['fountain', 'statue', 'well', 'tree', 'none'] as const;
const GOODS = ['apples', 'bread', 'cloth', 'fish', 'pottery', 'vegetables', 'potions'];
const AWNINGS = ['striped_red', 'striped_blue', 'striped_green', 'striped_yellow'].map((t) => (hasTexture(t) ? t : 'canvas'));
/** Free corridor along both axes, so streets can cross the square. */
const AISLE = 4;

export const plaza = defineComposer({
  id: 'plaza', name: 'Plaza', category: 'city',
  description: 'Paved public square with a centre piece (fountain, statue, well or tree), benches, lamps, trees and market stalls. The two axes stay free for people to cross. Has no buildings: use `city-block` or `town` for those.',
  tags: ['square', 'market', 'public', 'town', 'stalls', 'fountain'],
  params: {
    size: { type: 'number', default: 24, min: 8, max: 60, description: 'Side of the square, or diameter when round, in metres' },
    shape: { type: 'enum', default: 'square', options: ['square', 'round'], description: 'Outline' },
    center: { type: 'enum', default: 'fountain', options: CENTERS, description: 'What stands in the middle' },
    stalls: { type: 'int', default: 6, min: 0, max: 40, description: 'Wanted number of market stalls; fewer are placed when there is no room' },
    trees: { type: 'boolean', default: true, description: 'Trees near the corners' },
    species: { type: 'string', default: 'oak', description: 'Tree species (see the `tree` generator)' },
    paving: { type: 'texture', default: 'paving_stone', description: 'Main paving texture' },
    border: { type: 'texture', default: 'flagstone', description: 'Texture of the border and of the ring around the centre piece' },
  },
  presets: {
    market: { description: 'Busy market day around a well', params: { size: 30, center: 'well', stalls: 26 } },
    civic: { description: 'Formal round square with a statue and no stalls', params: { size: 30, shape: 'round', center: 'statue', stalls: 0, paving: 'checker_marble', border: 'limestone' } },
    green: { description: 'Small village green around a big tree', params: { size: 16, center: 'tree', stalls: 2, paving: 'grass', border: 'dirt_path' } },
  },
  footprint: (p) => ({ width: p.size, depth: p.size }),
  compose(p, ctx) {
    const R = p.size / 2, round_ = p.shape === 'round', rng = ctx.rng, occ = new Occupancy(), nodes: SceneNode[] = [], counts = new Map<string, number>();
    const area = (r: number) => (round_ ? { shape: 'circle' as const, x: 0, z: 0, radius: r } : { shape: 'rect' as const, x: 0, z: 0, width: r * 2, depth: r * 2 });
    const terrain: TerrainEdit[] = [{ type: 'paint', area: area(R), texture: p.border }, { type: 'paint', area: area(R - 1), texture: p.paving }];
    const box = (piece: Piece, x: number, z: number, rotation: number, k = 1): Obb => ({ x, z, width: piece.size.width * k, depth: piece.size.depth * k, rotation });
    const inside = (b: Obb): boolean => { const h = Math.hypot(b.width, b.depth) / 2; return round_ ? Math.hypot(b.x, b.z) + h * 0.9 <= R : Math.max(Math.abs(b.x), Math.abs(b.z)) + Math.min(h, Math.max(b.width, b.depth) / 2) <= R; };
    const crosses = (b: Obb): boolean => { const h = Math.max(b.width, b.depth) / 2; return Math.abs(b.x) - h < AISLE / 2 || Math.abs(b.z) - h < AISLE / 2; };
    const put = (id: string, piece: Piece | null, x: number, z: number, rotation = 0, o: { gap?: number; aisle?: boolean; slim?: number; single?: boolean } = {}): boolean => {
      if (!piece) return false;
      const b = box(piece, x, z, rotation, o.slim);
      if (!inside(b) || !occ.free(b, o.gap ?? 1.2) || (o.aisle !== false && crosses(b))) return false;
      occ.add(b);
      const n = (counts.get(id) ?? 0) + 1; counts.set(id, n);
      nodes.push({ id: o.single ? id : `${id}-${n}`, asset: piece.asset, params: piece.params, position: [round(x), 0, round(z)], ...(rotation ? { rotation: round(rotation) } : {}), snap: true });
      return true;
    };

    // centre piece with benches around it
    const wide = Math.min(p.size * 0.3, 8);
    const centers: Record<string, () => Piece | null> = {
      fountain: () => firstPiece(ctx, [{ asset: 'fountain', params: { radius: round(Math.min(3.2, wide / 2), 0.1) } }, { asset: 'well' }]),
      statue: () => firstPiece(ctx, [{ asset: 'statue' }, { asset: 'fountain', params: { radius: 1.5 } }]),
      well: () => pieceOf(ctx, 'well'), tree: () => pieceOf(ctx, 'tree', { species: p.species, height: Math.min(9, 4 + p.size * 0.15) }, 3), none: () => null,
    };
    const middle = centers[p.center]!();
    if (middle && Math.max(middle.size.width, middle.size.depth) < p.size - 2) {
      const r = p.center === 'tree' ? 1.2 : Math.max(middle.size.width, middle.size.depth) / 2;
      put(p.center, middle, 0, 0, 0, { aisle: false, single: true, slim: p.center === 'tree' ? 0.3 : 1 });
      if (R > r + 3) terrain.push({ type: 'paint', area: { shape: 'circle', x: 0, z: 0, radius: r + 1.4 }, texture: p.border });
      const bench = pieceOf(ctx, 'bench', {}, 2), d = r + 1.9;
      if (R > d + 2) for (const a of [45, 135, 225, 315]) { const [x, z] = dir(a); put('bench', bench, x * d, z * d, a + 180, { gap: 0.5, aisle: false }); }
    }
    const lamp = pieceOf(ctx, 'lamp-post'), edge = R - 0.9;
    if (lamp) for (const a of [45, 135, 225, 315]) { const [x, z] = round_ ? dir(a) : corner(a); put('lamp', lamp, x * edge, z * edge, 0, { gap: 0.3, aisle: false }); }
    if (p.trees && p.size >= 18) {
      const tree = [pieceOf(ctx, 'tree', { species: p.species, height: 5 }, 1), pieceOf(ctx, 'tree', { species: p.species, height: 5.5 }, 2)], bush = pieceOf(ctx, 'bush', {}, 1);
      [45, 135, 225, 315].forEach((a, i) => {
        const t = tree[i % 2] ?? bush, [x, z] = round_ ? dir(a) : corner(a), d = R - Math.max(2.6, (t?.size.width ?? 0) * (round_ ? 0.62 : 0.5));
        // only the trunk is solid: the crown may hang over people
        if (put('tree', t, x * d, z * d, 0, { slim: 0.5, gap: 0.3, aisle: false })) terrain.push({ type: 'paint', area: { shape: 'circle', x: x * d, z: z * d, radius: 1.3 }, texture: 'grass' });
      });
    }
    // stalls in two rows per side, facing the middle; the outer one leaves a street behind it
    if (p.stalls) {
      const kinds = rng.shuffle(GOODS).slice(0, 5).map((goods, i) => pieceOf(ctx, 'market-stall', { goods, awning: AWNINGS[i % AWNINGS.length] }, i + 1)).filter((x): x is Piece => !!x);
      const clutter = [pieceOf(ctx, 'barrel', {}, 1), pieceOf(ctx, 'crate', {}, 1), pieceOf(ctx, 'sack', {}, 1)].filter((x): x is Piece => !!x);
      if (kinds.length) {
        const sw = Math.max(...kinds.map((k) => k.size.width)), sd = Math.max(...kinds.map((k) => k.size.depth)), spots: { x: number; z: number; r: number }[] = [];
        for (const row of [R - 2 - sd / 2, R - 2 - sd * 1.5 - 3]) {
          if (row < sd / 2 + 3) continue;
          for (const side of rng.shuffle([90, 270, 180, 0])) for (let k = 0; k < 4; k++) for (const s of [1, -1]) {
            const u = s * (AISLE / 2 + sw / 2 + 0.2 + k * (sw + 1.3)), [ox, oz] = dir(side), d = round_ ? Math.sqrt(Math.max(0, row * row - u * u)) : row;
            if (d < sd || Math.abs(u) > R) continue;
            const x = ox * d + oz * u, z = oz * d - ox * u;
            spots.push({ x, z, r: round_ ? headingOf(-x, -z) : side + 180 });
          }
        }
        let placed = 0;
        for (const s of spots) {
          if (placed >= p.stalls) break;
          const stall = kinds[placed % kinds.length]!, turn = (((s.r % 360) + 360) % 360);
          if (!put('stall', stall, s.x, s.z, turn, { gap: 1.2 })) continue;
          placed++;
          if (clutter.length && rng.chance(0.55)) { const [fx, fz] = dir(turn), c = rng.pick(clutter), side = rng.pick([-1, 1]) * (stall.size.width / 2 + c.size.width / 2 + 0.05); put('goods', c, s.x + fz * side - fx * 0.4, s.z - fx * side - fz * 0.4, turn, { gap: 0 }); }
        }
      }
    }
    return { nodes, terrain };
  },
});
const dir = (degrees: number): Vec2 => [round(Math.sin((degrees * Math.PI) / 180), 0.0001), round(Math.cos((degrees * Math.PI) / 180), 0.0001)];
const corner = (degrees: number): Vec2 => { const [x, z] = dir(degrees); return [Math.sign(x), Math.sign(z)]; };
