import { clamp, smoothstep } from '../core/math.js';
import { defineComposer, getGenerator, hasGenerator } from '../core/registry.js';
import { BARE, textureId } from '../scene/ground.js';
import { reliefUnder } from '../scene/settle.js';
import type { ComposeContext, EnumParam, JsonValue, ParamSpec, SceneNode } from '../core/types.js';
import { LandNoise } from '../terrain/noise.js';
import { AvoidIndex, parseAvoid } from './avoid.js';
import { meadows } from './meadows.js';
import { FLORA_BIOMES, floraOf, type FloraItem, type FloraLayer } from './flora.js';

type LayerName = 'trees' | 'mid' | 'ground';
/** Candidate spacing in metres, share of the node limit and steepest ground (m per m). */
const LAYERS: { name: LayerName; spacing: number; share: number; slope: number }[] = [
  { name: 'trees', spacing: 4.4, share: 0.45, slope: 0.95 },
  { name: 'mid', spacing: 6.5, share: 0.2, slope: 1.3 },
  { name: 'ground', spacing: 2.4, share: 0.35, slope: 1 },
];
interface Placed { x: number; z: number; crown: number; trunk: number; layer: LayerName }
interface Size { radius: number; height: number }
interface Pick { item: FloraItem; variant: number; radius: number; place: Placed; rotation: number; scale: number }

/** Drops enum values the installed generator does not know, so mixes keep working if a module changes. */
function supported(asset: string, params: Record<string, JsonValue>): Record<string, JsonValue> {
  const schema = getGenerator(asset).params as Record<string, ParamSpec>;
  return Object.fromEntries(Object.entries(params).filter(([k, v]) => schema[k] && (schema[k].type !== 'enum' || (schema[k] as EnumParam).options.includes(v as string))));
}

const SPOTS: readonly [number, number][] = [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5], [0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8], [1, 0], [-1, 0], [0, 1], [0, -1]];
/** Moves a small plant up to `reach` metres to the most level ground. False when even there more than half of it would be buried. */
function seekLevel(p: Placed, g: NonNullable<ComposeContext['ground']>, radius: number, height: number, reach: number): boolean {
  let best = Infinity, bx = p.x, bz = p.z;
  for (const [u, v] of SPOTS) {
    const x = Math.round((p.x + u * reach) * 20) / 20 + 0, z = Math.round((p.z + v * reach) * 20) / 20 + 0;
    if ((u || v) && (!g.inBounds(x, z) || g.isWater(x, z) || BARE.test(textureId(g.texture(x, z))))) continue;
    const relief = reliefUnder((a, b) => g.height(a, b), x, z, radius * 2, radius * 2, 0);
    if (relief < best - 0.01) { best = relief; bx = x; bz = z; }
    if (best <= height * 0.15) break;
  }
  p.x = bx; p.z = bz;
  return best <= height * 0.4;
}

export const wilderness = defineComposer({
  id: 'wilderness', name: 'Wilderness', category: 'world',
  description: 'Fills an area with vegetation and rocks that fit the biome: groves, clearings, undergrowth, reeds on the shores. Avoids water, cliffs, roads and the areas in `avoid`.',
  tags: ['forest', 'nature', 'vegetation', 'trees', 'scatter', 'biome'],
  params: {
    width: { type: 'number', default: 60, min: 8, max: 2000, description: 'Size along X in metres' },
    depth: { type: 'number', default: 60, min: 8, max: 2000, description: 'Size along Z in metres' },
    biome: { type: 'enum', default: 'auto', options: ['auto', ...FLORA_BIOMES], description: 'Plant mix; auto reads the biome of the terrain at each point' },
    density: { type: 'number', default: 1, min: 0, max: 2.5, description: 'Overall amount: 0.5 = sparse, 2 = dense' },
    trees: { type: 'number', default: 1, min: 0, max: 3, description: 'Multiplier for trees (and big cacti)' },
    undergrowth: { type: 'number', default: 1, min: 0, max: 3, description: 'Multiplier for grass, flowers, ferns, bushes and rocks' },
    meadows: { type: 'number', default: 1, min: 0, max: 3, description: 'Fields of dense grass, short at the border and up to chest height inside: 0 = none, 1 = as the biome has them, 3 = almost everywhere' },
    clearings: { type: 'number', default: 0.3, min: 0, max: 1, description: 'Share of open spaces without trees' },
    grove: { type: 'number', default: 38, min: 10, max: 200, description: 'Typical distance between groves in metres' },
    variety: { type: 'int', default: 3, min: 1, max: 6, description: 'Different models per plant; more = richer but heavier' },
    limit: { type: 'int', default: 2200, min: 10, max: 20000, description: 'Maximum number of objects; above it the scatter is thinned evenly' },
    avoid: { type: 'json', default: [], description: 'Areas to keep free, local metres: [{x,z,radius}, {x,z,width,depth,rotation}, {points:[[x,z],...],width}]' },
  },
  presets: {
    forest: { description: 'Dense temperate forest', params: { biome: 'forest', density: 1.2, clearings: 0.15 } },
    meadow: { description: 'Flowery grassland with a few trees', params: { biome: 'plains', trees: 0.6, undergrowth: 1.5, meadows: 1.6 } },
    jungle: { description: 'Thick tropical jungle', params: { biome: 'jungle', density: 1.3, clearings: 0.1 } },
    winter: { description: 'Snowy pine woods', params: { biome: 'snow', trees: 1.8 } },
    desert: { description: 'Cacti and rocks', params: { biome: 'desert' } },
    swamp: { description: 'Willows, dead trees and reeds', params: { biome: 'swamp' } },
  },
  footprint: (p) => ({ width: p.width, depth: p.depth, height: 14 }),
  compose(p, ctx) {
    const seed = Math.floor(ctx.rng.fork('noise').range(1, 1e6)), groves = new LandNoise(seed), open = new LandNoise(seed + 1), avoid = new AvoidIndex(parseAvoid(p.avoid)), hw = p.width / 2, hd = p.depth / 2;
    const bins = new Map<number, Placed[]>(), BIN = 8, key = (x: number, z: number): number => Math.floor(x / BIN) * 100_003 + Math.floor(z / BIN);
    const free = (q: Placed): boolean => {
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of bins.get(key(q.x + i * BIN, q.z + j * BIN)) ?? []) {
        // crowns of trees may touch; small plants grow under them but not through the trunk
        const need = q.layer === 'trees' && o.layer === 'trees' ? Math.min((q.crown + o.crown) * 0.66, BIN) : (q.layer === 'trees' ? q.trunk : q.crown) + (o.layer === 'trees' ? o.trunk : o.crown);
        if ((q.x - o.x) ** 2 + (q.z - o.z) ** 2 < need * need) return false;
      }
      return true;
    };
    const known = new Map<string, Size[]>();
    const variantsOf = (it: FloraItem): Size[] => {
      const k = `${it.asset}:${it.id ?? ''}:${JSON.stringify(it.variants ?? [])}`;
      let list = known.get(k);
      if (!list) { list = hasGenerator(it.asset) ? (it.variants ?? [{}]).map((v) => { const f = ctx.footprintOf(it.asset, supported(it.asset, v)); return { radius: f ? Math.max(f.width, f.depth) / 2 : 1, height: f?.height ?? 1 }; }) : []; known.set(k, list); }
      return list;
    };
    const picks: Record<LayerName, Pick[]> = { trees: [], mid: [], ground: [] };
    for (const layer of LAYERS) {
      const rng = ctx.rng.fork(layer.name), amount = p.density * (layer.name === 'trees' ? p.trees : p.undergrowth);
      if (!amount) continue;
      // above 1 the grid gets tighter, below 1 fewer candidates are used
      const cell = layer.spacing / Math.sqrt(clamp(amount, 1, 2.2)), use = Math.min(1, amount), nx = Math.max(1, Math.floor(p.width / cell)), nz = Math.max(1, Math.floor(p.depth / cell));
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const x = ((i + rng.next()) / nx - 0.5) * p.width, z = ((j + rng.next()) / nz - 0.5) * p.depth, roll = rng.next(), choice = rng.next(), variantRoll = rng.next(), rotation = rng.int(0, 23) * 15, scale = Math.round(rng.range(0.88, 1.15) * 20) / 20;
        const g = ctx.ground;
        if (g && (!g.inBounds(x, z) || g.isWater(x, z))) continue;
        const tex = g ? textureId(g.texture(x, z)) : '';
        if (tex !== 'forest_floor' && BARE.test(tex)) continue;
        const biome = p.biome === 'auto' ? (g?.biome(x, z) ?? 'plains') : p.biome, flora = floraOf(biome);
        const nearWater = !!g && (g.isWater(x + 2, z) || g.isWater(x - 2, z) || g.isWater(x, z + 2) || g.isWater(x, z - 2));
        const beach = !nearWater && /sand/.test(tex) && !/desert|badlands/.test(biome);
        const set: FloraLayer | undefined = nearWater ? (layer.name === 'mid' ? undefined : layer.name === 'trees' ? undefined : flora.shore) : beach ? floraOf('beach')[layer.name] : flora[layer.name];
        if (!set) continue;
        const grove = groves.fbm(x, z, p.grove, 3), limit = 0.6 - set.cover * 0.95;
        const clumped = smoothstep(limit - 0.12, limit + 0.12, grove), clearing = layer.name === 'trees' && p.clearings ? smoothstep(0.62 - p.clearings * 0.75, 0.5 - p.clearings * 0.75, open.fbm(x, z, p.grove * 1.7, 2)) : 1;
        if (roll > (set.cover * (1 - set.clump) + clumped * set.clump * 0.85) * clearing * use) continue;
        const items = set.items.filter((it) => variantsOf(it).length);
        if (!items.length) continue;
        let r = choice * items.reduce((s, it) => s + it.weight, 0), item = items[items.length - 1]!;
        for (const it of items) { r -= it.weight; if (r < 0) { item = it; break; } }
        const sizes = variantsOf(item), variant = Math.floor(variantRoll * p.variety), size = sizes[variant % sizes.length]!, radius = size.radius * scale;
        const place: Placed = { x: Math.round(x * 20) / 20 + 0, z: Math.round(z * 20) / 20 + 0, crown: radius, trunk: Math.min(radius, layer.name === 'trees' ? 0.9 : radius), layer: layer.name };
        if (Math.abs(place.x) + radius > hw || Math.abs(place.z) + radius > hd) continue;
        if (g && g.slope(x, z) > (item.asset === 'rock' ? 2 : layer.slope)) continue;
        // the most level spot nearby; what the ground would mostly hide is not worth placing
        if (g && layer.name !== 'trees' && !seekLevel(place, g, radius, size.height * scale, cell * 0.45)) continue;
        if (!avoid.clear(place.x, place.z, layer.name === 'trees' ? Math.min(radius, 3.5) : radius) || !free(place)) continue;
        const k = key(place.x, place.z), list = bins.get(k);
        if (list) list.push(place); else bins.set(k, [place]);
        picks[layer.name].push({ item, variant, radius, place, rotation, scale });
      }
    }
    // the fields count for the limit too
    const fields = meadows(p, ctx, avoid, Math.floor(p.limit * 0.25)), limit = p.limit - fields.length;
    // thin evenly when over the budget; unused share goes to the other layers
    const total = LAYERS.reduce((s, l) => s + picks[l.name].length, 0), nodes: SceneNode[] = [], count = new Map<string, number>(), thin = ctx.rng.fork('thin');
    const spare = Math.max(0, limit - LAYERS.reduce((s, l) => s + Math.min(picks[l.name].length, limit * l.share), 0));
    for (const layer of LAYERS) {
      const list = picks[layer.name], budget = Math.floor(limit * layer.share + spare), keep = total > limit && list.length > budget ? thin.shuffle(list).slice(0, budget) : list;
      for (const { item, variant, place, rotation, scale } of keep) {
        if (nodes.length >= limit) break;
        const base = item.id ?? item.asset, n = (count.get(base) ?? 0) + 1, variants = item.variants ?? [{}];
        count.set(base, n);
        nodes.push({ id: `${base}-${n}`, asset: item.asset, params: { ...supported(item.asset, variants[variant % variants.length]!), seed: variant + 1 }, position: [place.x, 0, place.z], rotation, snap: true, ...(scale !== 1 ? { scale } : {}) });
      }
    }
    nodes.push(...fields);
    return { nodes };
  },
});
