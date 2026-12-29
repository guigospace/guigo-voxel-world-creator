/** How models meet the ground: level pads under buildings and bridge ends, and the seat of trees and props on slopes. */
import { applyTransform, distanceToShape, rotate2, type Transform } from '../core/math.js';
import { getGenerator, hasGenerator, resolveGeneratorParams } from '../core/registry.js';
import type { Terrain } from '../terrain/index.js';
import type { Drape, GeneratorDefinition, Footprint, Pad, SceneNode, TerrainSampler, TextureRef } from '../core/types.js';

/** Props from this size on (tents, stalls, fields), and fires, get a pad of their own; smaller ones only sit lower on slopes. */
const PAD_FROM = 2.4;
/** Long or floating things that follow the ground or do not touch it. */
const NO_PAD = /^(dock|boat|rowboat|bridge|banner|shipwreck|lily-pads|barricade)$/;
/** Small, but only right on level ground. */
const ALWAYS_PAD = /^(campfire|fence-gate|fallen-log)$/;
/** Whether a model of this size gets its own level pad. */
export const getsPad = (def: GeneratorDefinition, f: Footprint): boolean => def.kind === 'model' && !def.followsGround
  && (def.category === 'building' || ALWAYS_PAD.test(def.id) || (def.category === 'prop' && !NO_PAD.test(def.id) && Math.min(f.width, f.depth) >= PAD_FROM));

function sizeOf(def: GeneratorDefinition, params: SceneNode['params']): Footprint | null {
  try { return def.footprint(resolveGeneratorParams(def, params).values); } catch { return null; }
}
/** Pads that a placed node needs, in world metres. */
export function padsOf(n: SceneNode, t: Transform, ground: TerrainSampler): Pad[] {
  if (!n.asset || n.children || !hasGenerator(n.asset)) return [];
  const def = getGenerator(n.asset);
  if (def.kind !== 'model') return [];
  if (n.asset === 'bridge') return bridgeEnds(n, t, def, ground);
  if (!n.snap || n.position[1] !== 0) return [];
  const f = sizeOf(def, n.params);
  if (!f || !getsPad(def, f) || ground.isWater(t.position[0], t.position[2])) return [];
  // a step of flat ground around the walls and a little more in front of the door
  const ahead = def.category === 'building' ? 1.2 : 0.3, [ox, oz] = rotate2(0, (ahead / 2) * t.scale, t.rotation);
  return [{ x: t.position[0] + ox, z: t.position[2] + oz, width: (f.width + 0.6) * t.scale, depth: (f.depth + 0.6 + ahead) * t.scale, rotation: t.rotation }];
}
/** The road reaches both ends of a bridge at the height of its deck. */
function bridgeEnds(n: SceneNode, t: Transform, def: GeneratorDefinition, ground: TerrainSampler): Pad[] {
  const f = sizeOf(def, n.params);
  if (!f) return [];
  return [1, -1].flatMap((side): Pad[] => {
    const [x, , z] = applyTransform(t, [0, 0, side * (f.depth / 2 + 0.7)]);
    // a bridge hung on purpose between cliffs or towers keeps its ground
    if (!ground.inBounds(x, z) || Math.abs(ground.height(x, z) - t.position[1]) > 4) return [];
    return [{ x, z, width: (f.width + 0.8) * t.scale, depth: 2.4 * t.scale, rotation: t.rotation, height: t.position[1] }];
  });
}

const RING = [0, 45, 90, 135, 180, 225, 270, 315];
/**
 * Height for a snapped model. Trees, rocks and props stand on the lowest ground they touch, so roots and legs never float
 * on a slope; everything else uses the ground at its centre.
 */
export function seatHeight(ground: TerrainSampler & Pick<Terrain, 'waterSurface'>, t: Transform, asset: string, category: string, size: () => Footprint | null): number {
  const [x, , z] = t.position, center = ground.height(x, z);
  if (category !== 'nature' && category !== 'prop') return center;
  const water = ground.waterSurface(x, z);
  // the hull draws a little water; docks and lilies count from its surface
  if (asset === 'boat' || asset === 'lily-pads' || asset === 'dock') return water === null ? center : Math.max(center, water - (asset === 'boat' ? 0.2 : 0));
  const f = size();
  if (!f) return center;
  const tree = asset === 'tree', reach = (v: number): number => (tree ? Math.min(1.2, Math.max(0.35, v * 0.17)) : Math.min(1.6, v * 0.42)) * t.scale, rx = reach(f.width), rz = reach(f.depth);
  let low = center;
  for (const a of RING) {
    const [dx, dz] = rotate2(Math.sin((a * Math.PI) / 180) * rx, Math.cos((a * Math.PI) / 180) * rz, t.rotation);
    if (ground.inBounds(x + dx, z + dz)) low = Math.min(low, ground.height(x + dx, z + dz));
  }
  // never more than what the model can hide
  return Math.max(low, center - (tree ? 1.6 : Math.max(0.3, Math.min(1.2, (f.height ?? 1.5) * 0.45))) * t.scale);
}

/** Smoothed ground at a point. It depends only on the point, so pieces that meet at a corner agree on its height. */
function eased(ground: TerrainSampler, x: number, z: number): number {
  let sum = ground.height(x, z) * 2;
  for (const a of RING) sum += ground.height(x + Math.sin((a * Math.PI) / 180) * 0.55, z + Math.cos((a * Math.PI) / 180) * 0.55);
  return sum / (RING.length + 2);
}
const DRAPE_STEP = 0.2, GRID = 0.1;
/** Seat and bend of a model that follows the ground. `drape` is null on even ground, where all copies share one geometry. */
export function drapeOver(ground: TerrainSampler, t: Transform, width: number): { y: number; drape: Drape | null } {
  const snap = (v: number): number => Math.round(v / GRID) * GRID, n = Math.max(1, Math.round(width / DRAPE_STEP)), step = width / n, y = snap(eased(ground, t.position[0], t.position[2])), heights: number[] = [];
  for (let i = 0; i <= n; i++) { const [dx, dz] = rotate2((i - n / 2) * step * t.scale, 0, t.rotation); heights.push(Math.round((snap(eased(ground, t.position[0] + dx, t.position[2] + dz)) - y) * 100) / 100 / t.scale + 0); }
  return heights.some((h) => h !== 0) ? { y, drape: { step, heights } } : { y, drape: null };
}

/** Surfaces made by people (or deadly): nothing grows there. */
export const BARE = /path|street|paving|flagstone|cobble|farmland|planks|floor|brick|lava|^ice$|road|tiles|river_bed/;
export const textureId = (t: TextureRef | null | undefined): string => (typeof t === 'string' ? t : (t?.id ?? ''));
const CELL = 0.25;
/** Lays a carpet (grass) on the ground, leaving out water, roads, cliffs and the level ground of buildings. Null when nothing is left. */
export function carpetOver(ground: TerrainSampler, t: Transform, width: number, depth: number, pads: readonly Pad[]): { y: number; drape: Drape } | null {
  const nx = Math.max(1, Math.round(width / CELL)), rows = Math.max(1, Math.round(depth / CELL)), y = ground.height(t.position[0], t.position[2]), heights: (number | null)[] = [], r = Math.hypot(width, depth) / 2 * t.scale;
  const near = pads.filter((p) => Math.hypot(p.x - t.position[0], p.z - t.position[2]) < r + Math.hypot(p.width, p.depth) / 2);
  let any = false;
  for (let j = 0; j < rows; j++) for (let i = 0; i < nx; i++) {
    const [dx, dz] = rotate2((i + 0.5 - nx / 2) * CELL * t.scale, (j + 0.5 - rows / 2) * CELL * t.scale, t.rotation), x = t.position[0] + dx, z = t.position[2] + dz;
    const free = ground.inBounds(x, z) && !ground.isWater(x, z) && !BARE.test(textureId(ground.texture(x, z))) && ground.slope(x, z) < 1.6 && near.every((p) => distanceToShape({ shape: 'rect', x: p.x, z: p.z, width: p.width, depth: p.depth, rotation: p.rotation ?? 0 }, x, z) > 0);
    heights.push(free ? Math.round(((ground.height(x, z) - y) / t.scale) * 100) / 100 + 0 : null);
    any ||= free;
  }
  return any ? { y, drape: { step: CELL, rows, heights } } : null;
}
