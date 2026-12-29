import type { Rng } from '../../core/rng.js';
import type { Rect } from '../kit/facade.js';
import { BuildingKit, type Condition } from '../kit/building.js';
import { door } from '../kit/doors.js';
import { balcony, chimneyStack, ivy, porch, roofChimney, wallChimney } from '../kit/extras.js';
import { dormers, rafters, roof, type RoofKind } from '../kit/roofs.js';
import { layoutRooms, splitPlan } from '../kit/rooms.js';
import { makeStyle, type Style, type StyleId } from '../kit/style.js';
import { cornerPosts, dress, foundation, walls } from '../kit/walls.js';
import { windowRow, windowsAround } from '../kit/windows.js';

export interface HouseOptions {
  name: string; rng: Rng; style: StyleId; overrides?: Partial<Style>;
  /** Voxels. */
  width: number; depth: number; floors: number;
  roof: 'auto' | 'front-gable' | RoofKind; shape: 'auto' | 'box' | 'l'; condition: Condition; open: boolean; lit: number;
  /** Cottage look: always roof windows and ivy, porch more often. */
  rustic?: boolean;
}
/** Room types per storey of a home. */
export const HOME_ROOMS = (floors: number): string[][] => (floors === 1
  ? [['living-room', 'bedroom', 'kitchen']]
  : [['living-room', 'kitchen', 'storage'], ['bedroom', 'study', 'bathroom'], ['bedroom', 'children-room', 'storage'], ['study', 'storage', 'storage']]);

/** Family house used by `house` and `cottage`. The body is 0.6 m behind the pivot to leave room for the porch. */
export function buildHouse(o: HouseOptions): BuildingKit {
  const rng = o.rng, style = makeStyle(o.style, rng, o.overrides), k = new BuildingKit({ name: o.name, rng, style, condition: o.condition, lit: o.lit });
  const kind: RoofKind = o.roof === 'auto' ? style.roofKind : o.roof === 'front-gable' ? 'gable' : o.roof, plan = rng.fork('plan'), mainOn = plan.pick(['left', 'right'] as const);
  const wide = o.width >= 90 && o.depth >= 80 && kind !== 'flat' && o.roof !== 'front-gable', lShape = wide && (o.shape === 'l' || (o.shape === 'auto' && plan.chance(0.45)));
  const project = lShape ? 20 + 2 * plan.int(0, Math.floor((o.depth - 76) / 8)) : 0, front = Math.floor(o.depth / 2) - 6, rect: Rect = { x0: -o.width / 2, x1: o.width / 2, z0: front - o.depth, z1: front - project };
  const m = k.mass({ rect, floors: o.floors }), split = splitPlan(m, mainOn);
  const wing = lShape && split.at !== null
    ? k.mass({ id: 'wing', floors: o.floors, rect: { x0: mainOn === 'left' ? rect.x0 : split.at, x1: mainOn === 'left' ? split.at + 2 : rect.x1, z0: rect.z1 - 2, z1: front } }) : undefined;

  foundation(k, m); walls(k, m);
  if (wing) { foundation(k, wing); walls(k, wing, { skip: ['back'] }); }
  const extras = rng.fork('extras'), porched = !wing && o.width >= 64 && extras.chance(o.rustic ? 0.6 : style.id === 'log' || style.id === 'nordic' ? 0.75 : style.id === 'elegant' ? 0.2 : 0.35), balconied = !porched && o.floors > 1 && extras.chance(style.id === 'elegant' || style.id === 'plaster' || style.id === 'adobe' ? 0.7 : 0.15);
  const layout = layoutRooms(k, m, { types: HOME_ROOMS(o.floors), mainOn, ...(wing ? { wing } : {}), door: { open: o.open, hood: !porched && !balconied && extras.chance(0.6) && kind !== 'flat', arched: style.window === 'arched' || style.window === 'tall', lantern: true } });
  const face = wing ?? m, doorU = wing ? (wing.rect.x1 - wing.rect.x0) / 2 : layout.doorU;
  if (porched) porch(k, m, 'front', doorU, { width: Math.min(plan.int(30, 40), Math.floor(Math.min(doorU, o.width - doorU) * 2)), railing: extras.chance(0.6) });
  if (balconied) { door(k, face, 'front', { u: doorU, floor: 1, anchor: null, step: false, open: false, width: 12 }); balcony(k, face, 'front', doorU, 1); }

  // roof first: windows check what is covered by it
  const ridge = o.roof === 'front-gable' ? 'z' : style.id === 'nordic' && o.roof === 'auto' && !wing && o.width <= o.depth + 10 ? 'z' : 'x';
  const depth = rect.z1 - rect.z0, info = roof(k, m, { kind, ridge, finials: style.id === 'nordic', ...(ridge === 'x' && depth > o.width + 20 ? { ridge: 'z' as const } : {}) });
  if (wing) roof(k, wing, { kind: kind === 'gambrel' ? 'gambrel' : 'gable', ridge: 'z', ends: { back: Math.floor(depth / 2) }, pitch: Math.min(style.pitch, (style.pitch * depth) / (wing.rect.x1 - wing.rect.x0 + 2)), finials: style.id === 'nordic' });
  const far = layout.mainOn === 'left' ? 'right' : 'left', hearth = extras.pick(['wall', 'wall', 'roof'] as const);
  if (kind === 'flat') { const x = far === 'right' ? rect.x1 - 12 : rect.x0 + 12; chimneyStack(k, x, rect.z0 + 12, m.top, m.top + 16); terrace(k, rect, m.top); }
  else if (hearth === 'wall') wallChimney(k, m, far, (rect.z1 - rect.z0) * 0.5);
  else roofChimney(k, m, far === 'right' ? 0.8 : 0.2, 0.36);
  if (info.ridge === 'x' && style.pitch > 0.75 && kind !== 'flat' && o.width >= 70 && (o.rustic || extras.chance(wing ? 0.35 : 0.6))) { if (!wing) dormers(k, m, info, 'front', o.width >= 110 ? 3 : extras.int(1, 2)); if (extras.chance(0.5)) dormers(k, m, info, 'back', 2); }
  rafters(k, m, info);
  dress(k, m); if (wing) { dress(k, wing, { sides: ['front', 'left', 'right'] }); if (style.framing === 'timber') cornerPosts(k, wing, wing.top - 3, wing.top, 3); }
  windowsAround(k, m); if (wing) for (const s of ['front', 'left', 'right'] as const) windowRow(k, wing, s, { bay: 15 });
  if (extras.chance(0.3) && o.condition !== 'new') ivy(k, k.facade(m, 'left'), depth * 0.3, m.top - 8, 26);
  else if ((o.rustic || extras.chance(0.25)) && style.id !== 'adobe') ivy(k, k.facade(m, far === 'right' ? 'left' : 'right'), depth * 0.85, m.top - 12, 22);
  return k;
}
/** Shade canopy on the terrace of desert houses. */
function terrace(k: BuildingKit, r: Rect, top: number): void {
  const x0 = r.x0 + 5, z0 = r.z0 + 20, x1 = Math.min(r.x1 - 5, x0 + 34), z1 = Math.min(r.z1 - 4, z0 + 26), b = k.b.part('details');
  for (const x of [x0, x1 - 2]) for (const z of [z0, z1 - 2]) b.box([x, top, z], [x + 2, top + 21, z + 2], k.style.frame);
  b.box([x0 - 1, top + 21, z0 - 1], [x1 + 1, top + 22, z1 + 1], k.style.cloth).box([x0 + 3, top + 21, z0 - 1], [x0 + 6, top + 22, z1 + 1], 'cloth_white', { repeat: { count: Math.floor((x1 - x0 - 3) / 8), step: [8, 0, 0] } });
}
