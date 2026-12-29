import { defineComposer } from '../../core/registry.js';
import type { JsonValue, SceneNode, TextureRef } from '../../core/types.js';
import { CaveShape, type CaveEdit } from '../../terrain/cave-shape.js';
import { roundedArea } from '../../core/math.js';
import { biomeOf } from '../../terrain/biomes.js';
import { ring } from '../shape.js';
import { planCave, type Obstacle } from './route.js';

const THEMES = ['crystal', 'mushroom', 'ice', 'lava', 'sandstone'] as const;
type Theme = (typeof THEMES)[number];
const LOOK: Record<Theme, { rock: TextureRef; floor: TextureRef; boulder: string; mouth: string }> = {
  crystal: { rock: 'cave_rock', floor: 'cave_floor', boulder: 'dark', mouth: 'boulder' }, mushroom: { rock: 'cave_rock', floor: 'cave_floor', boulder: 'mossy', mouth: 'mossy' },
  ice: { rock: { id: 'cave_rock', tint: '#C6DCF2', shade: 1.35 }, floor: { id: 'cave_floor', tint: '#D4E4F4', shade: 1.35 }, boulder: 'dark', mouth: 'snowy' },
  lava: { rock: 'volcanic_rock', floor: 'cave_floor', boulder: 'dark', mouth: 'dark' }, sandstone: { rock: 'sand_rock', floor: 'sand', boulder: 'sandstone', mouth: 'sandstone' },
};
const themeOf = (biome: string): Theme => (biome === 'snow' ? 'ice' : biome === 'volcanic' ? 'lava' : /desert|badlands|beach/.test(biome) ? 'sandstone' : biome === 'mountain' ? 'crystal' : 'mushroom');
const r2 = (v: number): number => Math.round(v * 100) / 100 + 0;

export const mountainCave = defineComposer({
  id: 'mountain-cave', name: 'Mountain cave', category: 'cave',
  description: 'Natural cave dug into a real hillside: a mouth among rocks at +Z, winding galleries that open into halls, dead ends, stalactites, glowing crystals or mushrooms and a pool. Put it with `snap` at the foot of a slope, with the hill at its -Z side. Without a hill it is only a rock with an opening.',
  tags: ['cave', 'mountain', 'underground', 'natural', 'exploration', 'gallery', 'grotto'],
  params: {
    length: { type: 'number', default: 56, min: 20, max: 160, description: 'Length of the main gallery in metres; shorter when the hill is small' },
    width: { type: 'number', default: 1.9, min: 1.4, max: 4, description: 'Typical half width of the galleries in metres; halls are 2 to 3 times wider' },
    branches: { type: 'int', default: 2, min: 0, max: 6, description: 'Side galleries, where there is room for them' },
    roughness: { type: 'number', default: 0.7, min: 0, max: 1, description: 'How uneven the rock is' },
    theme: { type: 'enum', default: 'auto', options: ['auto', ...THEMES], description: 'Rock and what grows inside; auto reads the biome' },
    decoration: { type: 'number', default: 1, min: 0, max: 2, description: 'Amount of stalactites, crystals and stones' },
    treasure: { type: 'boolean', default: false, description: 'A chest at the end' },
    avoid: { type: 'json', default: [], description: 'Places the galleries must not reach, local metres: [{x, z, radius}]' },
  },
  presets: {
    den: { description: 'Short shelter', params: { length: 22, branches: 0 } },
    labyrinth: { description: 'Long cave with many side galleries', params: { length: 110, branches: 5 } },
    'dragon-lair': { description: 'Wide galleries and treasure', params: { width: 3.2, branches: 1, length: 70, treasure: true } },
  },
  footprint: (p) => ({ width: p.width * 2 + 6, depth: 12, height: 6 }),
  compose(p, ctx) {
    const g = ctx.ground, avoid = (Array.isArray(p.avoid) ? p.avoid : []) as unknown as Obstacle[], route = g && planCave(g, ctx.rng.fork('route'), { length: p.length, width: p.width, branches: p.branches, avoid });
    const theme: Theme = p.theme === 'auto' ? themeOf(g?.biome(0, -6) ?? 'mountain') : p.theme, look = LOOK[theme];
    if (!g || !route) return { nodes: [{ id: 'hollow-rock', asset: 'cave-entrance', params: { width: 9, opening: Math.min(3.6, p.width * 1.6), style: { crystal: 'bare', mushroom: 'mossy', ice: 'snowy', lava: 'bare', sandstone: 'sandstone' }[theme], seed: ctx.rng.int(1, 99) }, position: [0, 0, 0], snap: true }] };

    const seed = ctx.rng.int(1, 1e6), digs: CaveEdit[] = route.galleries.map((stops) => ({
      type: 'cave', points: stops.map((s) => [r2(s.at[0]), r2(s.at[1]), r2(s.at[2])]), radius: stops.map((s) => r2(s.radius)), height: stops.map((s) => r2(s.height)),
      seed, roughness: p.roughness, origin: { x: 0, z: 0, rotation: 0, scale: 1 }, texture: look.rock, floor: look.floor,
    }));
    const shape = new CaveShape(digs), nodes: SceneNode[] = [], used: [number, number, number][] = [], rng = ctx.rng.fork('contents');
    /** Lowest floor and highest ceiling around a spot, or null where the rock closes in. */
    const room = (x: number, z: number, r: number): { floor: number; low: number; roof: number; top: number } | null => {
      let floor = Infinity, low = -Infinity, roof = Infinity, top = -Infinity;
      for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]] as const) { const s = shape.sections(x + a, z + b)[0]; if (!s) return null; floor = Math.min(floor, s.floor); low = Math.max(low, s.floor); roof = Math.min(roof, s.ceiling); top = Math.max(top, s.ceiling); }
      return { floor, low, roof, top };
    };
    // the surface is open near the mouth: nothing hangs there
    const inside = (x: number, z: number, top: number): boolean => g.height(x, z) > top + 1;
    const put = (id: string, asset: string, params: Record<string, JsonValue>, x: number, z: number, o: { hang?: boolean; path?: boolean; steep?: number } = {}): boolean => {
      const f = ctx.footprintOf(asset, params);
      if (!f) return false;
      const tall = f.height ?? 1, r = Math.max(f.width, f.depth) / 2, s = room(x, z, r * 0.6);
      if (!s || !inside(x, z, s.top) || used.some(([ux, uz, ur]) => Math.hypot(ux - x, uz - z) < (ur + r) * (o.hang ? 0.5 : 0.85))) return false;
      if (o.hang ? s.top - tall < s.low + 2.1 : s.low - s.floor > (o.steep ?? 0.8) || s.roof - s.floor < tall + 0.2) return false;
      // the middle of the galleries stays free to walk
      if (!o.hang && !o.path && route.galleries.some((l) => l.some((q) => Math.hypot(q.at[0] - x, q.at[2] - z) < r + 0.75))) return false;
      if (!o.hang) used.push([x, z, r]);
      nodes.push({ id, asset, params, position: [r2(x), r2(o.hang ? s.top + 0.15 : s.floor - 0.12), r2(z)], rotation: rng.int(0, 23) * 15, tags: ['interior'] });
      return true;
    };
    const stone = look.rock as JsonValue, count = (n: number): number => Math.round(n * p.decoration), variant = (): number => rng.int(1, 5);
    const glow = (id: string, x: number, z: number, size: number): boolean => (theme === 'mushroom' ? put(id, 'mushroom', { style: 'glowing', height: r2(size * 0.8), count: 5, seed: variant() }, x, z)
      : put(id, 'crystal-cluster', { height: size, color: { crystal: rng.pick(['blue', 'purple', 'blue']), ice: 'blue', lava: 'red', sandstone: 'amber', mushroom: 'green' }[theme]!, count: rng.int(4, 8), seed: variant() }, x, z));

    const pool = [...route.halls].sort((a, b) => b.radius - a.radius)[0];
    route.halls.forEach((h, n) => {
      const id = `hall-${n + 1}`, spot = (a: number, k: number): [number, number] => [h.x + Math.sin(a) * h.radius * k, h.z + Math.cos(a) * h.radius * k];
      if (h === pool && theme !== 'sandstone') {
        const size = Math.round(h.radius * 0.75 * 10) / 10, a0 = h.heading + Math.PI / 2;
        [a0, a0 + Math.PI, a0 + 0.6, a0 - 0.6].some((a) => put(`${id}-pool`, 'rock-pool', { size, liquid: theme === 'lava' ? 'lava' : theme === 'ice' ? 'water' : 'spring', seed: variant() }, ...spot(a, 0.5), { steep: 1 }));
      }
      if (h.end && p.treasure) put(`${id}-chest`, 'chest', { seed: 1 }, ...spot(h.heading, 0.45), { path: true });
      // one landmark, then smaller things against the walls
      for (const a of ring(rng, 5, 0.8)) if (glow(`${id}-light`, ...spot(a, rng.range(0.6, 0.75)), rng.pick([1.4, 1.8, 2.2]))) break;
      for (const [i, a] of ring(rng, count(h.radius * 2.6), 0.9).entries()) {
        const [x, z] = spot(a, rng.range(0.5, 0.88)), tall = rng.pick([0.7, 1, 1.4, 2]);
        if (i % 4 === 3) { if (i % 8 === 3) glow(`${id}-glow-${i}`, x, z, rng.pick([0.5, 0.8])); else put(`${id}-stone-${i}`, 'rock', { size: rng.pick([0.5, 0.9, 1.3]), style: look.boulder, seed: variant() }, x, z); } else if (put(`${id}-stalagmite-${i}`, 'stalagmites', { height: tall, width: rng.pick([0.8, 1.2]), count: rng.int(1, 4), stone, seed: variant() }, x, z)) put(`${id}-over-${i}`, 'stalagmites', { height: r2(tall * 0.8), width: 1, count: rng.int(1, 4), stone, hanging: true, seed: variant() }, x, z, { hang: true });
      }
      for (const [i, a] of ring(rng, count(h.radius * 1.8), 1).entries()) put(`${id}-stalactite-${i}`, 'stalagmites', { height: rng.pick([0.5, 0.9, 1.4]), width: rng.pick([0.8, 1.4]), count: rng.int(2, 6), stone, hanging: true, seed: variant() }, ...spot(a, Math.sqrt(rng.next()) * 0.75), { hang: true });
    });
    route.galleries.forEach((stops, n) => {
      let dark = 0;
      for (let i = 2; i < stops.length - 1; i++) {
        const s = stops[i]!, q = stops[i + 1]!, dx = (q.at[0] - s.at[0]) / 2, dz = (q.at[2] - s.at[2]) / 2, side = rng.pick([-1, 1]), off = s.radius * rng.range(0.62, 0.85), at: [number, number] = [s.at[0] + dz * side * off, s.at[2] - dx * side * off], id = `gallery-${n + 1}-${i}`;
        if (++dark >= 4 && [0, 0.12, -0.12].some((k) => glow(`${id}-glow`, at[0] + dz * side * k * s.radius, at[1] - dx * side * k * s.radius, rng.pick([0.4, 0.6])))) { dark = 0; continue; }
        if (rng.chance(0.45 * p.decoration)) put(`${id}-stone`, rng.chance(0.5) ? 'rock' : 'stalagmites', {}, ...at);
        if (rng.chance(0.4 * p.decoration)) put(`${id}-stalactite`, 'stalagmites', { height: rng.pick([0.4, 0.7]), width: 0.9, count: rng.int(2, 5), stone, hanging: true, seed: variant() }, s.at[0] - dz * side * off * 0.5, s.at[2] + dx * side * off * 0.5, { hang: true });
      }
    });
    // fallen rocks and plants frame the mouth
    const m = route.galleries[0]![0]!.radius;
    for (const [i, [x, z, size]] of ([[-m - 1.3, 0.4, 2], [m + 1.5, -0.6, 2.4], [-m - 0.5, 2.6, 0.9], [m + 0.6, 2.2, 1.2], [m + 2.1, 2.4, 0.6]] as const).entries()) nodes.push({ id: `mouth-rock-${i + 1}`, asset: 'rock', params: { size: r2(size * rng.range(0.85, 1.2)), style: look.mouth, seed: variant() }, position: [r2(x + rng.range(-0.3, 0.3)), -0.15, r2(z)], rotation: rng.int(0, 23) * 15, snap: true });
    if (theme === 'mushroom' || theme === 'crystal') for (const [i, [x, z]] of ([[-m - 1.9, 2.2], [m + 1.1, 3.4], [-m - 2.6, -0.4]] as const).entries()) nodes.push({ id: `mouth-fern-${i + 1}`, asset: 'fern', params: { seed: variant() }, position: [r2(x), 0, r2(z)], rotation: rng.int(0, 23) * 15, snap: true });
    // a bluff of bare rock over the mouth: the face is steeper than the hill, so the gallery opens in stone and not in a lawn
    const face = biomeOf(g.biome(0, -6)).steep, bluff = roundedArea(rng.range(-0.8, 0.8), -7.2, m * 2 + 7, 9, 0, seed), bare = roundedArea(rng.range(-0.6, 0.6), -5.6, m * 2 + 10, 14, 0, seed + 31);
    return { nodes, terrain: [{ type: 'raise', area: bluff, amount: 2.4, falloff: 2.2 }, { type: 'paint', area: bare, texture: face, falloff: 2.5 }, ...digs] };
  },
});
