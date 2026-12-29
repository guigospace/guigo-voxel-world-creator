import { getGenerator, hasGenerator } from '../core/registry.js';
import type { Rng } from '../core/rng.js';
import type { JsonValue, ParamSchema, Vec2 } from '../core/types.js';
import type { Yard } from './layout/courtyard.js';
import { rotate2 } from '../core/math.js';
import type { FortressStyleId } from './styles.js';

export interface YardPlan {
  level: number; style: FortressStyleId; plan: 'full' | 'military' | 'civil' | 'empty';
  /** The road runs along x = 0 from here to the front of the keep. */
  gateZ: number; keepFront: number;
  rng: Rng; ruined: boolean;
}
type Wish = [asset: string, params?: Record<string, JsonValue>];
const CLOTH: Record<FortressStyleId, string> = { castle: 'cloth_red', dark: 'cloth_purple', desert: 'cloth_blue', nordic: 'cloth_red', elven: 'cloth_green', ruined: 'cloth_red' };

/** Closest style of the ordinary buildings; the first one the generator offers is used. */
const TOWN_STYLES: Record<FortressStyleId, string[]> = { castle: ['timber', 'stone'], dark: ['stone'], desert: ['adobe', 'desert', 'stone'], nordic: ['nordic', 'log', 'timber'], elven: ['elegant', 'plaster', 'stone'], ruined: ['stone'] };
function matching(asset: string, style: FortressStyleId): Record<string, JsonValue> {
  const spec = hasGenerator(asset) ? (getGenerator(asset).params as ParamSchema).style : undefined;
  const found = spec?.type === 'enum' ? TOWN_STYLES[style].find((o) => spec.options.includes(o)) : undefined;
  return found ? { style: found } : {};
}

/** Fills the courtyard and returns the lanes from the doors to the main road. Pieces of other modules are skipped when missing. */
export function furnishYard(yard: Yard, o: YardPlan): Vec2[][] {
  const { level, style, plan, rng } = o, mid: Vec2 = [0, (o.gateZ + o.keepFront) / 2];
  if (plan === 'empty') {
    if (o.ruined) { for (let i = 0; i < 3; i++) yard.scatter('curtain-ruin', { id: 'ruin', params: { length: 6, height: 3, decay: 0.9, breach: false } }); for (let i = 0; i < 5; i++) yard.scatter('bush'); for (let i = 0; i < 2; i++) yard.scatter('tree', { params: { species: 'dead', height: 6 } }); }
    return [];
  }
  // the well stands beside the road, half way
  for (const [x, dz] of [[4.6, 0], [-4.6, 0], [4.6, 4], [-4.6, 4], [4.6, -4]] as const) if (yard.at('well', x, mid[1] + dz, 0, { params: { radius: 1.1 } })) break;

  const hall = level >= 4 ? ([['throne-hall', { style, width: 11, depth: 16, height: 7 }]] as Wish[]) : [], barracks: Wish = ['barracks', { style: level === 1 ? 'nordic' : style, width: level === 1 ? 9 : 12, depth: level === 1 ? 6 : 7 }], prison: Wish = ['prison', { style, cells: 3 }];
  const buildings: Wish[] = plan === 'military' ? [...hall, barracks, barracks, ['stable'], ['blacksmith'], ...(level >= 3 ? [prison, barracks] : [])]
    : plan === 'civil' ? [...hall, ['church'], ['house'], ['blacksmith'], ['bakery'], ['house'], ['stable'], barracks, ['house']]
      : [...hall, barracks, ['stable'], ['blacksmith'], ...(level >= 3 ? [['church'] as Wish, prison] : []), ['warehouse'], ...(level >= 3 ? [barracks] : [])];
  const first = yard.slots.length;
  for (const [asset, params] of buildings) yard.alongWall(asset, { params: params ?? matching(asset, style) });
  const doors = yard.slots.slice(first);

  // banners lead from the gate to the keep
  const span = o.gateZ - o.keepFront, pairs = Math.max(1, Math.floor(span / 8));
  for (let i = 0; i < pairs; i++) for (const side of [-1, 1]) {
    const z = o.gateZ - ((i + 0.6) * span) / pairs, asset = i % 2 ? 'lamp-post' : 'banner';
    yard.at(asset, side * 3.4, z, side * -90, { ...(asset === 'banner' ? { params: { color: CLOTH[style] } } : {}) }, 0.1);
  }

  const targets = [{ type: 'dummy' }, { type: 'archery' }, { type: 'dummy' }, { type: 'quintain' }];
  if (plan !== 'civil') {
    yard.row('training-dummy', 4, 2.4, {}, targets);
    yard.row('tent', level === 1 ? 4 : 2, 4);
    if (plan === 'military') { yard.row('catapult', level >= 3 ? 2 : 1, 5); yard.row('ballista', 2, 3.4, { params: { base: 'wheels' } }); }
    yard.scatter('campfire');
  } else {
    yard.row('market-stall', 3, 4);
    for (let i = 0; i < 5; i++) yard.scatter('tree', { params: { height: 5.5 } });
    yard.scatter('fountain', { params: { radius: 2 } });
  }
  for (const [asset, n] of [['cart', 1], ['haystack', 2], ['crate', 4], ['barrel', 5], ['woodpile', 1], ['sack', 2]] as const) for (let i = 0; i < n; i++) yard.scatter(asset, {}, rng.chance(0.5) ? mid : undefined, 15);

  return doors.flatMap((d): Vec2[][] => {
    const [dx, dz] = rotate2(0, d.depth / 2 + 0.2, d.rotation), a: Vec2 = [d.x + dx, d.z + dz], b: Vec2 = [Math.sign(a[0]) * 1.5, Math.min(o.gateZ, Math.max(o.keepFront + 1.5, a[1]))];
    return Math.abs(a[0]) > 3 && yard.clear(a, [Math.sign(a[0]) * 3.2, b[1]], [d]) ? [[a, b]] : [];
  });
}
