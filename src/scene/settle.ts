/** Final arrangement of what a composer placed: compact groups get level ground and small things move to where they are fully seen. */
import { applyTransform, combineTransform, distanceToSegment, distanceToShape, rotate2, type Transform } from '../core/math.js';
import { getGenerator, hasGenerator, resolveGeneratorParams } from '../core/registry.js';
import type { Composition, Footprint, Pad, SceneNode, Shape2D, TerrainEdit, Vec2 } from '../core/types.js';
import type { Terrain } from '../terrain/index.js';
import { getsPad, padsOf } from './ground.js';
import { transformTerrainEdit } from './resolve.js';

/** Things whose place has a meaning of its own (joined to others, on the water, at an entrance). */
const FIXED = /^(fence-gate|dock|boat|bridge|banner|lily-pads|reeds|pond|shipwreck|tree|barricade|ruined-wall|signpost)$/;
/** Groups up to this size (metres) are one scene, for example benches around a fire: they stay together, on one level pad. */
const SCENE = 9;
const REACH = [0.6, 1.2, 1.9, 2.7, 3.5];

interface Leaf { node: SceneNode; parent: Transform; at: Transform; size: Footprint; movable: boolean; rect: Extract<Shape2D, { shape: 'rect' }> }
const rectOf = (t: Transform, f: Footprint): Leaf['rect'] => ({ shape: 'rect', x: t.position[0], z: t.position[2], width: f.width * t.scale, depth: f.depth * t.scale, rotation: t.rotation });

/** Difference between the highest and the lowest ground under a footprint: what the ground would hide of something standing there. */
export function reliefUnder(height: (x: number, z: number) => number, x: number, z: number, width: number, depth: number, rotation: number): number {
  let low = Infinity, high = -Infinity;
  for (const u of [-0.42, 0, 0.42]) for (const v of [-0.42, 0, 0.42]) {
    const [dx, dz] = rotate2(u * width, v * depth, rotation), h = height(x + dx, z + dz);
    low = Math.min(low, h); high = Math.max(high, h);
  }
  return high - low;
}

/** `world` is the frame of the composer. Returns a new composition; the input is not changed. */
export function settle(input: Composition, world: Transform, terrain: Terrain): Composition {
  const c: Composition = { nodes: structuredClone(input.nodes), terrain: [...(input.terrain ?? [])] }, leaves: Leaf[] = [], own: TerrainEdit[] = [], pads: Pad[] = [], scenes: Pad[] = [];
  const walk = (nodes: SceneNode[], parent: Transform, local: Transform, edits: readonly TerrainEdit[] | undefined): Leaf[] => {
    own.push(...(edits ?? []).map((e) => transformTerrainEdit(parent, e)));
    const here: Leaf[] = [];
    let building = false;
    for (const n of nodes) {
      const place = { position: n.position, rotation: n.rotation ?? 0, scale: n.scale ?? 1 }, at = combineTransform(parent, place);
      if (n.children) { here.push(...walk(n.children, at, combineTransform(local, place), n.terrain)); continue; }
      if (!n.asset || !hasGenerator(n.asset)) continue;
      const def = getGenerator(n.asset);
      if (def.kind === 'model' && def.followsGround === 'area') continue;
      const size = def.footprint(resolveGeneratorParams(def, n.params).values);
      if (def.kind !== 'model' || def.category === 'building' || def.category === 'fortress') building = true;
      const small = def.kind === 'model' && (def.category === 'prop' || def.category === 'nature') && !def.followsGround && !FIXED.test(def.id) && !getsPad(def, size);
      here.push({ node: n, parent, at, size, movable: small && !!n.snap && n.position[1] === 0, rect: rectOf(at, size) });
      pads.push(...padsOf(n, at, terrain));
    }
    if (parent !== world && here.length > 1 && !building) {
      // one compact scene: level ground for all of it
      const spots = here.map((l) => { const [x, z] = rotate2(l.at.position[0] - parent.position[0], l.at.position[2] - parent.position[2], -parent.rotation), r = Math.max(l.size.width, l.size.depth) * l.at.scale * 0.5; return { x, z, r: l.node.asset === 'tree' ? 0.6 : r }; });
      const x0 = Math.min(...spots.map((s) => s.x - s.r)), x1 = Math.max(...spots.map((s) => s.x + s.r)), z0 = Math.min(...spots.map((s) => s.z - s.r)), z1 = Math.max(...spots.map((s) => s.z + s.r));
      if (Math.max(x1 - x0, z1 - z0) / parent.scale <= SCENE) {
        for (const l of here) l.movable = false;
        const s = local.scale / parent.scale, [px, , pz] = applyTransform(local, [((x0 + x1) / 2) * s / local.scale, 0, ((z0 + z1) / 2) * s / local.scale]), [wx, , wz] = applyTransform(world, [px, 0, pz]);
        if (!terrain.isWater(wx, wz)) scenes.push({ x: round(px), z: round(pz), width: round((x1 - x0) / world.scale), depth: round((z1 - z0) / world.scale), rotation: local.rotation });
      }
    }
    leaves.push(...here.filter((l) => !leaves.includes(l)));
    return here;
  };
  walk(c.nodes, world, { position: [0, 0, 0], rotation: 0, scale: 1 }, c.terrain);
  if (scenes.length) { const edit: TerrainEdit = { type: 'pads', pads: scenes }; c.terrain!.push(edit); own.push(transformTerrainEdit(world, edit)); }
  if (pads.length) own.push({ type: 'pads', pads });
  const moving = leaves.filter((l) => l.movable);
  if (moving.length) arrange(moving, leaves, own, terrain);
  return c;
}
const round = (v: number): number => Math.round(v * 100) / 100 + 0;

function arrange(moving: Leaf[], all: Leaf[], edits: TerrainEdit[], terrain: Terrain): void {
  const s = terrain.voxelSize, probe = terrain.columns.overlay(edits), cache = new Map<number, number>();
  const height = (x: number, z: number): number => {
    const i = Math.floor(x / s), j = Math.floor(z / s), key = i * 1_000_003 + j;
    let h = cache.get(key);
    if (h === undefined) { const c = probe((i + 0.5) * s, (j + 0.5) * s); h = c.water > c.h ? NaN : Math.round(c.h / s) * s; cache.set(key, h); }
    return h;
  };
  const BIN = 8, bins = new Map<string, Leaf[]>(), key = (x: number, z: number): string => `${Math.floor(x / BIN)},${Math.floor(z / BIN)}`;
  const around = (l: Leaf, fn: (k: string) => void): void => { const r = Math.hypot(l.rect.width, l.rect.depth) / 2 + 2; for (let x = Math.floor((l.rect.x - r) / BIN); x <= (l.rect.x + r) / BIN; x++) for (let z = Math.floor((l.rect.z - r) / BIN); z <= (l.rect.z + r) / BIN; z++) fn(`${x},${z}`); };
  const put = (l: Leaf): void => around(l, (k) => { const b = bins.get(k); if (b) b.push(l); else bins.set(k, [l]); }), take = (l: Leaf): void => around(l, (k) => { const b = bins.get(k)!; b.splice(b.indexOf(l), 1); });
  all.forEach(put);
  const roads = edits.flatMap((e) => (e.type === 'path' ? e.points.slice(1).map((b, i): [Vec2, Vec2, number] => [e.points[i]!, b, e.width / 2]) : []));
  for (const l of moving) {
    const { width, depth } = l.rect, H = (l.size.height ?? 1) * l.at.scale, good = Math.max(0.05, H * 0.3), r = (Math.max(width, depth) / 2) * 0.9;
    const relief = (x: number, z: number): number => { const v = reliefUnder(height, x, z, width, depth, l.at.rotation); return Number.isNaN(v) ? Infinity : v; };
    const x0 = l.rect.x, z0 = l.rect.z;
    let best = relief(x0, z0), bx = x0, bz = z0;
    if (best <= good) continue;
    const near = (x: number, z: number): Leaf[] => bins.get(key(x, z)) ?? [], onRoad = (x: number, z: number): boolean => roads.some(([a, b, w]) => distanceToSegment(x, z, a, b).distance < w + r);
    const wasOnRoad = onRoad(x0, z0);
    // never in front of a door: buildings keep 1.6 m free
    const free = (x: number, z: number): boolean => terrain.inBounds(x, z) && near(x, z).every((o) => o === l || distanceToShape(o.rect, x, z) >= r * 0.85 + (o.node.asset && getGenerator(o.node.asset).category === 'building' ? 1.6 : 0.05)) && (wasOnRoad || !onRoad(x, z));
    for (const d of REACH) {
      for (let a = 0; a < 8; a++) {
        const x = x0 + Math.sin((a * Math.PI) / 4) * d, z = z0 + Math.cos((a * Math.PI) / 4) * d, v = relief(x, z);
        if (v < best - 0.05 && free(x, z)) { best = v; bx = x; bz = z; }
      }
      if (best <= good) break;
    }
    if (bx === x0 && bz === z0) continue;
    take(l); l.rect.x = bx; l.rect.z = bz; put(l);
    const [lx, lz] = rotate2(bx - l.parent.position[0], bz - l.parent.position[2], -l.parent.rotation);
    l.node.position = [round(lx / l.parent.scale), 0, round(lz / l.parent.scale)];
  }
}
