import type { SceneNode, Vec2 } from '../../core/types.js';
import { edgeLength, edgeRotation, pointOn, tidy, wrap, type Outline } from './geometry.js';
import type { WallKit } from './kit.js';

export interface GateSpot { x: number; z: number; /** Degrees, facing outwards. */ rotation: number; /** Clear width in metres. */ width: number }
export interface TowerSpot { x: number; z: number; radius: number }
export interface WallSpot { x: number; z: number; rotation: number; length: number }
export interface Perimeter { nodes: SceneNode[]; gates: GateSpot[]; towers: TowerSpot[]; walls: WallSpot[] }
export interface PerimeterOptions {
  kit: WallKit;
  /** Edges with a gate in the middle. */
  gates: readonly number[];
  /** Total towers including one per vertex; extra ones go to the longest stretches. */
  towers: number;
  /** Prefix of the node ids. */
  prefix?: string;
  snap?: boolean;
}
/** Something the walls run into: distance along the edge and how deep their ends may go. */
interface Stop { at: number; reach: number; turn?: number }

/** Total length and pieces of a run of walls between two stops: always long enough to touch both. */
export function wallRun(from: Stop, to: Stop, kit: WallKit): { start: number; lengths: number[] } {
  const need = to.at - from.at - from.reach - to.reach;
  if (need <= 1e-6) return { start: from.at + from.reach, lengths: [] };
  const units = Math.max(Math.round(kit.minLength / kit.step), Math.ceil(need / kit.step - 1e-6)), total = units * kit.step;
  const n = Math.max(1, Math.round(total / kit.segment)), base = Math.floor(units / n), more = units % n;
  return { start: from.at + from.reach - (total - need) / 2, lengths: Array.from({ length: n }, (_, i) => tidy((base + (i < more ? 1 : 0)) * kit.step)) };
}

/** Closed wall around an outline: a tower on every vertex, gates in the middle of the chosen edges and walls between them. */
export function buildPerimeter(outline: Outline, o: PerimeterOptions): Perimeter {
  const { kit } = o, pre = o.prefix ?? '', snap = o.snap ?? true, n = outline.length;
  const out: Perimeter = { nodes: [], gates: [], towers: [], walls: [] };
  const rot = outline.map((p, i) => edgeRotation(p, outline[(i + 1) % n]!));
  const add = (id: string, piece: { asset: string; params: SceneNode['params'] }, [x, z]: Vec2, rotation: number, tag: string): void => {
    out.nodes.push({ id: `${pre}${id}`, asset: piece.asset, params: piece.params!, position: [tidy(x), 0, tidy(z)], rotation: tidy((rotation + 360) % 360), snap, tags: [tag] });
  };

  const turns = rot.map((r, i) => tidy(wrap(r - rot[(i + n - 1) % n]!), 3));

  // corner towers
  const corner = outline.map((p, i) => {
    const previous = rot[(i + n - 1) % n]!, t = kit.tower(turns[i]!, previous, i);
    add(`tower-${i + 1}`, t, p, t.rotation, 'tower'); out.towers.push({ x: p[0], z: p[1], radius: t.radius });
    return t;
  });

  // stretches between corners and gates; the longest ones receive the extra towers
  const stretches: { edge: number; from: Stop; to: Stop; extra: number }[] = [];
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % n]!, L = edgeLength(a, b), from: Stop = { at: 0, reach: corner[i]!.reach, turn: turns[i]! }, to: Stop = { at: L, reach: corner[(i + 1) % n]!.reach, turn: turns[(i + 1) % n]! };
    if (!o.gates.includes(i)) { stretches.push({ edge: i, from, to, extra: 0 }); return; }
    const c = pointOn(a, b, L / 2), g = kit.gate;
    add(`gate-${out.gates.length + 1}`, g, c, rot[i]!, 'gate');
    out.gates.push({ x: tidy(c[0]), z: tidy(c[1]), rotation: rot[i]!, width: g.clear });
    stretches.push({ edge: i, from, to: { at: L / 2, reach: g.half }, extra: 0 }, { edge: i, from: { at: L / 2, reach: g.half }, to, extra: 0 });
  });
  const spacing = (s: (typeof stretches)[number], extra = s.extra): number => (s.to.at - s.from.at - (s.from.reach + s.to.reach) + 2 * kit.towerRadius) / (extra + 1);
  for (let left = o.towers - n; left > 0; left--) {
    const s = stretches.reduce((a, b) => (spacing(b) > spacing(a) + 1e-6 ? b : a));
    if (spacing(s, s.extra + 1) < 2 * kit.towerRadius + 5) break;
    s.extra++;
  }

  let wall = 0, towerId = n;
  for (const s of stretches) {
    const a = outline[s.edge]!, b = outline[(s.edge + 1) % n]!, stops: Stop[] = [s.from], room0 = s.from.at + s.from.reach - kit.towerRadius, step = spacing(s);
    for (let k = 1; k <= s.extra; k++) {
      const at = room0 + step * k, p = pointOn(a, b, at), t = kit.tower(0, rot[s.edge]!, towerId);
      add(`tower-${++towerId}`, t, p, t.rotation, 'tower'); out.towers.push({ x: p[0], z: p[1], radius: t.radius });
      stops.push({ at, reach: t.reach });
    }
    stops.push(s.to);
    for (let k = 0; k + 1 < stops.length; k++) {
      const run = wallRun(stops[k]!, stops[k + 1]!, kit);
      let at = run.start;
      run.lengths.forEach((length, j) => {
        const p = pointOn(a, b, at + length / 2);
        add(`wall-${++wall}`, kit.wall(length, wall, [j === 0 ? stops[k]!.turn ?? 0 : 0, j === run.lengths.length - 1 ? stops[k + 1]!.turn ?? 0 : 0]), p, rot[s.edge]!, 'wall'); out.walls.push({ x: p[0], z: p[1], rotation: rot[s.edge]!, length });
        at += length;
      });
    }
  }
  return out;
}
/** Towers for a spacing of about `metres` between them, counting one per vertex. */
export function towersForSpacing(outline: Outline, metres: number): number {
  return outline.reduce((s, p, i) => s + Math.max(1, Math.round(edgeLength(p, outline[(i + 1) % outline.length]!) / metres)), 0);
}
