import type { Rng } from '../../core/rng.js';
import { obbPoint, round, type DistrictKind, type LotAllocator, type Obb } from '../layout/index.js';
import { pieceOf, type Piece } from './accept.js';
import type { Groups } from './groups.js';
import type { PlacedBuilding } from './publics.js';
import type { ComposeContext, SettlementSpec } from './spec.js';
import { lookOf } from './style.js';

/** The few props a settlement reuses. */
export interface Props { [name: string]: Piece | null }
export function yardProps(ctx: ComposeContext, spec: SettlementSpec): Props {
  const species = lookOf(spec.style).trees, fence = { medieval: 'wattle', stone: 'stone', desert: 'stone', nordic: 'log', elegant: 'picket' }[spec.style];
  return {
    tree1: pieceOf(ctx, 'tree', { species: species[0], height: 5 }, 1), tree2: pieceOf(ctx, 'tree', { species: species[1], height: 6 }, 2), tree3: pieceOf(ctx, 'tree', { species: species[species.length - 1], height: 4.5 }, 3),
    bush: pieceOf(ctx, 'bush', {}, 1), barrel: pieceOf(ctx, 'barrel', {}, 1), crate: pieceOf(ctx, 'crate', {}, 1), woodpile: pieceOf(ctx, 'woodpile', {}, 1),
    hay: pieceOf(ctx, 'haystack', {}, 1), cart: pieceOf(ctx, 'cart', {}, 1), garden: pieceOf(ctx, 'crop-field', { width: 4, depth: 3, crop: lookOf(spec.style).crops }, 1), well: pieceOf(ctx, 'well', {}, 1),
    fence: pieceOf(ctx, 'fence', { length: 4, style: spec.kind === 'village' && spec.style === 'medieval' ? 'wood' : fence }, 1), hedge: pieceOf(ctx, 'hedge', { length: 4, height: 1.1 }, 1), flowers: pieceOf(ctx, 'flowers', {}, 1),
  };
}
const CONTENT: Record<DistrictKind, string[]> = {
  market: ['barrel', 'crate'], centre: ['barrel', 'crate', 'tree1', 'bush'], residential: ['tree1', 'garden', 'woodpile', 'bush', 'tree3', 'garden'], craft: ['crate', 'woodpile', 'barrel', 'cart', 'hay'],
  noble: ['tree2', 'flowers', 'tree3', 'bush', 'bush'], poor: ['garden', 'woodpile', 'hay', 'barrel', 'garden'], docks: ['crate', 'barrel', 'crate'], religious: ['tree2', 'bush', 'flowers', 'tree1'],
};

/** Back yards (ground, fence and a few things), the way to the door, and small things beside the front wall. */
export function furnishYards(spec: SettlementSpec, buildings: PlacedBuilding[], land: LotAllocator, groups: Groups, groupOf: (b: PlacedBuilding) => string, props: Props, rng: Rng): void {
  const look = lookOf(spec.style), solid = (box: Obb): boolean => land.occupancy.free(box, 0.1, (t) => t === 'lot');
  for (const b of buildings) {
    const { lot } = b, group = groupOf(b), kind = b.role === 'public' && b.label.includes('church') ? 'religious' : lot.district;
    const back = lot.building.depth / 2, front = -lot.building.depth / 2, place = (name: string, u: number, v: number, turn: number, label = name): boolean => {
      const p = props[name];
      if (!p) return false;
      const [x, z] = obbPoint(lot.building, u, -v), slim = name.startsWith('tree') ? 0.45 : 1, box: Obb = { x, z, width: p.size.width * slim, depth: p.size.depth * slim, rotation: lot.rotation + turn };
      if (!solid(box)) return false;
      land.occupancy.add(box, 'prop');
      groups.place(group, groups.nextId(label.replace(/\d$/, '')), p, x, z, { rotation: (lot.rotation + turn) % 360 });
      return true;
    };
    if (lot.yard >= 2) {
      const [x, z] = obbPoint(lot.building, 0, -(back + lot.yard / 2)), area = { shape: 'rect' as const, x: round(x), z: round(z), width: round(lot.width), depth: lot.yard, rotation: lot.rotation };
      const paved = kind === 'market' || kind === 'centre' || kind === 'craft' || kind === 'docks';
      if (spec.kind !== 'village' || spec.style === 'desert') groups.edit(group, { type: 'paint', area, texture: paved ? look.packed : look.yard });
      // back fence made of equal pieces
      const edge = kind === 'noble' || kind === 'religious' ? 'hedge' : 'fence', e = props[edge], open = spec.kind === 'village' ? 0.7 : 0.55;
      if (e && !paved && lot.yard >= 3 && rng.chance(open)) {
        const L = Math.max(e.size.width, 1), t = e.size.depth, n = Math.floor((lot.width + 0.05) / L);
        for (let i = 0; i < n; i++) place(edge, (i - (n - 1) / 2) * L, back + lot.yard - t / 2 - 0.05, 0);
        const m = Math.floor((lot.yard - t) / L);
        for (const s of [-1, 1]) for (let i = 0; i < m; i++) place(edge, s * (lot.width / 2 - t / 2 - 0.05), back + lot.yard - t - (i + 0.5) * L, 90);
      }
      const list = rng.shuffle(CONTENT[kind]), want = Math.min(list.length, lot.yard >= 5 ? 3 : lot.yard >= 3 ? 2 : 1);
      let k = 0;
      for (const name of list) {
        const p = props[name];
        if (k >= want || !p) continue;
        const slim = name.startsWith('tree') ? 0.45 : 1, hw = (p.size.width * slim) / 2, hd = (p.size.depth * slim) / 2;
        if (hd * 2 > lot.yard - 0.3 || hw * 2 > lot.width - 0.6) continue;
        for (let tries = 0; tries < 4; tries++) {
          const u = rng.range(-1, 1) * (lot.width / 2 - hw - 0.35), v = rng.range(back + hd + 0.1, back + lot.yard - hd - 0.1);
          if (place(name, u, v, 0)) { k++; break; }
        }
      }
    }
    const setback = Math.hypot(lot.door[0] - lot.access[0], lot.door[1] - lot.access[1]) - 0.5;
    if (setback > 1.5) groups.edit(group, { type: 'path', points: [[round(lot.door[0]), round(lot.door[1])], [round(lot.access[0]), round(lot.access[1])]], width: 1.4, texture: spec.style === 'desert' ? look.streets.lane : spec.kind === 'village' ? 'dirt_path' : 'flagstone' });
    // things leaning on the front wall, away from the door
    if (setback > 0.9 && rng.chance(kind === 'noble' ? 0.25 : 0.4)) {
      const name = rng.pick(kind === 'noble' || (kind === 'residential' && rng.chance(0.5)) ? ['bush', 'flowers'] : ['barrel', 'crate', 'barrel']), p = props[name];
      if (p && p.size.depth < setback + 0.3) place(name, rng.pick([-1, 1]) * (lot.building.width / 2 - p.size.width / 2 - 0.1), front - p.size.depth / 2 + 0.15, 0);
    }
  }
}
