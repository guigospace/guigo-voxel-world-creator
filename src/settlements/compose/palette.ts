import type { Rng } from '../../core/rng.js';
import type { DistrictKind, LotRequest } from '../layout/index.js';
import { pieceOf, supports, type Piece, type Wanted } from './accept.js';
import type { ComposeContext, SettlementSpec } from './spec.js';
import { buildingStyles } from './style.js';

export type Role = 'terrace' | 'shop' | 'house' | 'cottage' | 'manor' | 'work' | 'storage' | 'farm';
/** Building with a fixed size: the same (asset, params) is reused, so its geometry is shared. */
export interface Variant extends LotRequest { role: Role; piece: Piece; label: string; row: boolean }

const TRADES = ['general', 'weapons', 'potions', 'clothes', 'jewels', 'books', 'fish', 'greengrocer', 'cobbler', 'herbs'];
/** Mix of building kinds per district (weights). */
const MIX: Record<DistrictKind, Partial<Record<Role, number>>> = {
  market: { shop: 5, terrace: 4 }, centre: { terrace: 7, shop: 1.5, house: 1 }, residential: { house: 5, terrace: 2, cottage: 1 },
  craft: { house: 3, work: 2, storage: 1, terrace: 2 }, noble: { manor: 3, house: 3 }, poor: { cottage: 6, house: 2 },
  docks: { storage: 4, terrace: 2, shop: 1 }, religious: { house: 3, terrace: 2 },
};
const VILLAGE_MIX: Partial<Record<Role, number>> = { cottage: 5, house: 4, farm: 1 };

/** A small set of buildings chosen once per settlement. */
export class Palette {
  private readonly pools = new Map<string, Variant[]>();
  constructor(private readonly ctx: ComposeContext, private readonly spec: SettlementSpec, private readonly rng: Rng) {}

  /** Weighted order of candidates for a place, never starting with `previous` when there is another choice. */
  candidates(d: DistrictKind, rng: Rng, previous: Variant | null, count = 5): Variant[] {
    const mix = this.spec.kind === 'village' ? VILLAGE_MIX : MIX[d], roles = Object.entries(mix) as [Role, number][], out: Variant[] = [];
    for (let i = 0; i < count * 2 && out.length < count; i++) {
      const pool = this.pool(rng.weighted(roles), d).filter((v) => !out.includes(v) && v !== previous);
      if (pool.length) out.push(rng.pick(pool));
    }
    // small ones at the end fill the leftovers of a street
    const small = roles.flatMap(([r]) => this.pool(r, d)).filter((v) => !out.includes(v)).sort((a, b) => a.width - b.width).slice(0, 2);
    return [...out, ...small];
  }
  /** Districts of equal wealth share the same pool. */
  pool(role: Role, d: DistrictKind): Variant[] {
    const styles = buildingStyles(this.spec, d), key = `${role}:${role === 'work' || role === 'storage' || role === 'farm' ? '' : styles.map((s) => s[0]).join()}`, known = this.pools.get(key);
    if (known) return known;
    const made = this.make(role, styles, this.rng.fork(key));
    this.pools.set(key, made);
    return made;
  }
  private make(role: Role, styles: [string, number][], rng: Rng): Variant[] {
    const { density, wealth, kind } = this.spec, big = kind === 'city', open = 1.35 - density * 0.7, out: Variant[] = [];
    const add = (assets: string[], wanted: Wanted, o: { yard: number; label: string; setback?: number; side?: number; row?: boolean }): void => {
      for (const [i, asset] of assets.entries()) {
        // a cottage without the wanted style would look foreign: try the next kind
        if (i < assets.length - 1 && Array.isArray(wanted.style) && !supports(asset, 'style', styles.map((s) => s[0]))) continue;
        const piece = pieceOf(this.ctx, asset, wanted, rng.int(1, 60));
        if (!piece) continue;
        out.push({ role, piece, label: o.label, row: o.row ?? false, width: piece.size.width, depth: piece.size.depth, yard: Math.round(o.yard * open), side: o.side ?? 0, ...(o.setback === undefined ? {} : { setback: o.setback }) });
        return;
      }
    };
    const style = (): string[] => [rng.weighted(styles), ...styles.map((s) => s[0])];
    const several = (n: number, fn: (i: number) => void): void => { for (let i = 0; i < n; i++) fn(i); };
    switch (role) {
      case 'terrace': several(big ? 5 : 4, (i) => add(['townhouse', 'house'], { width: 5 + (i % 3), depth: 8 + (i % 2), floors: 2 + ((i + (wealth > 0.6 ? 1 : 0)) % (big ? 3 : 2)), style: style() }, { yard: 5, label: 'townhouse', row: density > 0.35 })); break;
      case 'shop': several(big ? 4 : 3, (i) => add(['shop', 'townhouse', 'house'], { style: style(), trade: rng.shuffle(TRADES), width: 6 + (i % 3), depth: 7, floors: 2 }, { yard: 3, label: 'shop', row: density > 0.35 })); break;
      case 'house': several(big ? 4 : 5, (i) => add(['house', 'cottage'], { width: 7 + (i % 3) + (wealth > 0.7 ? 1 : 0), depth: 6 + (i % 2), floors: i % 3 === 0 && wealth < 0.6 ? 1 : 2, style: style() }, { yard: 6, label: 'house', side: density < 0.45 ? 0.6 : 0, row: density > 0.7 })); break;
      case 'cottage': several(3, () => add(['cottage', 'house'], { style: style(), floors: 1 }, { yard: 7, label: 'cottage', setback: kind === 'village' ? 2.2 : 1.1, side: density < 0.45 ? 0.8 : 0 })); break;
      case 'manor': several(2, (i) => add(['manor', 'house'], { style: style(), floors: 2, width: 18 + i * 3, depth: 11 }, { yard: 8, label: 'manor', setback: 2.5, side: 1 })); break;
      case 'work':
        add(['blacksmith'], { style: style() }, { yard: 3, label: 'blacksmith' });
        add(['bakery'], { style: style() }, { yard: 2, label: 'bakery' });
        add(['stable'], { style: style() }, { yard: 4, label: 'stable' });
        break;
      case 'storage': several(2, () => add(['warehouse', 'barn', 'house'], { style: style() }, { yard: 2, label: 'warehouse' })); break;
      case 'farm':
        add(['barn'], { style: style(), look: this.spec.style === 'medieval' ? 'red' : 'timber', width: 8, depth: 10 }, { yard: 5, label: 'barn', setback: 2 });
        add(['stable'], { style: style() }, { yard: 4, label: 'stable', setback: 2 });
        break;
    }
    return out;
  }
}
/** How many of each special building may appear besides the required ones. */
export function quotaOf(label: string, spec: SettlementSpec): number {
  const area = (spec.width * spec.depth) / 10000;
  switch (label) {
    case 'blacksmith': case 'bakery': case 'stable': return Math.floor(area * 0.8);
    case 'barn': return Math.max(1, Math.round(area * 1.5));
    case 'warehouse': return Math.max(2, Math.round(area * (spec.waterside === 'none' && spec.kind !== 'harbor' ? 1.5 : 4)));
    case 'manor': return Math.max(1, Math.round(area * (1 + spec.wealth * 4)));
    case 'shop': return Math.max(3, Math.round(area * (3 + spec.wealth * 5)));
    default: return Infinity;
  }
}
