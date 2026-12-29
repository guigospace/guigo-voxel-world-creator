import { defineComposer } from '../core/registry.js';
import type { JsonValue, ParamSchema, ParamValues, TerrainEdit, Vec2 } from '../core/types.js';
import { WALL_HEIGHT } from './dims.js';
import { cutRectangle, edgeLength, edgeRotation, offsetOutline, pointOn, rectangle, type Outline } from './layout/geometry.js';
import { stoneKit, woodKit, type WallKit } from './layout/kit.js';
import { buildPerimeter, towersForSpacing, type GateSpot } from './layout/perimeter.js';
import { FORTRESS_STYLES, type FortressStyleId } from './styles.js';

const params = {
  width: { type: 'number', default: 80, min: 34, max: 400, description: 'Total outer width (X) in metres, towers and gatehouses included' },
  depth: { type: 'number', default: 70, min: 34, max: 400, description: 'Total outer depth (Z) in metres' },
  gates: { type: 'json', default: 2, description: 'Number of gates 1-4 (front, back, right, left in this order) or a list of sides: ["front","back","left","right"] (front = +Z = "south", back = "north", right = +X = "east", left = "west")' },
  towers: { type: 'int', default: 0, min: 0, max: 80, description: 'Total number of towers; 0 = one about every 26 m. Corners always have one' },
  height: { type: 'number', default: WALL_HEIGHT, min: 3, max: 12, description: 'Walkway height in metres (stone 5.2 or more, palisade 3 to 5)' },
  style: { type: 'enum', default: 'castle', options: [...FORTRESS_STYLES, 'palisade'], description: 'Fortress style of the stone walls, or palisade for wooden stakes' },
  shape: { type: 'enum', default: 'rect', options: ['rect', 'rounded', 'polygon'], description: 'rect = 4 corners, polygon = cut corners (8 sides), rounded = softer corners (12 sides). The four sides stay centred and straight' },
  level: { type: 'boolean', default: true, description: 'Levels the ground under the walls' },
} as const satisfies ParamSchema;
type TownWallValues = ParamValues<typeof params>;
/** Any subset of the params; missing ones use the defaults. */
export type TownWallParams = Partial<Record<keyof TownWallValues, JsonValue>>;

const SIDES: Record<string, number> = { front: 0, south: 0, s: 0, back: 1, north: 1, n: 1, right: 2, east: 2, e: 2, left: 3, west: 3, w: 3 };
const TOWER = 2.8, THICKNESS = 2.2;

function withDefaults(p: TownWallParams): TownWallValues {
  const clampTo = (k: 'width' | 'depth' | 'height' | 'towers'): number => { const v = p[k], s = params[k]; return typeof v === 'number' ? Math.min(s.max, Math.max(s.min, v)) : s.default; };
  return {
    width: clampTo('width'), depth: clampTo('depth'), height: clampTo('height'), towers: clampTo('towers'), gates: p.gates ?? params.gates.default,
    style: (p.style ?? 'castle') as TownWallValues['style'], shape: (p.shape ?? 'rect') as TownWallValues['shape'], level: p.level !== false,
  };
}
function gateSides(gates: JsonValue): number[] {
  if (Array.isArray(gates)) return [...new Set(gates.map((g) => SIDES[String(g).toLowerCase()]).filter((g): g is number => g !== undefined))].sort();
  return [0, 1, 2, 3].slice(0, Math.min(4, Math.max(0, Math.round(Number(gates) || 0))));
}
interface Layout { outline: Outline; kit: WallKit; margin: number; edges: number[] }
function layoutOf(p: TownWallValues): Layout {
  const wood = p.style === 'palisade';
  const kit = wood ? woodKit({ height: Math.min(5, p.height) }) : stoneKit({ style: p.style as FortressStyleId, height: Math.max(5.2, p.height), thickness: THICKNESS, radius: TOWER });
  // the axis of the walls runs `margin` metres inside the footprint
  const margin = wood ? 2 : 4.4, w = p.width - 2 * margin, d = p.depth - 2 * margin;
  const straight = 2 * (kit.gate.half + kit.towerRadius) + 1.5, room = (Math.min(w, d) - straight) / 2, cut = Math.min(room, Math.min(w, d) * 0.3), shortest = 2 * kit.towerRadius + 1.5;
  let outline = rectangle(w, d), sides = 1;
  for (const chords of p.shape === 'rounded' ? [2, 1] : p.shape === 'polygon' ? [1] : [])
    if (sides === 1 && 2 * cut * Math.sin(Math.PI / 4 / chords) >= shortest) { outline = cutRectangle(w, d, cut, chords); sides = chords + 1; }
  // sides in the order front, back, right, left
  const edge = [0, 2 * sides, sides, 3 * sides];
  return { outline, kit, margin, edges: gateSides(p.gates).map((s) => edge[s]!) };
}

/** Gates of a town-wall in its local metres: centre on the wall axis, rotation facing outwards and clear width. Roads can pass straight through. */
export function townWallGates(p: TownWallParams): GateSpot[] {
  const l = layoutOf(withDefaults(p));
  return l.edges.map((i) => {
    const a = l.outline[i]!, b = l.outline[(i + 1) % l.outline.length]!, c = pointOn(a, b, edgeLength(a, b) / 2);
    return { x: Math.round(c[0] * 100) / 100, z: Math.round(c[1] * 100) / 100, rotation: edgeRotation(a, b), width: l.kit.gate.clear };
  });
}
/** Free space inside: `width` x `depth` clears towers and gatehouses along the sides; `polygon` follows the walls (cut corners included). */
export function townWallInner(p: TownWallParams): { width: number; depth: number; polygon: Vec2[] } {
  const v = withDefaults(p), l = layoutOf(v), inward = Math.max(l.kit.towerRadius + 0.6, l.kit.gate.back + 0.6, l.kit.half + 0.6, v.style === 'palisade' ? 2.6 : 0);
  return { width: v.width - 2 * (l.margin + inward), depth: v.depth - 2 * (l.margin + inward), polygon: offsetOutline(l.outline, -inward) };
}

export const townWall = defineComposer({
  id: 'town-wall', name: 'Town wall', category: 'fortress',
  description: 'Closed defensive wall around a settlement: walls, towers and gatehouses (or a palisade) with nothing inside. Use townWallGates(params) to connect the roads and townWallInner(params) for the free area.',
  tags: ['wall', 'city', 'town', 'gate', 'defense', 'rampart'],
  params,
  presets: {
    town: { description: 'Rectangular town wall with two gates', params: {} },
    city: { description: 'Large city with cut corners and four gates', params: { width: 160, depth: 140, gates: 4, shape: 'polygon', height: 7 } },
    village: { description: 'Palisade around a village', params: { width: 60, depth: 50, style: 'palisade', height: 3.4, gates: 2 } },
    oasis: { description: 'Sandstone wall with soft corners', params: { style: 'desert', shape: 'rounded', width: 100, depth: 100, gates: 3 } },
  },
  footprint: (p) => ({ width: p.width, depth: p.depth, height: p.height + 14 }),
  compose(p, ctx) {
    const v = withDefaults(p), l = layoutOf(v), wood = v.style === 'palisade';
    const towers = v.towers || towersForSpacing(l.outline, wood ? 1e6 : 26);
    const wall = buildPerimeter(l.outline, { kit: l.kit, gates: l.edges, towers: wood ? 0 : towers });
    if (wood) {
      // look-outs just inside the corners
      const inner = offsetOutline(l.outline, -3.4), step = inner.length > 4 ? 2 : 1;
      inner.forEach((c, i) => {
        if (i % step || !ctx.footprintOf('watchtower', {})) return;
        wall.nodes.push({ id: `watchtower-${i + 1}`, asset: 'watchtower', params: { style: 'wood', height: v.height + 3.4, seed: 1 }, position: [c[0], 0, c[1]], rotation: edgeRotation(l.outline[i]!, l.outline[(i + 1) % l.outline.length]!), snap: true, tags: ['tower'] });
      });
    }
    const terrain: TerrainEdit[] = [];
    if (v.level) {
      const height = ctx.ground ? ctx.ground.height(0, 0) : 0;
      l.outline.forEach((a, i) => {
        const b = l.outline[(i + 1) % l.outline.length]!, c = pointOn(a, b, edgeLength(a, b) / 2);
        terrain.push({ type: 'flatten', height, falloff: 4, area: { shape: 'rect', x: c[0], z: c[1], width: edgeLength(a, b) + 2 * l.kit.towerRadius, depth: 2 * l.kit.towerRadius + 2, rotation: edgeRotation(a, b) } });
      });
    }
    return { nodes: wall.nodes, terrain };
  },
});
