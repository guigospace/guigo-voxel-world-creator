import { defineComposer } from '../../core/registry.js';
import type { JsonValue } from '../../core/types.js';
import { SITE_BIOMES } from '../biomes.js';
import { OpenStage } from '../open-stage.js';

const biome = { type: 'enum', default: 'auto', options: SITE_BIOMES, description: 'Plants and path; auto reads the terrain' } as const;
const polar = (deg: number, r: number): [number, number] => [Math.sin((deg * Math.PI) / 180) * r, Math.cos((deg * Math.PI) / 180) * r];

export const stoneCirclePoi = defineComposer({
  id: 'stone-circle', name: 'Stone circle', category: 'poi', tags: ['ancient', 'ritual', 'druid', 'magic', 'stones'],
  description: 'Ancient ring of standing stones with an opening and an approach at +Z, an altar or a glowing monolith in the centre and fallen stones.',
  params: {
    radius: { type: 'number', default: 8, min: 4.5, max: 18, description: 'Radius of the ring in metres' },
    state: { type: 'enum', default: 'quiet', options: ['quiet', 'ritual', 'ruined'], description: 'ritual = glowing runes, fires and offerings; ruined = many fallen stones' },
    stones: { type: 'enum', default: 'mixed', options: ['menhir', 'trilithon', 'mixed'], description: 'Kind of stones in the ring' },
    biome,
  },
  presets: { ritual: { description: 'Active ritual at night', params: { state: 'ritual' } }, great: { description: 'Large ring of trilithons', params: { radius: 13, stones: 'trilithon' } }, ruined: { description: 'Forgotten ring', params: { state: 'ruined', biome: 'swamp' } } },
  footprint: (p) => ({ width: 2 * p.radius + 8, depth: 2 * p.radius + 8 }),
  compose(p, ctx) {
    const R = p.radius, st = new OpenStage(ctx, R + 4, { biome: p.biome }), { rng } = ctx, ritual = p.state === 'ritual', runes = ritual ? 'glowing' : 'carved';
    st.flatten(R + 2); st.circle(R - 0.5, ritual ? 'dirt' : 'grass_dry'); st.circle(Math.min(3, R / 3), { id: 'flagstone', shade: 0.9 }, 0, 0, 0);
    const way: [number, number][] = [[0, R + 3.6], [0, R * 0.6], [0, 2.2]]; st.path(way, 1.6); st.keep(0, R / 2 + 3, 2.4, R + 2);
    const tri = p.stones === 'trilithon' || (p.stones === 'mixed' && R >= 7), gap = tri ? 4.4 : 2.9, n = Math.max(6, Math.round((2 * Math.PI * R) / gap)), big = Math.min(4.2, 2 + R * 0.16);
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) * 360) / n, [x, z] = polar(a, R); if (z > 0 && Math.abs(x) < 1.4) continue;
      const down = rng.chance(p.state === 'ruined' ? 0.5 : 0.1); if (p.state === 'ruined' && rng.chance(0.12)) continue;
      const kind = down ? 'fallen' : p.stones === 'mixed' ? (tri && i % 2 ? 'trilithon' : 'menhir') : p.stones;
      st.put('standing-stone', { style: kind, height: Math.round(big * rng.range(0.85, 1.1) * 10) / 10, runes: rng.chance(ritual ? 0.8 : 0.25) ? runes : 'none' }, x, z, a, { force: true });
    }
    if (R >= 7) for (let i = 0; i < 5; i++) { const a = 90 + i * 45, [x, z] = polar(a, R * 0.55); st.put('standing-stone', { style: 'menhir', height: 1.4, runes: ritual ? 'glowing' : 'none' }, x, z, a); }
    if (rng.chance(0.5) || ritual) st.put('shrine', { style: ritual ? 'dark' : 'altar', candles: ritual }, 0, -0.4); else st.put('standing-stone', { style: 'monolith', height: big + 0.6, runes: 'carved' }, 0, 0);
    if (ritual) { for (const a of [45, 135, 225, 315]) st.put('lamp-post', { style: 'brazier' }, ...polar(a, Math.max(2.4, R * 0.36)), 0); st.put('totem', { style: 'skulls' }, -1.9, R + 2.4); st.put('totem', { style: 'skulls' }, 1.9, R + 2.4); }
    st.scatter(4, () => [rng.pick(['mushroom', 'flowers', 'rock', 'skeleton-remains']), {}], { min: 2, max: R - 1.4, avoid: way });
    st.wild(Math.round(R * 2.2), R + 1.6, way);
    return { nodes: st.nodes, terrain: st.terrain };
  },
});

export const battlefieldPoi = defineComposer({
  id: 'battlefield', name: 'Battlefield', category: 'poi', tags: ['war', 'battle', 'ruin', 'undead', 'loot', 'military'],
  description: 'Two armies met here: barricades and banners of both sides, war machines, craters, weapons and remains between them. Fresh or decades old.',
  params: {
    size: { type: 'number', default: 32, min: 16, max: 60, description: 'Side in metres' },
    age: { type: 'enum', default: 'fresh', options: ['fresh', 'old'], description: 'fresh = fires and tents; old = skeletons and grass growing back' },
    colorA: { type: 'texture', default: 'cloth_red', description: 'Banners of the army at +Z' }, colorB: { type: 'texture', default: 'cloth_blue', description: 'Banners of the army at -Z' },
    siege: { type: 'boolean', default: true, description: 'Catapults and ballistas' }, biome,
  },
  presets: { old: { description: 'Haunted old battlefield', params: { age: 'old' } }, skirmish: { description: 'Small ambush', params: { size: 18, siege: false } } },
  footprint: (p) => ({ width: p.size, depth: p.size }),
  compose(p, ctx) {
    const H = p.size / 2, st = new OpenStage(ctx, H, { biome: p.biome }), { rng } = ctx, fresh = p.age === 'fresh', way: [number, number][] = [[0, H], [rng.range(-2, 2), H * 0.4], [rng.range(-2, 2), -H * 0.4], [0, -H]];
    st.circle(H * 0.62, fresh ? 'dirt' : 'grass_dry', 0, 0, H * 0.3); st.path(way, 1.8);
    for (let i = Math.round(p.size / 7); i > 0; i--) { const r = rng.range(1, 1.8), x = rng.range(-0.75, 0.75) * H, z = rng.range(-0.4, 0.4) * H; if (Math.abs(x) < 3) continue; st.terrain.push({ type: 'raise', area: { shape: 'circle', x: Math.round(x), z: Math.round(z), radius: Math.round(r * 10) / 10 }, amount: -0.5, falloff: 0.8 }); st.circle(r + 0.5, fresh ? 'mud' : 'dirt', x, z); st.keep(x, z, 2 * r, 2 * r); }
    // both lines look at each other
    for (const [side, color, siege] of [[1, p.colorA, 'catapult'], [-1, p.colorB, 'ballista']] as const) {
      const face = side > 0 ? 180 : 0, line = side * H * 0.5;
      for (let x = -H + 3; x < H - 2; x += rng.range(4.4, 6)) if (Math.abs(x) > 2.6 && rng.chance(fresh ? 0.85 : 0.6)) st.put('barricade', { style: rng.pick(['stakes', 'stakes', 'sandbags', 'junk']) }, x, line + rng.range(-0.8, 0.8), face);
      for (let i = 0; i < Math.round(p.size / 9); i++) for (let t = 0; t < 6; t++) if (st.put('banner', { style: rng.pick(['pole', 'flag']), color: color as JsonValue, emblem: side > 0 ? 'cross' : 'sun', height: 3 }, rng.range(-0.85, 0.85) * H, side * H * rng.range(0.55, 0.85), face)) break;
      if (p.siege) for (let i = 0; i < (p.size > 28 ? 2 : 1); i++) for (let t = 0; t < 8; t++) if (st.put(siege, siege === 'catapult' ? { armed: fresh } : { loaded: fresh }, rng.range(0.25, 0.8) * H * (i ? -1 : 1), side * H * 0.72, face)) break;
      if (fresh) for (let i = 0; i < Math.round(p.size / 12); i++) for (let t = 0; t < 8; t++) if (st.put('tent', { cloth: 'canvas', trim: color as JsonValue }, rng.range(-0.85, 0.85) * H, side * (H - 2.2), face)) break;
    }
    st.scatter(Math.round(p.size / 2.4), () => ['battle-debris', { size: rng.pick([2, 3, 4]), amount: rng.int(5, 11), color: rng.pick([p.colorA, p.colorB]) as JsonValue }], { max: H * 0.75, avoid: way });
    st.scatter(Math.round(p.size / (fresh ? 8 : 3.4)), () => ['skeleton-remains', { style: rng.pick(['human', 'human', 'heap']) }], { max: H * 0.8 });
    st.scatter(Math.round(p.size / 10), () => ['cart', { broken: true, load: rng.pick(['empty', 'barrels']) }], { min: H * 0.3, max: H * 0.9, avoid: way });
    if (fresh) st.scatter(4, () => ['campfire', { radius: 0.5 }], { max: H * 0.9, avoid: way });
    st.scatter(3, () => ['stump', {}], { max: H }); st.scatter(2, () => ['tree', { species: 'dead', height: 4 }], { min: H * 0.4, max: H });
    if (!fresh) { st.put('gravestone', { style: 'obelisk' }, 2.6, 0.5, 0); st.scatter(5, () => ['gravestone', { style: 'wooden' }], { max: H * 0.6, avoid: way }); st.scatter(p.size, () => [rng.pick(['grass-tuft', 'flowers', 'bush']), {}], { max: H * 1.2, avoid: way }); }
    return { nodes: st.nodes, terrain: st.terrain };
  },
});

export const shipwreckPoi = defineComposer({
  id: 'shipwreck', name: 'Shipwreck', category: 'poi', tags: ['ship', 'beach', 'sea', 'pirate', 'loot', 'survivors'],
  description: 'Broken ship stranded on sand at -Z (put that side at the water), its cargo spread over the beach and the camp of the survivors towards +Z.',
  params: {
    length: { type: 'number', default: 15, min: 9, max: 24, description: 'Length of the ship in metres' }, decay: { type: 'number', default: 0.5, min: 0, max: 1, description: '0 = just stranded, 1 = only ribs' },
    survivors: { type: 'enum', default: 'camp', options: ['camp', 'dead', 'none'], description: 'camp = tent and fire; dead = the camp was found too late' }, sail: { type: 'texture', default: 'cloth_white', description: 'Torn sail' }, sand: { type: 'texture', default: 'sand', description: 'Beach texture' },
  },
  presets: { pirates: { description: 'Pirate wreck with a chest', params: { sail: 'cloth_black', survivors: 'dead', length: 18 } }, ancient: { description: 'Only the ribs remain', params: { decay: 1, survivors: 'none' } } },
  footprint: (p) => ({ width: p.length + 9, depth: p.length + 9 }),
  compose(p, ctx) {
    const H = (p.length + 9) / 2, st = new OpenStage(ctx, H, { biome: 'desert', condition: p.survivors === 'dead' ? 'abandoned' : 'kept' }), { rng } = ctx, L = p.length, side = rng.chance(0.5) ? 1 : -1, z0 = -H * 0.32;
    st.circle(H * 0.8, p.sand, 0, 0, H * 0.2);
    st.put('wreck-hull', { length: L, decay: p.decay, sail: p.sail as JsonValue }, 0, z0, side * 70, { force: true });
    const cz = H * 0.6, cx = side * H * 0.35;
    if (p.survivors !== 'none') {
      st.put('campfire', { cooking: 'pot' }, cx, cz); st.put('tent', { style: 'lean-to', cloth: 'canvas', width: 3 }, cx - side * 3.4, cz - 0.4, side * 90); st.put('bench', { style: 'log' }, cx + side * 1.9, cz, side * -90);
      st.put('signpost', { style: 'warning' }, cx - side * 1, H - 0.8); st.put('drying-rack', { hanging: 'fish' }, cx + side * 0.6, cz - 2.2);
      if (p.survivors === 'dead') st.put('skeleton-remains', {}, cx, cz + 1.9, 90);
    }
    st.put('treasure-chest-open', {}, -cx, cz * 0.9, -side * 20, { tags: ['loot'] }); st.put('boat', { style: 'rowboat', upturned: true }, -side * H * 0.6, cz * 0.5, 35);
    st.scatter(Math.round(L * 0.9), () => rng.weighted<[string, Record<string, JsonValue>]>([[['barrel', { contents: 'closed' }], 4], [['crate', {}], 3], [['fallen-log', { length: 2, wood: 'dead', moss: false }], 2], [['barrel', { broken: true, contents: 'empty' }], 2], [['sack', {}], 1]]), { cz: z0 * 0.4, min: 3, max: H * 0.85 });
    st.scatter(3, () => ['tree', { species: 'palm', height: rng.pick([4, 5]) }], { min: H * 0.7, max: H * 1.2 }); st.scatter(5, () => ['rock', { size: rng.pick([0.7, 1.2]), style: 'boulder' }], { min: H * 0.5, max: H * 1.2 });
    return { nodes: st.nodes, terrain: st.terrain };
  },
});
