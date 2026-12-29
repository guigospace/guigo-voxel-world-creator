import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import type { Rng } from '../../core/rng.js';
import { MINI, outline } from './kit.js';

type TreeDraw = (b: BlueprintBuilder, x: number, z: number, rng: Rng) => void;
const at = (b: BlueprintBuilder, x: number, z: number, r: number, y0: number, y1: number, tex: string): BlueprintBuilder => b.box([x - r, y0, z - r], [x + r + 1, y1, z + r + 1], tex);

const pine = (snow: boolean): TreeDraw => (b, x, z, rng) => {
  const h = rng.int(0, 2), tex = rng.chance(0.35) ? 'map_pine_light' : 'map_pine';
  at(b, x, z, 0, 0, 2, 'map_trunk'); at(b, x, z, 2, 1, 3 + h, tex); at(b, x, z, 1, 3 + h, 6 + h, tex); at(b, x, z, 0, 6 + h, 8 + h, snow ? 'map_snow' : tex);
  if (snow) at(b, x, z, 1, 5 + h, 6 + h, 'map_snow');
};
/** Rounded crown from three crossed boxes. */
const round = (dark: string, light: string): TreeDraw => (b, x, z, rng) => {
  const h = rng.int(1, 2), tex = rng.chance(0.35) ? light : dark;
  at(b, x, z, 0, 0, h, 'map_trunk');
  b.box([x - 2, h + 1, z - 1], [x + 3, h + 3, z + 2], tex).box([x - 1, h + 1, z - 2], [x + 2, h + 3, z + 3], tex); at(b, x, z, 1, h, h + 5, tex);
};
const acacia: TreeDraw = (b, x, z, rng) => { const h = rng.int(3, 4); at(b, x, z, 0, 0, h, 'map_trunk'); at(b, x, z, 2, h, h + 1, 'map_oak'); at(b, x, z, 1, h + 1, h + 2, 'map_oak_light'); };
const dead: TreeDraw = (b, x, z, rng) => { const h = rng.int(4, 6); at(b, x, z, 0, 0, h, 'map_trunk'); b.box([x - 2, h - 2, z], [x + 2, h - 1, z + 1], 'map_trunk'); if (rng.chance(0.6)) at(b, x, z, 1, h - 1, h + 1, 'map_dead'); };
const cactus: TreeDraw = (b, x, z, rng) => { const h = rng.int(3, 5); at(b, x, z, 0, 0, h, 'map_palm'); b.box([x - 2, 1, z], [x + 3, 2, z + 1], 'map_palm').box([x - 2, 2, z], [x - 1, 3, z + 1], 'map_palm').box([x + 2, 2, z], [x + 3, h - 1, z + 1], 'map_palm'); };
export const palm: TreeDraw = (b, x, z, rng) => {
  const h = rng.int(5, 8);
  at(b, x, z, 0, 0, h, 'map_trunk');
  b.box([x - 2, h, z], [x + 3, h + 1, z + 1], 'map_palm').box([x, h, z - 2], [x + 1, h + 1, z + 3], 'map_palm').cells([[x - 3, h - 1, z], [x + 3, h - 1, z], [x, h - 1, z - 3], [x, h - 1, z + 3], [x, h + 1, z]], 'map_palm');
};

/** Spreads trees over a disc; `gap` in voxels between trunks. */
function plant(b: BlueprintBuilder, rng: Rng, radius: number, density: number, gap: number, draw: readonly (readonly [TreeDraw, number])[]): void {
  const R = Math.round(radius / MINI - 1.6), spots: [number, number][] = [], wanted = Math.max(1, Math.round(((R + 1) ** 2 / (gap * gap)) * 3.2 * density));
  for (let tries = 0; tries < 700 && spots.length < wanted; tries++) {
    const x = rng.int(-R, R), z = rng.int(-R, R);
    if (Math.hypot(x, z) <= R && spots.every(([a, c]) => Math.hypot(a - x, c - z) >= gap)) spots.push([x, z]);
  }
  b.part('trees');
  for (const [x, z] of spots) rng.weighted(draw)(b, x, z, rng);
}
const params = {
  radius: { type: 'number', default: 1.4, min: 0.6, max: 4, description: 'Radius of the group in metres' },
  density: { type: 'number', default: 0.8, min: 0.2, max: 1, description: 'How close the trees are' },
} as const;
const footprint = (p: { radius: number }): { width: number; depth: number; height: number } => ({ width: p.radius * 2 + 0.4, depth: p.radius * 2 + 0.4, height: 2 });

export const mapForest = defineModel({
  id: 'map-forest', name: 'Map forest', category: 'worldmap',
  description: 'Miniature group of trees for a world map. Repeat it to cover a region; choose the kind that matches the biome.',
  tags: ['miniature', 'map', 'forest', 'trees', 'woods'],
  params: { ...params, kind: { type: 'enum', default: 'oak', options: ['oak', 'autumn', 'acacia', 'cactus', 'dead'], description: 'oak for temperate land, acacia for savanna, cactus for desert, dead for swamps' } },
  presets: { oak: { description: 'Green forest', params: {} }, autumn: { description: 'Orange forest', params: { kind: 'autumn' } }, savanna: { description: 'Scattered acacias', params: { kind: 'acacia', density: 0.4 } }, desert: { description: 'Cacti', params: { kind: 'cactus', density: 0.4 } }, swamp: { description: 'Dead trees', params: { kind: 'dead', density: 0.6 } } },
  footprint,
  build(p, { rng }) {
    const b = new BlueprintBuilder(MINI, 'Map forest');
    const draw = { oak: [[round('map_oak', 'map_oak_light'), 5], [pine(false), 1]], autumn: [[round('#D07A2C', '#E0A23A'), 3], [round('#B5502A', '#D07A2C'), 1]], acacia: [[acacia, 1]], cactus: [[cactus, 1]], dead: [[dead, 1]] } as const satisfies Record<string, readonly (readonly [TreeDraw, number])[]>;
    plant(b, rng, p.radius, p.density, p.kind === 'oak' || p.kind === 'autumn' ? 3.7 : 5, draw[p.kind]);
    return b.done();
  },
});
export const mapPineForest = defineModel({
  id: 'map-pine-forest', name: 'Map pine forest', category: 'worldmap',
  description: 'Miniature group of pines for a world map, with optional snow.',
  tags: ['miniature', 'map', 'forest', 'pine', 'snow'],
  params: { ...params, snow: { type: 'boolean', default: false, description: 'Snow on the tops' } },
  presets: { green: { description: 'Without snow', params: {} }, snowy: { description: 'Snowy', params: { snow: true } } },
  footprint,
  build(p, { rng }) { const b = new BlueprintBuilder(MINI, 'Map pine forest'); plant(b, rng, p.radius, p.density, 3.6, [[pine(p.snow), 1]]); return b.done(); },
});
export const mapJungle = defineModel({
  id: 'map-jungle', name: 'Map jungle', category: 'worldmap',
  description: 'Miniature jungle patch for a world map: dense undergrowth with palms above it.',
  tags: ['miniature', 'map', 'jungle', 'palm', 'tropical'],
  params,
  footprint,
  build(p, { rng }) {
    const b = new BlueprintBuilder(MINI, 'Map jungle');
    plant(b, rng, p.radius, p.density, 3.8, [[round('map_jungle', 'map_oak'), 3], [palm, 2]]);
    return b.done();
  },
});
export const mapOasis = defineModel({
  id: 'map-oasis', name: 'Map oasis', category: 'worldmap',
  description: 'Miniature oasis for the deserts of a world map: a pond, palms and a tent.',
  tags: ['miniature', 'map', 'oasis', 'desert', 'water'],
  params: { tent: { type: 'boolean', default: true, description: 'Small caravan tent' } },
  footprint: () => ({ width: 3.8, depth: 3.8, height: 2 }),
  build(p, { rng, seed }) {
    const b = new BlueprintBuilder(MINI, 'Map oasis');
    b.part('ground').extrude('y', outline(0, 0, 7.4, seed, 0.09, 11), 0, 1, 'map_oak_light').extrude('y', outline(0, 1, 4.4, seed + 1, 0.15, 10), 0, 1, 'map_sea_shallow');
    b.part('palms'); for (const [x, z] of [[-5, -2], [-2, -5], [5, 1]] as const) palm(b, x, z, rng);
    if (p.tent) b.part('tent').roof('pyramid', [2, -7], [7, -2], 1, 4, 'map_roof_red').box([4, 1, -3], [5, 3, -2], 'map_window');
    return b.done();
  },
});
