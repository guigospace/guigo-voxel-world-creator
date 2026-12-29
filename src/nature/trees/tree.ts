import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import type { TextureRef } from '../../core/types.js';
import { pickTexture, trimBelow } from '../shape.js';
import { autumn, birch, cherry, oak, willow } from './broadleaf.js';
import { acacia, baobab, jungle, palm } from './exotic.js';
import { TreeKit } from './kit.js';
import { cypress, dead, pine } from './upright.js';

export const TREE_SPECIES = ['oak', 'birch', 'pine', 'palm', 'willow', 'autumn', 'cherry', 'dead', 'jungle', 'acacia', 'cypress', 'baobab'] as const;
export type TreeSpecies = (typeof TREE_SPECIES)[number];

interface Species { draw(kit: TreeKit): void; bark: TextureRef; leaves: TextureRef; /** Crown diameter / height. */ spread: number; /** Typical height in metres. */ height: number }
export const SPECIES: Record<TreeSpecies, Species> = {
  oak: { draw: oak, bark: 'oak_bark', leaves: 'canopy_oak', spread: 0.96, height: 7 },
  birch: { draw: birch, bark: 'birch_bark', leaves: 'canopy_birch', spread: 0.5, height: 7.5 },
  pine: { draw: pine, bark: 'pine_bark', leaves: 'canopy_pine', spread: 0.52, height: 9 },
  palm: { draw: palm, bark: 'palm_bark', leaves: 'frond', spread: 0.85, height: 7 },
  willow: { draw: willow, bark: 'oak_bark', leaves: 'canopy_willow', spread: 0.98, height: 7 },
  autumn: { draw: autumn, bark: 'pine_bark', leaves: 'canopy_autumn', spread: 0.72, height: 7.5 },
  cherry: { draw: cherry, bark: 'cherry_bark', leaves: 'canopy_cherry', spread: 1.12, height: 5 },
  dead: { draw: dead, bark: 'dead_wood', leaves: 'dead_wood', spread: 0.8, height: 6 },
  jungle: { draw: jungle, bark: 'jungle_bark', leaves: 'canopy_jungle', spread: 0.66, height: 13 },
  acacia: { draw: acacia, bark: 'acacia_bark', leaves: 'canopy_acacia', spread: 1.25, height: 5.5 },
  cypress: { draw: cypress, bark: 'pine_bark', leaves: 'canopy_cypress', spread: 0.26, height: 8 },
  baobab: { draw: baobab, bark: 'baobab_bark', leaves: 'canopy_acacia', spread: 0.95, height: 9 },
};
/** Tall trees use bigger voxels, so the triangle count stays about the same. */
const voxelFor = (height: number): number => (height <= 8.5 ? 0.1 : height <= 13 ? 0.15 : height <= 17 ? 0.2 : 0.25);

export const tree = defineModel({
  id: 'tree', name: 'Tree', category: 'nature',
  description: 'Tree of 12 species, each with its own trunk, branching and crown shape. Use it for forests, gardens, avenues and landmarks; the seed varies the shape.',
  tags: ['forest', 'plant', 'wood', 'garden', ...TREE_SPECIES],
  params: {
    species: { type: 'enum', default: 'oak', options: TREE_SPECIES, description: 'oak (broad dome), birch (slender white), pine (conifer), palm, willow (hanging curtains), autumn (warm maple), cherry (pink clouds), dead (bare), jungle (tall, lianas), acacia (flat parasol), cypress (column), baobab (swollen trunk)' },
    height: { type: 'number', default: 7, min: 2, max: 24, description: 'Total height in metres. Typical: cherry 5, acacia 5.5, oak 7, pine 9, jungle 13' },
    fullness: { type: 'number', default: 1, min: 0.4, max: 1.4, description: 'Amount of leaves: 0.5 sparse, 1 natural, 1.3 dense' },
    snow: { type: 'boolean', default: false, description: 'Snow resting on the crown' },
    leaves: { type: 'texture', default: '', description: 'Leaf texture; empty uses the natural one of the species' },
    bark: { type: 'texture', default: '', description: 'Bark texture; empty uses the natural one of the species' },
  },
  presets: {
    ...(Object.fromEntries(TREE_SPECIES.map((s) => [s, { description: `Typical ${s} tree`, params: { species: s, height: SPECIES[s].height } }])) as Record<TreeSpecies, { description: string; params: { species: TreeSpecies; height: number } }>),
    sapling: { description: 'Young birch', params: { species: 'birch', height: 3 } },
    'ancient-oak': { description: 'Huge landmark oak', params: { species: 'oak', height: 14, fullness: 1.15 } },
    'snowy-pine': { description: 'Pine under snow', params: { species: 'pine', height: 9, snow: true } },
  },
  footprint: (p) => { const w = Math.max(1.2, p.height * SPECIES[p.species].spread); return { width: w, depth: w, height: p.height * 1.05 }; },
  build(p, { rng }) {
    const s = SPECIES[p.species], voxel = voxelFor(p.height), b = new BlueprintBuilder(voxel, `Tree (${p.species})`);
    const h = b.v(p.height), reach = Math.max(6, (h * s.spread) / 2);
    const kit = new TreeKit(b, rng, h, reach, pickTexture(p.bark, s.bark), pickTexture(p.leaves, s.leaves), p.fullness, p.snow);
    s.draw(kit);
    if (p.snow) kit.snow();
    trimBelow(b, reach + 2, Math.max(12, Math.ceil(h * 0.25)));
    b.anchor('shade', 'interact', [0, 0, Math.round(h * 0.12) + 3], 180);
    return b.done();
  },
});
