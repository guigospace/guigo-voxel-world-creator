import { defineComposer } from '../../core/registry.js';
import type { ComposeContext, JsonValue, SceneNode, Vec3 } from '../../core/types.js';
import { ring } from '../shape.js';
import { FLOOR_HEIGHT } from './chamber.js';

/** Chamber cells [column, row] in order of growth, and the cell each one is reached from. */
const CELLS: readonly { at: [number, number]; from: number }[] = [
  { at: [0, 0], from: -1 }, { at: [0, 1], from: 0 }, { at: [1, 1], from: 1 }, { at: [-1, 1], from: 1 }, { at: [0, 2], from: 1 }, { at: [1, 2], from: 2 }, { at: [-1, 2], from: 3 },
];
const layout = (count: number): { cells: typeof CELLS; cols: number; rows: number; midCol: number } => {
  const cells = CELLS.slice(0, count), xs = cells.map((c) => c.at[0]), min = Math.min(...xs), max = Math.max(...xs);
  return { cells, cols: max - min + 1, rows: Math.max(...cells.map((c) => c.at[1])) + 1, midCol: (min + max) / 2 };
};
type Theme = 'crystal' | 'mushroom' | 'ice' | 'lava' | 'bandit';
const ROCK: Record<Theme, string> = { crystal: 'stone', mushroom: 'stone', ice: 'ice', lava: 'volcanic', bandit: 'sandstone' };

export const cave = defineComposer({
  id: 'cave', name: 'Cave', category: 'cave',
  description: 'Complete walkable cave made of 1 to 7 connected chambers with entrance on +Z, pool, stalagmites, crystals or mushrooms and an optional treasure at the end. Needs no terrain: it is a hollow rock hill (look inside with a cut at 2.6 m).',
  tags: ['cave', 'dungeon', 'underground', 'crystal', 'treasure', 'exploration', 'lair'],
  params: {
    chambers: { type: 'int', default: 4, min: 1, max: 7, description: 'Number of chambers' },
    chamberSize: { type: 'number', default: 12, min: 10, max: 14, description: 'Outer width of each chamber in metres' },
    height: { type: 'number', default: 4.5, min: 3.5, max: 7, description: 'Ceiling height in metres' },
    theme: { type: 'enum', default: 'crystal', options: ['crystal', 'mushroom', 'ice', 'lava', 'bandit'], description: 'Rock and contents: crystals, glowing mushrooms, ice, lava pits or a bandit hideout' },
    treasure: { type: 'boolean', default: true, description: 'Chests in the last chamber' },
    pool: { type: 'boolean', default: true, description: 'Pool in the second chamber' },
  },
  presets: {
    den: { description: 'Single chamber', params: { chambers: 1, treasure: false } },
    'mushroom-grotto': { description: 'Glowing fungi and a spring', params: { theme: 'mushroom', chambers: 3 } },
    'ice-cavern': { description: 'Frozen cavern', params: { theme: 'ice', chambers: 4 } },
    'lava-lair': { description: 'Volcanic lair with treasure', params: { theme: 'lava', chambers: 5, height: 6 } },
    hideout: { description: 'Bandits living in a cave', params: { theme: 'bandit', chambers: 3 } },
  },
  footprint: (p) => { const l = layout(p.chambers); return { width: l.cols * p.chamberSize, depth: l.rows * p.chamberSize, height: p.height + 2 }; },
  compose(p, ctx) {
    const { cells, cols, rows, midCol } = layout(p.chambers), S = p.chamberSize, nodes: SceneNode[] = [], flip = cols === 3 && ctx.rng.chance(0.5) ? -1 : 1;
    const centre = ([c, r]: [number, number]): [number, number] => [(c - midCol) * S * flip, (rows / 2 - 0.5 - r) * S];
    const linked = (i: number, dc: number, dr: number): boolean => {
      const [c, r] = cells[i]!.at, other = cells.findIndex((o) => o.at[0] === c + dc && o.at[1] === r + dr);
      return other >= 0 && (cells[i]!.from === other || cells[other]!.from === i);
    };
    cells.forEach((cell, i) => {
      const [x, z] = centre(cell.at), west = linked(i, -1, 0), east = linked(i, 1, 0);
      const params: Record<string, JsonValue> = {
        width: S, depth: S, height: p.height, rock: ROCK[p.theme], front: i === 0 || linked(i, 0, -1), back: linked(i, 0, 1),
        left: flip > 0 ? west : east, right: flip > 0 ? east : west, skylight: i === 1 && p.theme !== 'lava', seed: ctx.rng.int(1, 6),
      };
      nodes.push({ id: `chamber-${i + 1}`, asset: 'cave-chamber', params, position: [x, 0, z], tags: ['shell'] });
      const last = i === cells.length - 1, role = last && p.treasure ? 'treasure' : i === 1 && p.pool ? 'pool' : i === 0 ? 'entry' : 'garden';
      nodes.push({ id: `contents-${i + 1}`, position: [x, FLOOR_HEIGHT, z], children: furnish(role, p.theme, S, ctx, i) });
    });
    const front = rows * S * 0.5, [ex] = centre([0, 0]);
    return { nodes, terrain: [{ type: 'flatten', area: { shape: 'rect', x: 0, z: 0, width: cols * S, depth: rows * S }, falloff: 'auto' }, { type: 'path', points: [[ex, front - 1], [ex, front + 1.5]], width: 2.4, texture: 'dirt_path' }] };
  },
});

/** Contents of one chamber, in its local metres. The cross between the passages stays free. */
function furnish(role: 'entry' | 'pool' | 'garden' | 'treasure', theme: Theme, size: number, ctx: ComposeContext, index: number): SceneNode[] {
  const out: SceneNode[] = [], rng = ctx.rng.fork(`contents-${index}`), used: [number, number, number][] = [], inner = size * 0.3;
  /** Adds the piece when it exists and does not touch the others. */
  const put = (id: string, asset: string, params: Record<string, JsonValue>, x: number, z: number, rotation = Math.round(rng.next() * 360)): boolean => {
    const f = ctx.footprintOf(asset, params);
    if (!f) return false;
    const r = Math.max(f.width, f.depth) * 0.42;
    if (used.some(([ux, uz, ur]) => Math.hypot(ux - x, uz - z) < ur + r)) return false;
    used.push([x, z, r]);
    out.push({ id, asset, params, position: [Math.round(x * 100) / 100, 0, Math.round(z * 100) / 100] as Vec3, rotation });
    return true;
  };
  const seed = (): number => rng.int(1, 4);
  const glow = (id: string, x: number, z: number, height: number): void => {
    if (theme === 'mushroom') put(id, 'mushroom', { style: 'glowing', height, count: 4, seed: seed() }, x, z);
    else if (theme === 'ice') put(id, 'ice-spikes', { height, seed: seed() }, x, z);
    else if (theme === 'bandit') put(id, 'crate', { seed: seed() }, x, z);
    else put(id, 'crystal-cluster', { height, color: theme === 'lava' ? 'red' : rng.pick(['blue', 'purple', 'green', 'pink']), seed: seed() }, x, z);
  };
  const liquid = theme === 'lava' ? 'lava' : theme === 'bandit' ? 'water' : 'spring';
  if (role === 'pool') put('pool', 'rock-pool', { size: Math.round(size * 0.29 * 10) / 10, liquid, seed: seed() }, size * 0.165, size * 0.165);
  if (role === 'treasure') {
    const facing = 0;
    put('chest', 'chest', { seed: 1 }, -0.9, -inner * 0.72, facing) || glow('prize', 0, -inner * 0.7, 1.6);
    put('chest-2', 'chest', { seed: 2 }, 0.9, -inner * 0.72, facing);
    glow('light-left', -inner * 0.8, -inner * 0.45, 1.5); glow('light-right', inner * 0.8, -inner * 0.45, 1.3);
    if (theme === 'bandit') put('campfire', 'campfire', { seed: 1 }, 0, 0.4);
  }
  if (theme === 'bandit' && role === 'garden') { put('campfire', 'campfire', { seed: 1 }, -inner * 0.55, inner * 0.5); put('barrel', 'barrel', { seed: 1 }, inner * 0.8, -inner * 0.4); }
  const n = role === 'entry' ? 9 : 13;
  for (const [i, a] of ring(rng, n, 0.7).entries()) {
    const d = inner * rng.range(0.78, 1.06), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(x) < 1.4 || Math.abs(z) < 1.4) continue; // doorways
    if (i % 3 === 0) put(`stalagmites-${i}`, 'stalagmites', { height: rng.pick([1, 1.5, 2]), stone: theme === 'ice' ? 'ice' : theme === 'bandit' ? 'sand_rock' : 'cave_rock', seed: seed() }, x, z);
    else if (i % 3 === 1 || role === 'garden') glow(`glow-${i}`, x, z, role === 'garden' ? rng.pick([0.8, 1.4, 2]) : rng.pick([0.6, 1]));
    else put(`rock-${i}`, 'rock', { size: rng.pick([0.7, 1.1]), style: theme === 'bandit' ? 'sandstone' : 'dark', seed: seed() }, x, z);
  }
  return out;
}
