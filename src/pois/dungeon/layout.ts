import type { Rng } from '../../core/rng.js';

/** Dungeon plan on a grid of square tiles. Column 0 is -X, row 0 is -Z; the entrance stairs are in the middle of the last two rows (+Z). */
export interface DungeonRoom { index: number; x: number; z: number; w: number; h: number; /** Steps from the entrance. */ distance: number }
/** Opening on the edge between a tile and the next one along `dir`. */
export interface DungeonDoor { x: number; z: number; dir: 'x' | 'z' }
export interface DungeonLayout {
  nx: number; nz: number;
  /** 0 rock, -1 corridor, -2 entrance stairs, n > 0 = room n - 1. */
  cells: Int8Array;
  rooms: DungeonRoom[]; doors: DungeonDoor[]; entranceX: number;
}
export const TILE = 2;
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
export const cellAt = (d: Pick<DungeonLayout, 'nx' | 'nz' | 'cells'>, x: number, z: number): number => (x < 0 || z < 0 || x >= d.nx || z >= d.nz ? 0 : d.cells[z * d.nx + x]!);
const doorKey = (x: number, z: number, x2: number, z2: number): string => `${Math.min(x, x2)},${Math.min(z, z2)},${x === x2 ? 'z' : 'x'}`;

/** True when a person can walk between two neighbouring tiles. */
export function isOpen(d: DungeonLayout, x: number, z: number, x2: number, z2: number, doors = doorSet(d)): boolean {
  const a = cellAt(d, x, z), b = cellAt(d, x2, z2);
  if (!a || !b) return false;
  return a === b || (a < 0 && b < 0) || doors.has(doorKey(x, z, x2, z2));
}
export const doorSet = (d: Pick<DungeonLayout, 'doors'>): Set<string> => new Set(d.doors.map((o) => `${o.x},${o.z},${o.dir}`));

/** Walking distance in tiles from the entrance, -1 = unreachable or rock. */
export function distances(d: DungeonLayout): Int16Array {
  const out = new Int16Array(d.nx * d.nz).fill(-1), doors = doorSet(d), queue: [number, number][] = [[d.entranceX, d.nz - 1]];
  out[(d.nz - 1) * d.nx + d.entranceX] = 0;
  for (const [x, z] of queue) for (const [dx, dz] of STEPS) {
    const a = x + dx, b = z + dz;
    if (!isOpen(d, x, z, a, b, doors) || out[b * d.nx + a] !== -1) continue;
    out[b * d.nx + a] = out[z * d.nx + x]! + 1; queue.push([a, b]);
  }
  return out;
}

interface Leaf { x: number; z: number; w: number; h: number }
/** Splits the area until there are `count` parts, or none can be split. A room needs 4 tiles: 3 inside and one of rock. */
function split(nx: number, nz: number, count: number, rng: Rng): Leaf[] {
  const leaves: Leaf[] = [{ x: 0, z: 0, w: nx, h: nz }];
  while (leaves.length < count) {
    const i = leaves.map((l, k) => [l.w * l.h, k, l.w >= 8 || l.h >= 8] as const).filter((l) => l[2]).sort((a, b) => b[0] - a[0])[0]?.[1];
    if (i === undefined) break;
    const [l] = leaves.splice(i, 1) as [Leaf], alongX = l.w >= 8 && (l.h < 8 || l.w > l.h || (l.w === l.h && rng.chance(0.5))), len = alongX ? l.w : l.h;
    const cut = Math.max(4, Math.min(len - 4, Math.round(len * rng.range(0.38, 0.62))));
    leaves.push(alongX ? { ...l, w: cut } : { ...l, h: cut }, alongX ? { ...l, x: l.x + cut, w: l.w - cut } : { ...l, z: l.z + cut, h: l.h - cut });
  }
  return leaves;
}

/** Rooms by binary space partition, joined by a minimum spanning tree plus some loops, so every room is always reachable. */
export function generateDungeonLayout(nx: number, nz: number, maxRooms: number, rng: Rng): DungeonLayout {
  const area = nz - 2, cells = new Int8Array(nx * nz), rooms: DungeonRoom[] = [], ex = (nx - 1) / 2;
  for (const l of split(nx, area, maxRooms, rng)) {
    const w = Math.min(6, rng.int(Math.max(3, l.w - 3), l.w - 1)), h = Math.min(6, rng.int(Math.max(3, l.h - 3), l.h - 1));
    rooms.push({ index: rooms.length, x: l.x + rng.int(0, l.w - 1 - w), z: l.z + rng.int(0, l.h - 1 - h), w, h, distance: 0 });
  }
  for (const r of rooms) for (let z = r.z; z < r.z + r.h; z++) for (let x = r.x; x < r.x + r.w; x++) cells[z * nx + x] = r.index + 1;
  cells[(nz - 1) * nx + ex] = -2; cells[(nz - 2) * nx + ex] = -2; cells[(nz - 3) * nx + ex] ||= -1;
  const layout: DungeonLayout = { nx, nz, cells, rooms, doors: [], entranceX: ex }, doors = new Set<string>();

  /** Cheapest digging route: reuses corridors and doors, enters rooms away from their corners. */
  const dig = (from: [number, number], goal: (x: number, z: number) => boolean): void => {
    const n = nx * area, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n), start = from[1] * nx + from[0];
    dist[start] = 0;
    for (;;) {
      let at = -1; for (let i = 0; i < n; i++) if (!done[i] && dist[i]! < Infinity && (at < 0 || dist[i]! < dist[at]!)) at = i;
      if (at < 0) return;
      done[at] = 1;
      const x = at % nx, z = (at - x) / nx;
      if (goal(x, z)) {
        for (let b = at; prev[b]! >= 0; b = prev[b]!) {
          const a = prev[b]!, ax = a % nx, az = (a - ax) / nx, bx = b % nx, bz = (b - bx) / nx;
          for (const i of [a, b]) if (!cells[i]) cells[i] = -1;
          if (cells[a] !== cells[b]) { const key = doorKey(ax, az, bx, bz); if (!doors.has(key)) { doors.add(key); layout.doors.push({ x: Math.min(ax, bx), z: Math.min(az, bz), dir: ax === bx ? 'z' : 'x' }); } }
        }
        return;
      }
      for (const [dx, dz] of STEPS) {
        const a = x + dx, b = z + dz; if (a < 0 || b < 0 || a >= nx || b >= area) continue;
        const i = b * nx + a, c = cells[at]!, t = cells[i]!, room = Math.max(c, t);
        let cost = t < 0 ? 0.4 : t > 0 ? 1.2 : 1;
        if (room > 0 && c !== t && !doors.has(doorKey(x, z, a, b))) {
          const r = rooms[room - 1]!, [ix, iz] = t > 0 ? [a, b] : [x, z], corner = dx ? iz === r.z || iz === r.z + r.h - 1 : ix === r.x || ix === r.x + r.w - 1;
          const near = [-1, 1].some((s) => doors.has(dx ? doorKey(x, z + s, a, b + s) : doorKey(x + s, z, a + s, b)));
          cost += 5 + (corner ? 4 : 0) + (near ? 30 : 0);
        }
        if (dist[at]! + cost < dist[i]!) { dist[i] = dist[at]! + cost; prev[i] = at; }
      }
    }
  };
  const mid = (r: DungeonRoom): [number, number] => [r.x + Math.floor(r.w / 2), r.z + Math.floor(r.h / 2)], inside = (r: DungeonRoom) => (x: number, z: number): boolean => { const [a, b] = mid(r); return x === a && z === b; };
  const gap = (a: DungeonRoom, b: DungeonRoom): number => { const p = mid(a), q = mid(b); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]); };
  dig([ex, nz - 3], (x, z) => cells[z * nx + x]! > 0);
  const joined = [rooms[0]!], left = rooms.slice(1), used = new Set<string>();
  while (left.length) {
    const [, a, b] = joined.flatMap((p) => left.map((q) => [gap(p, q), p, q] as const)).sort((p, q) => p[0] - q[0])[0]!;
    dig(mid(a), inside(b)); used.add(`${a.index},${b.index}`).add(`${b.index},${a.index}`); joined.push(b); left.splice(left.indexOf(b), 1);
  }
  const extra = rooms.flatMap((a) => rooms.filter((b) => b.index > a.index && !used.has(`${a.index},${b.index}`)).map((b) => [gap(a, b), a, b] as const)).sort((p, q) => p[0] - q[0]);
  for (const [, a, b] of extra.slice(0, Math.floor(rooms.length / 4))) if (rng.chance(0.7)) dig(mid(a), inside(b));
  const steps = distances(layout);
  for (const r of rooms) { const [x, z] = mid(r); r.distance = steps[z * nx + x]!; }
  return layout;
}

export interface WallRun { /** Grid line start (tile corner). */ x: number; z: number; length: number; dir: 'x' | 'z' }
/** Walls merged in straight runs of up to `max` tiles, and the corners where a pillar hides the joints. */
export function dungeonWalls(d: DungeonLayout, max = 4): { runs: WallRun[]; corners: [number, number][] } {
  const doors = doorSet(d), wallX = (x: number, z: number): boolean => { // wall on the line below row z - 1, along X
    const a = cellAt(d, x, z - 1), b = cellAt(d, x, z);
    return !(a === -2 && z === d.nz) && Boolean(a || b) && !isOpen(d, x, z - 1, x, z, doors) && !doors.has(`${x},${z - 1},z`);
  };
  const wallZ = (x: number, z: number): boolean => Boolean(cellAt(d, x - 1, z) || cellAt(d, x, z)) && !isOpen(d, x - 1, z, x, z, doors);
  const runs: WallRun[] = [], corners: [number, number][] = [];
  const scan = (dir: 'x' | 'z', lines: number, len: number, has: (line: number, i: number) => boolean): void => {
    for (let line = 0; line <= lines; line++) for (let i = 0; i < len; i++) {
      if (!has(line, i)) continue;
      let n = 1; while (n < max && i + n < len && has(line, i + n)) n++;
      runs.push(dir === 'x' ? { x: i, z: line, length: n, dir } : { x: line, z: i, length: n, dir }); i += n - 1;
    }
  };
  scan('x', d.nz, d.nx, (l, i) => wallX(i, l)); scan('z', d.nx, d.nz, (l, i) => wallZ(l, i));
  for (let z = 0; z <= d.nz; z++) for (let x = 0; x <= d.nx; x++) {
    const w = x > 0 && wallX(x - 1, z), e = x < d.nx && wallX(x, z), n = z > 0 && wallZ(x, z - 1), s = z < d.nz && wallZ(x, z), count = [w, e, n, s].filter(Boolean).length;
    if (count && !(count === 2 && ((w && e) || (n && s)))) corners.push([x, z]);
  }
  return { runs, corners };
}
