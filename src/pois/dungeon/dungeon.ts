import { defineComposer } from '../../core/registry.js';
import type { ComposeContext, SceneNode, TerrainEdit } from '../../core/types.js';
import { dungeonWalls, generateDungeonLayout, TILE, type DungeonLayout, type DungeonRoom } from './layout.js';
import { DUNGEON_STYLES } from './models.js';
import { RoomStage, type StageDoor } from './room-stage.js';
import { DUNGEON_ROOMS, FURNISH, ROOM_MIN, type DungeonRoomType } from './room-types.js';

const EDGE = 0.5, FLOOR = 0.1, r2 = (n: number): number => Math.round(n * 100) / 100 + 0;
const RANDOM: DungeonRoomType[] = ['prison', 'crypt', 'library', 'guardroom', 'shrine', 'alchemy', 'storage', 'forge', 'pool', 'traps', 'cavern'];

/** Grid for a site size: odd columns, so the entrance is exactly in the middle of the +Z side. */
export function dungeonGrid(width: number, depth: number): { nx: number; nz: number } {
  return { nx: 2 * Math.floor(((width - 2 * EDGE) / TILE - 1) / 2) + 1, nz: Math.floor((depth - 2 * EDGE) / TILE) };
}
/** Entrance = closest room, treasure = farthest; the others are drawn without repeating until the list ends. `wanted` goes first. */
export function assignRooms(d: DungeonLayout, wanted: readonly string[], rng: ComposeContext['rng']): Map<number, DungeonRoomType> {
  const byDistance = [...d.rooms].sort((a, b) => a.distance - b.distance), out = new Map<number, DungeonRoomType>([[byDistance[0]!.index, 'entrance']]);
  if (byDistance.length > 1) out.set(byDistance[byDistance.length - 1]!.index, 'treasure');
  let bag = wanted.filter((w): w is DungeonRoomType => (DUNGEON_ROOMS as readonly string[]).includes(w));
  const refill = (): void => { bag = [...bag, ...rng.shuffle([...RANDOM])]; };
  refill();
  for (const r of byDistance.slice(1, -1)) {
    const small = Math.min(r.w, r.h) * TILE - 0.6; let i = bag.findIndex((t) => (ROOM_MIN[t] ?? 0) <= small);
    if (i < 0) { refill(); i = bag.findIndex((t) => (ROOM_MIN[t] ?? 0) <= small); }
    out.set(r.index, bag.splice(i, 1)[0]!);
  }
  return out;
}
/** Doors of a room in the frame of its walls. */
export function roomDoors(d: DungeonLayout, r: DungeonRoom): StageDoor[] {
  const out: StageDoor[] = [], cx = r.x + (r.w - 1) / 2, cz = r.z + (r.h - 1) / 2, inX = (x: number): boolean => x >= r.x && x < r.x + r.w, inZ = (z: number): boolean => z >= r.z && z < r.z + r.h;
  for (const o of d.doors) {
    if (o.dir === 'z' && inX(o.x)) { if (o.z === r.z - 1) out.push({ side: 'N', u: (o.x - cx) * TILE }); if (o.z === r.z + r.h - 1) out.push({ side: 'S', u: -(o.x - cx) * TILE }); }
    if (o.dir === 'x' && inZ(o.z)) { if (o.x === r.x - 1) out.push({ side: 'W', u: -(o.z - cz) * TILE }); if (o.x === r.x + r.w - 1) out.push({ side: 'E', u: (o.z - cz) * TILE }); }
  }
  return out;
}

export const dungeonPoi = defineComposer({
  id: 'dungeon', name: 'Dungeon', category: 'poi', tags: ['dungeon', 'rooms', 'underground', 'enemy', 'loot', 'quest', 'crypt', 'prison'],
  description: 'Walkable dungeon seen from above: furnished rooms joined by corridors and doors, all reachable, entrance stairs at +Z and a treasure room at the far end. Sunk into the ground by default.',
  params: {
    width: { type: 'number', default: 34, min: 16, max: 70, description: 'Site width in metres' },
    depth: { type: 'number', default: 34, min: 16, max: 70, description: 'Site depth in metres, stairs included' },
    rooms: { type: 'int', default: 7, min: 1, max: 20, description: 'Maximum number of rooms (limited by the size)' },
    style: { type: 'enum', default: 'stone', options: DUNGEON_STYLES, description: 'Material of walls and floors' },
    roomTypes: { type: 'json', default: [], description: `Room types that must appear first, for example ["prison","library"]. Types: ${DUNGEON_ROOMS.join(', ')}` },
    wallHeight: { type: 'number', default: 2.5, min: 1.5, max: 4, description: 'Wall height in metres, rounded to 0.5' },
    sunken: { type: 'boolean', default: true, description: 'Rooms dug into the ground, open on top; false = walls standing on the ground (also used near water)' },
    danger: { type: 'number', default: 0.5, min: 0, max: 1, description: 'Amount of traps, bones and closed doors' },
  },
  presets: {
    crypt: { description: 'Burial halls', params: { style: 'crypt', roomTypes: ['crypt', 'shrine', 'crypt', 'pool'] } },
    prison: { description: 'Cells and guard rooms', params: { roomTypes: ['prison', 'guardroom', 'prison', 'storage'] } },
    cave: { description: 'Rough tunnels with crystals and an ore forge', params: { style: 'cave', roomTypes: ['cavern', 'forge', 'cavern', 'storage'] } },
    small: { description: 'Three rooms', params: { width: 20, depth: 24, rooms: 3 } },
    palace: { description: 'Large buried palace', params: { width: 50, depth: 46, rooms: 12, style: 'royal' } },
  },
  footprint: (p) => ({ width: p.width, depth: p.depth }),
  compose(p, ctx) {
    const { nx, nz } = dungeonGrid(p.width, p.depth), rng = ctx.rng, d = generateDungeonLayout(nx, nz, p.rooms, rng.fork('layout')), H = Math.round(p.wallHeight * 2) / 2, hx = p.width / 2, hz = p.depth / 2;
    let wet = false; if (ctx.ground) for (let x = -hx; x <= hx; x += 4) for (let z = -hz; z <= hz; z += 4) wet ||= ctx.ground.isWater(x, z);
    if (ctx.ground?.waterLevel != null && ctx.ground.height(0, 0) - H <= ctx.ground.waterLevel) wet = true; // would flood
    const sunken = p.sunken && !wet, style = p.style, wallH = H + 0.2;
    // tile centre in metres; the last row touches the +Z border
    const X = (x: number): number => (x - (nx - 1) / 2) * TILE, Z = (z: number): number => hz - EDGE - (nz - z - 0.5) * TILE;
    const nodes: SceneNode[] = [], floorLevel = (ctx.ground?.height(0, 0) ?? 0) - (sunken ? H : 0);
    const terrain: TerrainEdit[] = [{ type: 'flatten', area: { shape: 'rect', x: 0, z: 0, width: p.width, depth: p.depth }, falloff: 'auto' }];
    const dig = (x: number, z: number, w: number, h: number, front = 0): void => {
      const area = { shape: 'rect' as const, x: r2(x), z: r2(z + front / 2), width: r2(w + 0.7), depth: r2(h + 0.7 + front) };
      terrain.push(sunken ? { type: 'flatten', area, height: floorLevel } : { type: 'paint', area, texture: 'gravel' });
    };
    const floor = (id: string, x: number, z: number, w: number, h: number, border: boolean, ox: number, oz: number, s: number): SceneNode => ({ id, asset: 'dungeon-floor', params: { width: w, depth: h, style, border, seed: s }, position: [r2(x - ox), 0, r2(z - oz)] });

    // rooms: one group each, so they can be edited alone
    const types = assignRooms(d, Array.isArray(p.roomTypes) ? p.roomTypes.map(String) : [], rng.fork('types'));
    for (const r of d.rooms) {
      const x = X(r.x + (r.w - 1) / 2), z = Z(r.z + (r.h - 1) / 2), w = r.w * TILE, h = r.h * TILE, type = types.get(r.index)!, rr = rng.fork(`room-${r.index}`);
      const s = new RoomStage(w - 0.6, h - 0.6, roomDoors(d, r), rr, ctx, FLOOR), big = Math.min(r.w, r.h) >= 5;
      FURNISH[type](s, { danger: p.danger, pillars: () => { if (big) for (const a of [-1, 1]) for (const b of [-1, 1]) s.put('dungeon-pillar', { height: wallH, style, wide: true }, a * w * 0.24, b * h * 0.24); } });
      for (const side of ['N', 'W', 'E', 'S'] as const) { const n = Math.max(1, Math.round(s.span(side) / 4.5)); for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * s.span(side); if (!s.doors.some((o) => o.side === side && Math.abs(o.u - u) < 1.2)) s.wall('wall-torch', {}, { sides: [side], u, y: 1.5, flat: true, gap: 0 }); } }
      nodes.push({ id: `room-${r.index + 1}-${type}`, position: [r2(x), 0, r2(z)], snap: true, tags: ['room', `room:${type}`], children: [floor('floor', x, z, w, h, true, x, z, 1 + (r.index % 3)), ...s.nodes] });
      dig(x, z, w, h);
    }

    // everything else hangs from the entrance corridor tile, which is always dug
    const ox = X(d.entranceX), oz = Z(nz - 3), group = (id: string, children: SceneNode[]): void => { if (children.length) nodes.push({ id, position: [r2(ox), 0, r2(oz)], snap: true, children }); };
    const corridor: SceneNode[] = [];
    for (let z = 0; z < nz - 2; z++) for (let x = 0; x < nx; x++) {
      if (d.cells[z * nx + x] !== -1) continue;
      let n = 1; while (n < 4 && x + n < nx && d.cells[z * nx + x + n] === -1) n++;
      const cx = X(x + (n - 1) / 2); corridor.push(floor(`floor-${corridor.length + 1}`, cx, Z(z), n * TILE, TILE, false, ox, oz, 1 + ((x + z) % 3))); dig(cx, Z(z), n * TILE, TILE); x += n - 1;
    }
    const stairZ = Z(nz - 1.5); dig(ox, stairZ, TILE, 2 * TILE, 0);
    if (sunken) corridor.push({ id: 'stairs', asset: 'dungeon-stairs', params: { height: H, length: 2 * TILE, width: 1.6, style }, position: [0, 0, r2(stairZ - oz)], tags: ['entrance'] });
    else corridor.push(floor('entrance-floor', ox, stairZ, TILE, 2 * TILE, false, ox, oz, 1), { id: 'entrance-arch', asset: 'dungeon-door', params: { state: 'arch', height: wallH, style }, position: [0, 0, r2(Z(nz - 0.5) - oz - 0.1)], tags: ['entrance'] });
    group('corridors', corridor);

    const { runs, corners } = dungeonWalls(d);
    group('walls', runs.map((r, i): SceneNode => {
      const x = X(r.x - 0.5 + (r.dir === 'x' ? r.length / 2 : 0)), z = Z(r.z - 0.5 + (r.dir === 'z' ? r.length / 2 : 0));
      return { id: `wall-${i + 1}`, asset: 'dungeon-wall', params: { length: r.length * TILE, height: wallH, style, seed: 1 + (i % 4) }, position: [r2(x - ox), 0, r2(z - oz)], ...(r.dir === 'z' ? { rotation: 90 } : {}) };
    }));
    group('pillars', corners.map(([x, z], i): SceneNode => ({ id: `pillar-${i + 1}`, asset: 'dungeon-pillar', params: { height: wallH, style }, position: [r2(X(x - 0.5) - ox), 0, r2(Z(z - 0.5) - oz)] })));
    const dr = rng.fork('doors'), treasure = d.rooms.find((r) => types.get(r.index) === 'treasure');
    group('doors', d.doors.map((o, i): SceneNode => {
      const last = treasure && roomDoors({ ...d, doors: [o] }, treasure).length > 0, state = last ? 'portcullis' : dr.weighted([['arch', 3], ['open', 4], ['closed', p.danger * 3], ['broken', 0.5 + p.danger]]);
      return { id: `door-${i + 1}`, asset: 'dungeon-door', params: { state, height: wallH, style }, position: [r2(X(o.x + (o.dir === 'x' ? 0.5 : 0)) - ox), 0, r2(Z(o.z + (o.dir === 'z' ? 0.5 : 0)) - oz)], ...(o.dir === 'x' ? { rotation: 90 } : {}), tags: ['door', ...(state === 'closed' ? ['closed'] : [])] };
    }));

    // the mouth of the stairs, on the surface
    if (sunken) {
      const z = r2(hz - EDGE - 0.2);
      for (const [i, x] of [-1.75, 1.75].entries()) nodes.push({ id: `entrance-torch-${i + 1}`, asset: 'lamp-post', params: { style: 'brazier' }, position: [x, 0, z], snap: true });
    }
    return { nodes, terrain };
  },
});
