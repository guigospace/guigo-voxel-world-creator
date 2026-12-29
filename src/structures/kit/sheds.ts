import type { TextureRef } from '../../core/types.js';
import { rectDepth, rectWidth, type Side } from './facade.js';
import type { BuildingKit, Mass } from './building.js';
import { brace } from './walls.js';

/** Posts, top beams and knee braces for a mass without walls (forge, cart shed). Add `roof` afterwards. `skip` = sides leaning on another building. */
export function openShed(k: BuildingKit, m: Mass, o: { skip?: readonly Side[]; spacing?: number; ground?: TextureRef; tex?: TextureRef } = {}): void {
  const tex = o.tex ?? k.style.frame, r = m.rect, spacing = o.spacing ?? 28;
  k.b.part('foundation').box([r.x0, 0, r.z0], [r.x1, m.y, r.z1], o.ground ?? 'floor_slabs');
  for (const side of ['front', 'back', 'left', 'right'] as const) {
    if (o.skip?.includes(side)) continue;
    const f = k.facade(m, side, 'frame'), L = side === 'front' || side === 'back' ? rectWidth(r) : rectDepth(r), n = Math.max(1, Math.round((L - 3) / spacing));
    f.box(0, m.top - 3, -3, L, m.top, 0, tex);
    for (let i = 0; i <= n; i++) {
      const u = Math.round((i * (L - 3)) / n);
      f.box(u, m.y, -3, u + 3, m.top - 3, 0, tex);
      if (i < n) brace(f.offset(-1), [u + 3, m.top - 10], [u + 9, m.top - 3], tex);
      if (i > 0) brace(f.offset(-1), [u, m.top - 10], [u - 6, m.top - 3], tex);
    }
  }
}
/** Stone forge with embers, hood and chimney. (x, z) = centre; it burns towards +Z. */
export function forgeHearth(k: BuildingKit, x: number, z: number, y: number, top: number, tex: TextureRef = k.style.chimney): void {
  const b = k.b.part('chimney');
  b.box([x - 9, y, z - 7], [x + 9, y + 8, z + 7], tex).box([x - 7, y + 7, z - 5], [x + 7, y + 9, z + 5], 'dark_stone').box([x - 6, y + 8, z - 4], [x + 6, y + 9, z + 4], 'ember').box([x - 2, y + 9, z - 2], [x + 2, y + 11, z + 1], 'fire');
  b.box([x - 9, y + 8, z - 7], [x + 9, y + 20, z - 4], tex);
  for (const dx of [-9, 6]) b.box([x + dx, y + 8, z - 4], [x + dx + 3, y + 18, z - 1], tex);
  for (let i = 0; i < 4; i++) b.box([x - 9 + i, y + 18 + i * 2, z - 7], [x + 9 - i, y + 20 + i * 2, z + 5 - i * 2], tex);
  b.box([x - 5, y + 26, z - 7], [x + 5, top, z + 1], tex).box([x - 6, top - 3, z - 8], [x + 6, top - 1, z + 2], tex).box([x - 3, top - 1, z - 5], [x + 3, top, z - 1], '#1C1A1A');
  k.b.anchor('forge', 'work', [x, y, z + 12], 180); k.b.anchor('forge-light', 'light', [x, y + 12, z + 2]); k.b.anchor('smoke', 'smoke', [x, top + 1, z - 3]);
}
