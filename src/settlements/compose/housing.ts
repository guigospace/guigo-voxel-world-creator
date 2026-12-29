import type { Rng } from '../../core/rng.js';
import { dist, type LotAllocator } from '../layout/index.js';
import { quotaOf, type Palette, type Variant } from './palette.js';
import type { PlacedBuilding } from './publics.js';
import type { SettlementSpec } from './spec.js';

/** Fills the rest of the streets with houses, shops and workshops. */
export function placeHousing(spec: SettlementSpec, land: LotAllocator, palette: Palette, rng: Rng): PlacedBuilding[] {
  const out: PlacedBuilding[] = [], used = new Map<string, number>(), gap = 1.3 + (1 - spec.density) * 3.2, center = land.net.squares[0]?.center ?? [0, 0];
  const half = Math.max(spec.width, spec.depth) / 2;
  for (const f of land.frontages) {
    let previous: Variant | null = null, run = 0, turn = rng.int(3, 6);
    land.walk(f, (at) => {
      const d = land.districts.at(at[0], at[1]), far = dist(at, center as [number, number]) / half;
      // low density leaves empty plots, more often away from the centre
      if (f.kind !== 'square' && rng.next() > 0.62 + spec.density * 0.6 + (1 - far) * 0.35) return [];
      return palette.candidates(d, rng, previous).filter((v) => (used.get(v.label) ?? 0) < quotaOf(v.label, spec))
        .flatMap((v) => (v.setback === undefined ? { ...v, setback: f.kind === 'lane' ? 0.8 : f.kind === 'square' ? 1.6 : 1.25 } : v));
    }, (lot, v) => {
      used.set(v.label, (used.get(v.label) ?? 0) + 1);
      out.push({ lot, piece: v.piece, id: '', role: v.role === 'work' || v.role === 'storage' || v.role === 'shop' ? 'work' : 'home', label: v.label });
      previous = v;
      // houses in a row share walls, with an alley every few of them
      if (v.row && ++run < turn) return 0.02;
      run = 0; turn = rng.int(3, 6);
      return rng.range(1.25, gap);
    });
  }
  return out;
}
