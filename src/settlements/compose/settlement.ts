import type { Composition, SceneNode, TerrainEdit, TextureRef, Vec2 } from '../../core/types.js';
import { dist, insetPolygon, round, segmentObb, type Street } from '../layout/index.js';
import { DoorFinder, pieceOf } from './accept.js';
import { placeFields, plantTrees } from './greenery.js';
import { Groups } from './groups.js';
import { placeHousing } from './housing.js';
import { blockedBy, levelGround } from './leveling.js';
import { Palette } from './palette.js';
import type { PlacedBuilding } from './publics.js';
import { chooseSite, landArea } from './site.js';
import type { ComposeContext, SettlementSpec } from './spec.js';
import { furnishBuildings } from '../../structures/furnish.js';
import { furnishStreets } from './street-props.js';
import { districtGround, lookOf, streetTextures } from './style.js';
import { furnishWaterfront, planWaterfront, QUAY_WIDTH, quayRoad, waterEdits } from './waterfront.js';
import { furnishYards, yardProps } from './yards.js';

const TITLES: Record<string, string> = { market: 'Market', centre: 'Centre', residential: 'Residential', craft: 'Craft', noble: 'Noble', poor: 'Poor', docks: 'Docks', religious: 'Religious' };

/** Shared pipeline of every settlement: streets, public buildings, houses, yards, props, walls and water. */
export function composeSettlement(spec: SettlementSpec, ctx: ComposeContext): Composition {
  const { rng } = ctx, water = planWaterfront(spec, ctx), area = landArea(spec, water), nodes: SceneNode[] = [], terrain: TerrainEdit[] = [];
  const blocked = blockedBy(ctx.ground), textures = streetTextures(spec), look = lookOf(spec.style);

  // 1. streets, walls, districts and the required buildings
  const { net, crossings, districts, land, walls, buildings } = chooseSite(spec, ctx, water, area, blocked);

  // 2. houses in what is left of the streets
  const palette = new Palette(ctx, spec, rng.fork('palette'));
  buildings.push(...placeHousing(spec, land, palette, rng.fork('housing')));

  // the way to every door stays free
  const doors = new DoorFinder();
  for (const { lot, piece } of buildings) {
    // local +X of the building, seen from above
    const a = (lot.rotation * Math.PI) / 180, k = doors.offset(piece), move = (p: Vec2): Vec2 => [round(p[0] + Math.cos(a) * k), round(p[1] - Math.sin(a) * k)];
    lot.door = move(lot.door); lot.access = move(lot.access);
    land.occupancy.add({ ...segmentObb(lot.door, lot.access, 1.5), depth: dist(lot.door, lot.access) }, 'door');
  }

  // 3. ground: platform, streets, squares
  const level = levelGround(net, ctx.ground, Boolean(walls));
  if (spec.style === 'desert') terrain.push({ type: 'paint', area: { shape: 'polygon', points: net.boundary }, texture: 'sand', falloff: 3 });
  terrain.push(...level.edits);
  for (const q of net.squares) terrain.push({ type: 'flatten', area: { shape: 'polygon', points: q.polygon }, falloff: 'auto' });
  terrain.push( ...(water ? waterEdits(water) : []));
  const curb = spec.kind === 'village' ? 0 : 1;
  if (curb) for (const s of net.streets) if (s.kind !== 'lane') terrain.push(road(s, s.width + curb * 2, textures.curb));
  for (const kind of ['lane', 'street', 'main'] as const) for (const s of net.streets) if (s.kind === kind) terrain.push(road(s, s.width, s.id === 'quay' ? textures.curb : textures[kind]));
  if (walls) terrain.push(...walls.roads.map((r) => (r.type === 'path' ? { ...r, points: r.points.map((p): Vec2 => [round(p[0] + area.x), round(p[1] + area.z)]) } : r)));
  if (walls && water) terrain.push({ type: 'path', points: quayRoad(water), width: QUAY_WIDTH, texture: textures.curb });
  for (const q of net.squares) if (q.ringed) terrain.push({ type: 'paint', area: { shape: 'polygon', points: q.polygon }, texture: textures.square });

  // 4. one group per block (or per stretch of street), so whole pieces can be moved
  const groups = new Groups(), blockOf = new Map(net.blocks.map((b) => [b.id, b]));
  const groupOf = (b: PlacedBuilding): string => {
    const block = b.lot.block ? blockOf.get(b.lot.block) : undefined, d = block ? districts.at(...block.center) : b.lot.district;
    const id = block?.id ?? `${b.lot.frontage}-${Math.floor(b.lot.along / 45) + 1}`;
    groups.open(id, block ? `${TITLES[d]} ${id.replace('-', ' ')}` : `${b.lot.street.replace(/-/g, ' ')}, ${TITLES[d]!.toLowerCase()} side`, block?.center ?? [b.lot.x, b.lot.z], [`district:${d}`]);
    return id;
  };
  const built = new Set(buildings.map((b) => b.lot.block));
  for (const b of net.blocks) {
    const d = districts.at(...b.center), ground = districtGround(spec, d), polygon = insetPolygon(b.polygon, curb);
    groups.open(b.id, `${TITLES[d]} ${b.id.replace('-', ' ')}`, b.center, [`district:${d}`]);
    if (ground && polygon.length > 2 && built.has(b.id) && !(ctx.ground && polygon.some((p) => ctx.ground!.isWater(...p)))) groups.edit(b.id, { type: 'paint', area: { shape: 'polygon', points: polygon }, texture: ground });
  }
  for (const b of buildings) {
    const group = groupOf(b);
    b.id = b.id || groups.nextId(b.label);
    groups.place(group, b.id, b.piece, b.lot.building.x, b.lot.building.z, { rotation: b.lot.rotation, tags: [`role:${b.role}`, `district:${b.lot.district}`, `street:${b.lot.street}`] });
  }

  // 5. details, from the most to the least constrained
  const props = yardProps(ctx, spec), streetGroup = (s: Street): string => { const id = `street-${s.id.replace(/^street-/, '')}`, mid = s.points[s.points.length >> 1]!; groups.open(id, `Street furniture of ${s.id.replace(/-/g, ' ')}`, mid, ['role:street-furniture']); return id; };
  if (water) furnishWaterfront(spec, water, land, groups, ctx, rng.fork('water'));
  furnishStreets(spec, land, groups, streetGroup, ctx, rng.fork('street-props'));
  furnishYards(spec, buildings, land, groups, groupOf, props, rng.fork('yards'));
  placeFields(spec, land, groups, ctx, blocked, level.terraces, rng.fork('fields'));
  groups.open('greenery', 'Trees outside the blocks', [0, 0], ['role:nature']);
  plantTrees(spec, land, groups, props, blocked, (x, z) => land.blockAt([x, z]) ?? 'greenery', rng.fork('trees'));

  // 6. single pieces: squares, bridges and walls
  net.squares.forEach((q, i) => {
    const busy = spec.kind === 'village' ? 0.25 : 0.55 + spec.wealth * 0.3, stalls = Math.round((q.size * q.size) / 45 * busy);
    const piece = pieceOf(ctx, 'plaza', { size: q.size, shape: q.shape, center: spec.squareCenter, stalls, species: look.trees[0], paving: textures.square, border: textures.curb, trees: spec.style !== 'desert' || q.size > 22 }, rng.fork('plaza').childSeed() % 1000);
    if (piece) nodes.push({ id: i ? `plaza-${i + 1}` : 'plaza', name: 'Main square', asset: 'plaza', params: { ...piece.params, ...(typeof textures.square === 'string' ? {} : { paving: { ...textures.square } }), ...(typeof textures.curb === 'string' ? {} : { border: { ...textures.curb } }) }, position: [q.center[0], 0, q.center[1]], ...(q.rotation ? { rotation: round(q.rotation) } : {}), tags: ['district:market', 'role:public'], snap: true });
  });
  const wet = (a: Vec2, b: Vec2): boolean => [0.3, 0.5, 0.7].some((t) => ctx.ground?.isWater(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t));
  crossings.filter((c) => wet(c.from, c.to)).forEach((c, i) => {
    const length = Math.ceil(dist(c.from, c.to)) + 2, piece = pieceOf(ctx, 'bridge', { length, width: c.width }, 1), heading = (Math.atan2(c.to[0] - c.from[0], c.to[1] - c.from[1]) * 180) / Math.PI;
    if (piece && ctx.ground) nodes.push({ id: `bridge-${i + 1}`, asset: 'bridge', params: piece.params, position: [round((c.from[0] + c.to[0]) / 2), round(Math.min(ctx.ground.height(...c.from), ctx.ground.height(...c.to))), round((c.from[1] + c.to[1]) / 2)], rotation: round((heading + (piece.size.depth >= piece.size.width ? 0 : 90) + 360) % 360), tags: ['role:street'] });
  });
  if (walls) nodes.push({ id: 'walls', name: 'Town wall', asset: walls.piece.asset, params: walls.piece.params, position: [area.x, 0, area.z], tags: ['role:defense'], snap: true });
  const wealth = spec.wealth < 0.3 ? 'poor' : spec.wealth > 0.75 ? 'rich' : 'common';
  return { nodes: furnishBuildings([...groups.nodes(), ...nodes], { interiors: spec.interiors ?? 'auto', wealth }), terrain };
}
const road = (s: Street, width: number, texture: TextureRef): TerrainEdit => ({ type: 'path', points: s.points, width: round(width), texture });
