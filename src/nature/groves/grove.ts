import { defineComposer } from '../../core/registry.js';
import type { JsonValue, SceneNode, TerrainEdit } from '../../core/types.js';
import { SPECIES } from '../trees/tree.js';
import { GROVE_SPECIES, grovePalette } from './palettes.js';

const MAX_TREES = 220, MAX_UNDER = 420;
const cm = (n: number): number => Math.round(n * 100) / 100;

export const grove = defineComposer({
  id: 'grove', name: 'Grove', category: 'nature',
  description: 'Circular piece of forest: naturally spaced trees of one species or a biome mix, undergrowth, stones and logs, with an optional clearing in the middle for a camp or a POI. Skips water and steep ground.',
  tags: ['forest', 'woods', 'trees', 'undergrowth', 'clearing', 'orchard', 'jungle', 'swamp'],
  params: {
    radius: { type: 'number', default: 14, min: 4, max: 60, description: 'Radius in metres' },
    species: { type: 'enum', default: 'temperate', options: GROVE_SPECIES, description: 'A mix (temperate, autumn, taiga, snowy, jungle, tropical, swamp, savanna, blossom, haunted) or a single tree species' },
    density: { type: 'number', default: 0.6, min: 0.1, max: 1, description: 'Trees: 0.2 scattered, 0.6 woods, 1 closed forest' },
    undergrowth: { type: 'number', default: 0.6, min: 0, max: 1, description: 'Amount of grass, bushes, ferns and stones between the trees' },
    clearing: { type: 'number', default: 0, min: 0, max: 40, description: 'Radius in metres of the open area in the middle, 0 for none' },
    paintGround: { type: 'boolean', default: true, description: 'Paints patches of forest floor on the terrain' },
  },
  presets: {
    clearing: { description: 'Woods around an open centre', params: { radius: 18, clearing: 7 } },
    taiga: { description: 'Dense pine woods', params: { species: 'taiga', density: 0.8 } },
    jungle: { description: 'Rainforest', params: { species: 'jungle', density: 0.8, undergrowth: 1 } },
    blossom: { description: 'Cherry garden', params: { species: 'blossom', density: 0.5 } },
    haunted: { description: 'Dead wood', params: { species: 'haunted', density: 0.6 } },
  },
  footprint: (p) => ({ width: p.radius * 2, depth: p.radius * 2, height: 14 }),
  compose(p, ctx) {
    const { rng } = ctx, palette = grovePalette(p.species), nodes: SceneNode[] = [], R = p.radius, hole = Math.min(p.clearing, R - 2);
    const free = (x: number, z: number, steep: number): boolean => !ctx.ground || (ctx.ground.inBounds(x, z) && !ctx.ground.isWater(x, z) && ctx.ground.slope(x, z) < steep);
    /** Few variants per kind, so the scene shares geometry. */
    const variants = new Map<string, number>(), next = (kind: string): number => { const n = (variants.get(kind) ?? 0) + 1; variants.set(kind, n); return n; };

    const trees: { x: number; z: number; r: number }[] = [], tries = Math.min(9000, Math.round(R * R * 6));
    for (let i = 0; i < tries && trees.length < MAX_TREES; i++) {
      const species = rng.weighted(palette.trees), s = SPECIES[species], height = Math.round(s.height * rng.pick([0.78, 1, 1.2]) * 10) / 10, crown = (height * s.spread) / 2;
      const a = rng.next() * Math.PI * 2, d = Math.sqrt(rng.next()) * Math.max(0, R - crown), x = Math.cos(a) * d, z = Math.sin(a) * d;
      // crowns may interlock a little in dense woods; scattered trees keep their distance
      const space = crown * (1.75 - p.density * 0.95);
      if (d < hole + crown * 0.55 || !free(x, z, 1.2) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < Math.max(1.8, space + t.r))) continue;
      trees.push({ x, z, r: space });
      const params: Record<string, JsonValue> = { species, height, seed: rng.int(1, 4) };
      if (palette.snow) params.snow = true;
      nodes.push({ id: `${species}-${next(species)}`, asset: 'tree', params, position: [cm(x), 0, cm(z)], rotation: Math.round(rng.next() * 360), scale: cm(rng.range(0.92, 1.06)), snap: true, tags: ['tree'] });
    }

    const wanted = Math.min(MAX_UNDER, Math.round(R * R * 0.75 * p.undergrowth)), plants: { x: number; z: number; r: number }[] = [];
    const kinds = palette.under.map((k) => [k, k.weight] as const);
    for (let i = 0; i < wanted * 3 && plants.length < wanted; i++) {
      const kind = rng.weighted(kinds), params: Record<string, JsonValue> = { ...kind.params, seed: rng.int(1, 4) }, f = ctx.footprintOf(kind.asset, params);
      if (!f) continue;
      const scale = cm(rng.range(0.8, 1.15)), r = (Math.hypot(f.width, f.depth) / 2) * scale, a = rng.next() * Math.PI * 2, d = Math.sqrt(rng.next()) * (R - r), x = Math.cos(a) * d, z = Math.sin(a) * d;
      const small = f.width < 1;
      if ((d < hole && (!small || rng.chance(0.75))) || !free(x, z, 1) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < r + 0.6) || plants.some((t) => Math.hypot(t.x - x, t.z - z) < (r + t.r) * 0.8)) continue;
      plants.push({ x, z, r });
      nodes.push({ id: `${kind.asset}-${next(kind.asset)}`, asset: kind.asset, params, position: [cm(x), 0, cm(z)], rotation: Math.round(rng.next() * 360), scale, snap: true, tags: ['undergrowth'] });
    }

    const terrain: TerrainEdit[] = p.paintGround
      ? trees.filter((_, i) => i % 2 === 0).slice(0, 60).map((t) => ({ type: 'paint', area: { shape: 'circle', x: cm(t.x), z: cm(t.z), radius: cm(Math.min(rng.range(1.4, 2.8), Math.max(0.5, R - Math.hypot(t.x, t.z)))) }, texture: palette.floor, falloff: 0.8 }))
      : [];
    return { nodes, ...(terrain.length ? { terrain } : {}) };
  },
});
