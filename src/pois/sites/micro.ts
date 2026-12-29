import { defineComposer } from '../../core/registry.js';
import type { JsonValue, TextureRef } from '../../core/types.js';
import { SITE_BIOMES } from '../biomes.js';
import { OpenStage } from '../open-stage.js';

/** [asset, x, z, rotation?, params?, chance?] */
type MicroItem = [asset: string, x: number, z: number, rotation?: number, params?: Record<string, JsonValue>, chance?: number];
interface MicroSite { about: string; size: number; ground?: TextureRef; wild?: number; items: MicroItem[] }
const human = { style: 'human' };

/** Tiny places that tell one story, 5 to 9 m wide. Later items are skipped when they do not fit. */
export const MICRO_SITES = {
  'broken-cart': { about: 'merchant cart robbed on the road', size: 8, ground: 'dirt_path', items: [['cart', 0, -0.6, 35, { broken: true, load: 'crates' }], ['crate', 2.2, 0.6, 20, { contents: 'empty' }], ['barrel', -2, 1, 0, { broken: true, contents: 'empty' }], ['sack', 1.3, 2.4, 0, { open: true }], ['skeleton-remains', -1.6, 2.7, 60, human, 0.6], ['crate', -2.7, -1.6, 45, { contents: 'apples' }]] },
  'lone-altar': { about: 'forest altar with offerings', size: 6, ground: 'flagstone', items: [['shrine', 0, -0.7, 0, { style: 'altar' }], ['lamp-post', -1.5, 0.5, 0, { style: 'brazier' }], ['lamp-post', 1.5, 0.5, 0, { style: 'brazier' }], ['flowers', -1.7, -1.4], ['flowers', 1.7, -1.4], ['broken-column', -1.8, 1.9, 0, { height: 1.2 }]] },
  'abandoned-camp': { about: 'collapsed tent and cold fire', size: 8, ground: 'dirt', items: [['tent', -1.2, -1.4, 20, { collapsed: true }], ['campfire', 1.2, 0.8, 0, { lit: false }], ['bench', 1.2, 2.3, 180, { style: 'log' }], ['skeleton-remains', -1.5, 1.6, 100, human, 0.7], ['crate', 2.4, -1.7, 15, { contents: 'empty' }], ['woodpile', -1.7, 2.8, 0, { width: 1.2 }]] },
  monolith: { about: 'huge rune stone that glows', size: 7, ground: 'moss', items: [['standing-stone', 0, -0.3, 0, { style: 'monolith', height: 4.6, runes: 'glowing' }], ['standing-stone', -2, 0.8, -40, { height: 1.3 }], ['standing-stone', 2, 0.8, 40, { height: 1.3 }], ['crystal-cluster', 1.7, -1.7, 0, { height: 0.8 }], ['skeleton-remains', 0.2, 2.1, 180, human, 0.4]] },
  'hermit-hut': { about: 'shack of a lonely hermit with a garden', size: 9, ground: 'dirt_path', wild: 8, items: [['open-shed', -1.6, -2, 0, { width: 4, depth: 3, walls: 'three' }], ['crop-field', 2.7, -1.6, 0, { width: 2.6, depth: 3, crop: 'cabbage' }], ['campfire', -1.4, 1.5, 0, { cooking: 'pot' }], ['bench', -1.4, 3.1, 180, { style: 'log' }], ['woodpile', 2.6, 1.3, 0], ['drying-rack', 2.4, 3, 0, { hanging: 'herbs' }], ['beehive', -3.7, 2, 90]] },
  trap: { about: 'baited chest among traps', size: 7, ground: 'forest_floor', items: [['treasure-chest-open', 0, -1.6, 0], ['trap', -1.2, 0, 0, { style: 'bear' }], ['trap', 1, 0.6, 0, { style: 'spikes' }], ['skeleton-remains', -1.6, 1.8, 120, human], ['trap', 2.2, -1.4, 0, { style: 'snare' }], ['bush', -2.3, -2]] },
  tomb: { about: 'crypt of a forgotten hero', size: 9, ground: 'flagstone', items: [['stone-crypt', 0, -1.4, 0, { open: true }], ['statue', -2.6, 2, 0, { style: 'warrior' }], ['statue', 2.6, 2, 0, { style: 'warrior', broken: true }], ['flowers', -3.2, 0], ['skeleton-remains', 0.2, 2.6, 30, human, 0.5]] },
  'broken-statue': { about: 'fallen colossus of an old kingdom', size: 6, ground: 'grass_dry', items: [['statue', 0, -0.8, 0, { broken: true, pedestal: 1.6 }], ['rock', 1.9, 0.6, 0, { size: 0.9 }], ['broken-column', -2, 0.2, 0, { fallen: true, height: 1.6 }], ['rock', -1.1, 1.8, 0, { size: 0.6 }], ['flowers', 1.4, 2]] },
  'forgotten-battle': { about: 'remains of a small fight', size: 8, ground: 'dirt', items: [['battle-debris', 0, 0, 0, { size: 3.4, amount: 9 }], ['skeleton-remains', -2.3, 1.2, 70, human], ['skeleton-remains', 2.3, -1, 200, human], ['banner', 1.6, -2.7, 15, { style: 'pole', height: 2.6 }], ['barricade', -1.2, -2.6, 0, { length: 2.4 }]] },
  wayshrine: { about: 'roadside shrine for travellers', size: 5, ground: 'dirt_path', items: [['shrine', 0, -1, 0, { style: 'niche' }], ['bench', -1.6, 0.6, 90, { style: 'stone' }], ['lamp-post', 1.7, -0.6, 0], ['flowers', 1.5, 0.9], ['signpost', 1.2, 2, 0, { style: 'milestone' }]] },
  'giant-bones': { about: 'skeleton of a huge beast', size: 9, ground: 'grass_dry', items: [['skeleton-remains', 0, 0, 20, { style: 'beast' }], ['rock', -3.1, -1.8, 0, { size: 1.6 }], ['skeleton-remains', 3, 1.8, 0, { style: 'heap' }], ['totem', -2.9, 2.2, 0, { style: 'skulls' }]] },
  'mushroom-ring': { about: 'fairy ring of glowing mushrooms', size: 6, ground: 'moss', items: [...[0, 1, 2, 3, 4, 5, 6, 7].map((i): MicroItem => ['mushroom', Math.round(Math.sin((i * Math.PI) / 4) * 20) / 10, Math.round(Math.cos((i * Math.PI) / 4) * 20) / 10, 0, { style: i % 2 ? 'glowing' : 'red', height: 0.6 }]), ['stump', 0, 0, 0], ['flowers', 0.1, -1.2]] },
  'treasure-dig': { about: 'someone was digging for treasure', size: 7, ground: 'dirt', items: [['trap', 0, -0.4, 0, { style: 'pit', size: 2.4 }], ['ore-pile', -2, -0.6, 0, { ore: 'stone', size: 1.3, tool: 'shovel' }], ['treasure-chest-open', 1.9, 0.6, -30], ['lamp-post', 1.8, -1.8, 0], ['barrel', -1.6, 1.7]] },
  'gallows-hill': { about: 'place of execution at a crossroads', size: 8, ground: 'dirt', items: [['gallows', 0, -1, 0], ['cage', -2.5, 1.6, 0, { style: 'ground', bones: true }], ['signpost', 2, 2.4, 0, { style: 'warning' }], ['skeleton-remains', 2.3, 0, 40, { style: 'heap' }], ['tree', -2.4, -2, 0, { species: 'dead', height: 3 }, 0.7]] },
  'watch-camp': { about: 'scout post with fire and supplies', size: 7, ground: 'dirt', items: [['tent', -1.4, -1.4, 0], ['campfire', 1.3, 0.4, 0, { cooking: 'spit' }], ['barricade', 0.4, 2.7, 0, { length: 2.4 }], ['target', 2.3, -2.2, 0], ['crate', -2.4, 1.4], ['banner', 2.6, 2.4, 0, { style: 'flag', height: 2.8 }]] },
} satisfies Record<string, MicroSite>;
export const MICRO_KINDS = Object.keys(MICRO_SITES) as (keyof typeof MICRO_SITES)[];

export const microSitePoi = defineComposer({
  id: 'micro-site', name: 'Micro site', category: 'poi', tags: ['small', 'story', 'detail', 'road', 'wilderness', 'loot'],
  description: 'Tiny point of interest (5 to 9 m) that tells one story; use many of them to fill roads and wilderness between larger places.',
  params: {
    kind: { type: 'enum', default: 'broken-cart', options: MICRO_KINDS, description: MICRO_KINDS.map((k) => `${k} = ${MICRO_SITES[k].about}`).join('; ') },
    biome: { type: 'enum', default: 'auto', options: SITE_BIOMES, description: 'Plants around; auto reads the terrain' }, color: { type: 'texture', default: 'cloth_red', description: 'Banner colour, when there is one' },
  },
  presets: Object.fromEntries(MICRO_KINDS.map((k) => [k, { description: MICRO_SITES[k].about, params: { kind: k } }])),
  footprint: (p) => ({ width: MICRO_SITES[p.kind].size, depth: MICRO_SITES[p.kind].size }),
  compose(p, ctx) {
    const def: MicroSite = MICRO_SITES[p.kind], st = new OpenStage(ctx, def.size / 2, { biome: p.biome, color: p.color, gap: -0.3 }), { rng } = ctx, flip = rng.chance(0.5) ? -1 : 1;
    st.flatten(def.size / 2 - 0.4); if (def.ground) st.circle(def.size * 0.33, def.ground, 0, 0, 0.9);
    for (const [asset, x, z, rot = 0, params = {}, chance = 1] of def.items) {
      if (!rng.chance(chance)) continue;
      // moves a little when it does not fit exactly
      for (let t = 0; t < 8; t++) { const j = t * 0.09, k = t % 2 ? j : -j; if (st.put(asset, params, flip * x + rng.range(-j, j) + Math.sign(flip * x) * k, z + rng.range(-j, j) + Math.sign(z) * k, flip * (rot + (rot % 90 ? rng.int(-8, 8) : 0)))) break; }
    }
    st.wild(def.wild ?? 6, def.size * 0.3);
    return { nodes: st.nodes, terrain: st.terrain };
  },
});
