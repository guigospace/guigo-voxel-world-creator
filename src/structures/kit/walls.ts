import type { TextureRef, Vec2 } from '../../core/types.js';
import { rectWidth, SIDES, type Facade, type Side } from './facade.js';
import type { BuildingKit, Mass } from './building.js';

export interface Bay { u0: number; u1: number; center: number }
/** Splits a facade into an odd number of equal bays (about 1.6 m), so there is always a middle one for the door. */
export function bays(length: number, target = length > 88 ? 19 : 16.5): Bay[] {
  let n = 1;
  for (let k = 1; k <= 25; k += 2) if (Math.abs(length / k - target) < Math.abs(length / n - target)) n = k;
  return Array.from({ length: n }, (_, i) => ({ u0: Math.round((length * i) / n), u1: Math.round((length * (i + 1)) / n), center: (length * (i + 0.5)) / n }));
}

export interface WallOptions { ground?: TextureRef; upper?: TextureRef; inner?: TextureRef; /** Storeys using the ground texture. */ groundFloors?: number; skip?: Side[] }
/** Four walls, outer face and plain inner face, from the terrain to the top of the mass. */
export function walls(k: BuildingKit, m: Mass, o: WallOptions = {}): void {
  const s = k.style, ground = o.ground ?? s.ground, upper = o.upper ?? s.wall, inner = o.inner ?? s.inner;
  const split = Math.min(m.top, m.y + m.storey * (o.groundFloors ?? 1)), base = Math.max(0, m.y - 2);
  for (const side of SIDES) {
    if (o.skip?.includes(side)) continue;
    const f = k.facade(m, side, 'walls'), L = f.length, end = side === 'front' || side === 'back' ? 0 : 1;
    if (m.wall > 1) f.box(1, base, -m.wall, L - 1, m.top, -1, inner);
    f.box(end, base, -1, L - end, split, 0, ground);
    if (split < m.top) f.box(end, split, -1, L - end, m.top, 0, upper);
  }
}

/** Stone plinth sticking out one voxel around the base. */
export function foundation(k: BuildingKit, m: Mass, height = 4, tex: TextureRef = k.style.foundation): void {
  const r = m.rect; k.b.part('foundation');
  k.b.box([r.x0 - 1, 0, r.z0 - 1], [r.x1 + 1, height, r.z0], tex).box([r.x0 - 1, 0, r.z1], [r.x1 + 1, height, r.z1 + 1], tex)
    .box([r.x0 - 1, 0, r.z0], [r.x0, height, r.z1], tex).box([r.x1, 0, r.z0], [r.x1 + 1, height, r.z1], tex);
}

/** Horizontal moulding around the mass. */
export function band(k: BuildingKit, m: Mass, y: number, height: number, out: number, tex: TextureRef = k.style.trim, part = 'frame'): void {
  const r = m.rect; k.b.part(part);
  k.b.box([r.x0 - out, y, r.z0 - out], [r.x1 + out, y + height, r.z0], tex).box([r.x0 - out, y, r.z1], [r.x1 + out, y + height, r.z1 + out], tex)
    .box([r.x0 - out, y, r.z0], [r.x0, y + height, r.z1], tex).box([r.x1, y, r.z0], [r.x1 + out, y + height, r.z1], tex);
}

/** Corner posts, `width` voxels on each face. */
export function cornerPosts(k: BuildingKit, m: Mass, y0: number, y1: number, width = 3, tex: TextureRef = k.style.frame): void {
  const r = m.rect; k.b.part('frame');
  for (const [x, sx] of [[r.x0, 1], [r.x1, -1]] as const) for (const [z, sz] of [[r.z0, 1], [r.z1, -1]] as const) {
    const xs = [x - sx, x + sx * (width - 1)].sort((a, b) => a - b), zs = [z - sz, z + sz * (width - 1)].sort((a, b) => a - b);
    k.b.box([xs[0]!, y0, Math.min(z, z - sz)], [xs[1]!, y1, Math.max(z, z - sz)], tex).box([Math.min(x, x - sx), y0, zs[0]!], [Math.max(x, x - sx), y1, zs[1]!], tex);
  }
}

/** Alternating long and short corner stones. */
export function quoins(k: BuildingKit, m: Mass, y0: number, y1: number, tex: TextureRef = k.style.trim): void {
  const r = m.rect, rows = Math.floor((y1 - y0) / 8); k.b.part('frame');
  for (const x of [r.x0, r.x1]) for (const z of [r.z0, r.z1]) for (const [dy, a, c] of [[0, 6, 3], [4, 3, 6]] as const) {
    const sx = x === r.x0 ? 1 : -1, sz = z === r.z0 ? 1 : -1, repeat = { count: Math.max(1, rows), step: [0, 8, 0] as [number, number, number] };
    k.b.box([Math.min(x - sx, x + sx * a), y0 + dy, Math.min(z, z - sz)], [Math.max(x - sx, x + sx * a), y0 + dy + 3, Math.max(z, z - sz)], tex, { repeat })
      .box([Math.min(x, x - sx), y0 + dy, Math.min(z, z + sz * c)], [Math.max(x, x - sx), y0 + dy + 3, Math.max(z, z + sz * c)], tex, { repeat });
  }
}

/** Diagonal timber between two points of the facade. */
export function brace(f: Facade, a: Vec2, b: Vec2, tex: TextureRef, thickness = 2.2): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / len) * (thickness / 2), ny = ((b[0] - a[0]) / len) * (thickness / 2);
  f.poly([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]], 0, 1, tex);
}

/** Half-timbering of one side: posts between bays, rails and braces that avoid reserved areas. Reserve doors first. */
export function timberFrame(k: BuildingKit, m: Mass, side: Side, floors: readonly number[] = Array.from({ length: m.floors }, (_, i) => i)): void {
  const f = k.facade(m, side, 'frame'), list = bays(f.length), tex = k.style.frame, rng = k.rng.fork(`frame/${m.id}`), shape = rng.int(0, 2), sill = 9, H = m.storey;
  for (const floor of floors) {
    const y0 = m.y + floor * H, top = y0 + H;
    f.box(0, y0 - (floor ? 2 : 0), 0, f.length, y0 + 1 + (floor ? 0 : 1), 1, tex).box(0, top - 3, 0, f.length, top, 1, tex);
    list.forEach((bay, i) => {
      if (i && k.isFree(m, side, { u0: bay.u0 - 1, u1: bay.u0 + 1, y0: y0 + 2, y1: top - 4 })) f.box(bay.u0 - 1, y0, 0, bay.u0 + 1, top, 1, tex);
      if (!k.isFree(m, side, { u0: bay.u0, u1: bay.u1, y0: y0 + 2, y1: top - 4 })) return;
      const a = bay.u0 + 1, b = bay.u1 - 1, edge = i === 0 || i === list.length - 1;
      f.box(bay.u0, y0 + sill - 2, 0, bay.u1, y0 + sill, 1, tex);
      if (!edge) return;
      const inner = i === 0 ? b : a, outer = i === 0 ? a + 1 : b - 1;
      if (shape === 0) brace(f, [outer, y0 + sill + 8], [inner, y0 + sill], tex);
      else if (shape === 1) { brace(f, [a, y0 + 1], [b, y0 + sill - 1], tex, 1.8); brace(f, [b, y0 + 1], [a, y0 + sill - 1], tex, 1.8); }
      else brace(f, [outer, y0 + 1], [inner, y0 + sill - 1], tex);
    });
  }
}

/** Log cabin corners: ends of the logs crossing past the walls. */
export function logCorners(k: BuildingKit, m: Mass, y0: number, y1: number, tex: TextureRef = k.style.frame): void {
  const r = m.rect, count = Math.floor((y1 - y0) / 8); k.b.part('frame');
  const repeat = { count, step: [0, 8, 0] as [number, number, number] };
  for (const x of [r.x0, r.x1 - 2]) for (const [z0, z1] of [[r.z0 - 4, r.z0], [r.z1, r.z1 + 4]] as const) k.b.box([x, y0, z0], [x + 2, y0 + 3, z1], tex, { repeat });
  for (const z of [r.z0, r.z1 - 2]) for (const [x0, x1] of [[r.x0 - 4, r.x0], [r.x1, r.x1 + 4]] as const) k.b.box([x0, y0 + 4, z], [x1, y0 + 7, z + 2], tex, { repeat });
}

/** Dresses a whole mass according to `style.framing`. Reserve doors and signs before calling. */
export function dress(k: BuildingKit, m: Mass, o: { sides?: readonly Side[]; groundTimber?: boolean } = {}): void {
  const s = k.style, sides = o.sides ?? SIDES, all = Array.from({ length: m.floors }, (_, i) => i);
  if (s.framing === 'timber') {
    const plasterGround = JSON.stringify(s.ground) === JSON.stringify(s.wall), from = (o.groundTimber ?? plasterGround) ? 0 : 1, y0 = m.y + from * m.storey;
    if (from < m.floors) { cornerPosts(k, m, y0 - (from ? 2 : 0), m.top, 3); for (const side of sides) timberFrame(k, m, side, all.slice(from)); }
    else band(k, m, m.top - 3, 3, 1, s.frame);
  } else if (s.framing === 'quoins') {
    quoins(k, m, m.y + 3, m.top - 2);
    for (let i = 1; i < m.floors; i++) band(k, m, m.y + i * m.storey - 2, 2, 1);
    band(k, m, m.top - 2, 2, 1);
  } else if (s.framing === 'logs') logCorners(k, m, m.y + 2, m.top - 1);
  else if (s.framing === 'boards') {
    cornerPosts(k, m, m.y + 2, m.top, 3);
    for (let i = 1; i <= m.floors; i++) band(k, m, m.y + i * m.storey - 2, 2, 1, s.frame);
  }
}
export const massWidth = (m: Mass): number => rectWidth(m.rect);
