import { rotate2 } from '../../core/math.js';
import { door } from './doors.js';
import { floors, partition, stairs, type FloorOptions } from './floors.js';
import { SIDE_ROTATION, SIDES, rectDepth, rectWidth, type Rect, type Side } from './facade.js';
import { bays } from './walls.js';
import { VOXEL, type BuildingKit, type Mass } from './building.js';

/** Area of a room that must stay without furniture: centre and size in metres, in the room's own axes. */
export interface BlockedRect { x: number; z: number; width: number; depth: number }
/**
 * Free rectangle inside a building, ready for the composer `room`.
 * `x, y, z` is the centre on the floor in building metres. `rotation` turns the room so that its +Z side is the one with the door.
 * `width` runs along the door wall and `depth` away from it (so they are swapped in building axes when rotation is 90 or 270).
 */
export interface InteriorRoom { name: string; type: string; x: number; y: number; z: number; width: number; depth: number; height: number; rotation: number; blocked: BlockedRect[];
  /** Door position along its wall, metres from the middle. */
  doorX: number;
  /** Windows seen from inside, facing away from the door: `at` = metres from the middle of that wall. */
  windows: RoomWindow[];
}
export interface RoomWindow { side: Side; at: number; width: number; sill: number; top: number }

export interface RoomSpec { name: string; type: string; area: Rect; floor?: number; door: Side; /** Voxels. */ height?: number; blocked?: Rect[]; /** Voxel (x or z) of the door centre; default the middle of its side. */ doorAt?: number }
const round = (v: number): number => Math.round(v * 100) / 100, metres = (v: number): number => round(v * VOXEL);

/** Registers a room. Call after `stairs`: stair openings and landings become blocked areas. */
export function addRoom(k: BuildingKit, m: Mass, s: RoomSpec): InteriorRoom {
  const y = m.y + (s.floor ?? 0) * m.storey, a = s.area, cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2, rotation = SIDE_ROTATION[s.door], swap = rotation % 180 !== 0;
  const wells = k.wells.filter((w) => y >= w.from && y <= w.to).map((w) => ({ x0: w.area.x0 - 1, z0: w.area.z0 - 1, x1: w.area.x1 + 1, z1: w.area.z1 + 1 })), blocked: BlockedRect[] = [];
  for (const r of [...wells, ...(s.blocked ?? [])]) {
    const x0 = Math.max(a.x0, r.x0), x1 = Math.min(a.x1, r.x1), z0 = Math.max(a.z0, r.z0), z1 = Math.min(a.z1, r.z1);
    if (x1 <= x0 || z1 <= z0) continue;
    const [x, z] = rotate2((x0 + x1) / 2 - cx, (z0 + z1) / 2 - cz, -rotation), w = x1 - x0, d = z1 - z0;
    blocked.push({ x: metres(x), z: metres(z), width: metres(swap ? d : w), depth: metres(swap ? w : d) });
  }
  const w = a.x1 - a.x0, d = a.z1 - a.z0;
  const room: InteriorRoom = {
    name: s.name, type: s.type, x: metres(cx), y: metres(y), z: metres(cz), width: metres(swap ? d : w), depth: metres(swap ? w : d),
    height: metres(s.height ?? m.storey - 4), rotation, blocked, doorX: 0, windows: [],
  };
  if (s.doorAt !== undefined) room.doorX = metres(swap ? rotate2(0, s.doorAt - cz, -rotation)[0] : rotate2(s.doorAt - cx, 0, -rotation)[0]);
  k.rooms.push(room);
  return room;
}

/** Assigns the openings drawn so far to the rooms behind them. Called by `interiorRooms`. */
export function linkWindows(k: BuildingKit): InteriorRoom[] {
  for (const r of k.rooms) {
    const swap = r.rotation % 180 !== 0, w = (swap ? r.depth : r.width) / 2, d = (swap ? r.width : r.depth) / 2;
    r.windows = k.openings.flatMap((o): RoomWindow[] => {
      const x = ((o.area.x0 + o.area.x1) / 2) * VOXEL - r.x, z = ((o.area.z0 + o.area.z1) / 2) * VOXEL - r.z, sill = o.y0 * VOXEL - r.y, alongX = o.side === 'front' || o.side === 'back';
      const near = alongX ? Math.abs(Math.abs(z) - d) < 0.35 && Math.abs(x) < w && z > 0 === (o.side === 'front') : Math.abs(Math.abs(x) - w) < 0.35 && Math.abs(z) < d && x > 0 === (o.side === 'right');
      if (!near || sill < -0.05 || sill > r.height) return [];
      const [lx, lz] = rotate2(x, z, -r.rotation), side = SIDES[(SIDES.indexOf(o.side) - r.rotation / 90 + 4) % 4]!;
      return [{ side, at: round(side === 'front' || side === 'back' ? lx : lz), width: round((alongX ? o.area.x1 - o.area.x0 : o.area.z1 - o.area.z0) * VOXEL), sill: round(sill), top: round(o.y1 * VOXEL - r.y) }];
    });
  }
  return k.rooms;
}

export interface LayoutOptions extends FloorOptions {
  /** Room types per storey: [main room, second, third]. Missing storeys use the last entry. */
  types: readonly (readonly string[])[];
  /** Storeys split in two or three rooms when wide enough, default true. */
  split?: boolean;
  /** Side of the bigger room; default random. */
  mainOn?: 'left' | 'right';
  door?: Parameters<typeof door>[3] | false;
  /** Connect the storeys with stairs, default true. */
  stairs?: boolean;
  /** Front wing made with `splitPlan(...).wing`: the main room grows into it and gets the front door. */
  wing?: Mass;
}
export interface Layout { doorU: number; mainOn: 'left' | 'right'; split: number | null; main: Rect; second: Rect | null }

export interface SplitPlan {
  /** First voxel (x) of the partition, null for a single room. */
  at: number | null;
  /** Centre of the front door along the front facade. */
  doorU: number;
  main: Rect; second: Rect | null;
}
/** Decides where the partition goes, on the bay grid of the front facade so posts, windows and doors line up. */
export function splitPlan(m: Mass, mainOn: 'left' | 'right', split = true): SplitPlan {
  const I = m.inner, W = rectWidth(m.rect), list = bays(W), n = list.length;
  if (!split || n < 5 || W < 76) return { at: null, doorU: W / 2, main: I, second: null };
  const size = n === 5 ? 3 : n === 7 ? (W >= 110 ? 3 : 5) : 5, left = mainOn === 'left', at = m.rect.x0 + (left ? list[size]!.u0 : list[n - size]!.u0) - 1;
  const a = { ...I, x1: at }, b = { ...I, x0: at + 2 };
  return { at, doorU: list[left ? (size - 1) / 2 : n - 1 - (size - 1) / 2]!.center, main: left ? a : b, second: left ? b : a };
}
/** Removes the wall between a mass and a wing touching its front, on every storey. */
export function joinWing(k: BuildingKit, m: Mass, wing: Mass): void {
  const { x0, x1 } = wing.inner, z0 = m.inner.z1, z1 = m.rect.z1;
  for (let i = 0; i < Math.min(m.floors, wing.floors); i++) {
    const y = m.y + i * m.storey;
    k.b.part('hollow').carve([x0, y, z0], [x1, y + m.storey - 4, z1]);
    k.b.part('floors').box([x0, y - 1, z0], [x1, y, z1], k.style.floor);
  }
}

/**
 * Complete interior of a house-like mass: slabs, partitions with doorways, stacked stairs, front door and rooms.
 * The front door is in the middle of the main room.
 */
export function layoutRooms(k: BuildingKit, m: Mass, o: LayoutOptions): Layout {
  const I = m.inner, mainOn = o.mainOn ?? k.rng.fork(`layout/${m.id}`).pick(['left', 'right'] as const), { at, main: base, second, doorU } = splitPlan(m, mainOn, o.split);
  const main = o.wing ? { ...base, z1: o.wing.inner.z1 } : base, inward: Side = mainOn;
  floors(k, m, o);
  if (o.wing) { floors(k, o.wing, o); joinWing(k, m, o.wing); }
  if (m.floors > 1 && (o.stairs ?? true)) stairs(k, m, { side: mainOn, reverse: mainOn === 'left' });
  const host = o.wing ?? m;
  if (o.door !== false) door(k, host, 'front', { ...(o.wing ? {} : { u: doorU }), ...o.door });
  const leafX = Math.round(o.wing ? (host.rect.x0 + host.rect.x1) / 2 : m.rect.x0 + doorU), leaf: Rect = { x0: leafX - 8, x1: leafX - 6, z0: main.z1 - 12, z1: main.z1 };
  const deep = second !== null && rectDepth(m.rect) >= 92, zCut = Math.round((I.z0 + I.z1) / 2) - 1, middle = (r: Rect): number => Math.round((r.z0 + r.z1) / 2);
  // space in front of the partition doorways, and where the stairs arrive
  const way = (z: number): Rect => ({ x0: at! - 9, x1: at! + 11, z0: z - 6, z1: z + 6 }), ways = second && at !== null ? [way(middle(deep ? { ...second, z1: zCut } : second)), ...(deep ? [way(middle({ ...second, z0: zCut + 2 }))] : [])] : [];
  const arrival = mainOn === 'left' ? I.x0 + 17 : I.x1 - 17;
  for (let i = 0; i < m.floors; i++) {
    const y = m.y + i * m.storey, h = m.storey - 2, t = o.types[Math.min(i, o.types.length - 1)]!, name = i ? `floor-${i + 1}` : 'ground';
    addRoom(k, m, { name: `${name}-main`, type: t[0]!, area: main, floor: i, door: i ? 'back' : 'front', ...(i ? { doorAt: arrival } : {}), blocked: [...(i || o.door === false ? [] : [leaf]), ...ways] });
    if (!second || at === null) continue;
    const back = deep ? { ...second, z1: zCut } : second, front = { ...second, z0: zCut + 2 };
    partition(k, I, 'z', at, y, h, middle(back));
    if (deep) { partition(k, second, 'x', zCut, y, h, null); partitionDoor(k, at, middle(front), y); }
    addRoom(k, m, { name: `${name}-second`, type: t[1] ?? t[0]!, area: deep ? front : back, floor: i, door: inward });
    if (deep) addRoom(k, m, { name: `${name}-third`, type: t[2] ?? t[1] ?? t[0]!, area: back, floor: i, door: inward });
  }
  return { doorU, mainOn, split: at, main, second };
}
/** Extra doorway in a partition along z. */
function partitionDoor(k: BuildingKit, at: number, z: number, y: number): void {
  k.b.part('partitions').box([at, y, z - 7], [at + 2, y + 23, z + 7], k.style.frame).carve([at - 1, y, z - 5], [at + 3, y + 21, z + 6]);
}
