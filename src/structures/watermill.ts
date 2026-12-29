import { conditionParam, defineBuilding, doorParam, even, litParam, metresParam, styleParam } from './kit/define.js';
import { roofChimney } from './kit/extras.js';
import { sack } from './kit/props.js';
import { dormers, rafters, roof } from './kit/roofs.js';
import { layoutRooms } from './kit/rooms.js';
import { dress, foundation, walls } from './kit/walls.js';
import { windowsAround } from './kit/windows.js';
import type { BuildingKit } from './kit/building.js';
import { startKit } from './shared/start.js';

/** Paddle wheel turning around the x axis, `w` voxels wide. */
function wheel(k: BuildingKit, x: number, y: number, z: number, r: number, w: number): void {
  const b = k.b.part('wheel'), wood = 'dark_oak_beam', n = 16;
  b.motion({ kind: 'spin', axis: 'x', center: [0, y + 0.5, z + 0.5], speed: 24 });
  for (const x0 of [x, x + w - 2]) {
    b.cylinder([x0, y, z], 2, r, 'dark_oak_planks', { axis: 'x', hollow: 3 }).cylinder([x0, y, z], 2, 4, wood, { axis: 'x' });
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4, dy = Math.round((r - 2) * Math.cos(a)), dz = Math.round((r - 2) * Math.sin(a)); b.line([x0, y - dy, z - dz], [x0, y + dy, z + dz], 0.9, 0.9, wood).line([x0 + 1, y - dy, z - dz], [x0 + 1, y + dy, z + dz], 0.9, 0.9, wood); }
  }
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * 2 * Math.PI) / n, c = Math.cos(a), s = Math.sin(a), p = (l: number, t: number): [number, number] => [z + 0.5 + l * s + t * c, y + 0.5 + l * c - t * s];
    b.extrude('x', [p(r - 5, -0.8), p(r + 2.5, -0.8), p(r + 2.5, 0.8), p(r - 5, 0.8)], x + 1, x + w - 1, 'oak_planks');
  }
  b.cylinder([x - 14, y, z], w + 18, 2, 'oak_bark', { axis: 'x' });
}

export const watermill = defineBuilding({
  id: 'watermill', name: 'Watermill',
  description: 'Mill house with a big paddle wheel in a stone water channel on its right side, fed by a wooden flume. Place that side on a river bank, or use it as is: the channel has its own water.',
  tags: ['mill', 'river', 'water', 'flour', 'village', 'landmark'],
  params: {
    width: metresParam(8, 7, 11, 'House width without the wheel, metres'), depth: metresParam(8, 7, 11, 'Wall to wall front to back, metres'), floors: { type: 'int', default: 2, min: 1, max: 3, description: 'Storeys of 2.8 m' },
    style: styleParam('timber'), channel: { type: 'boolean', default: true, description: 'Stone channel with water and flume; turn off when the wheel stands in a real river' }, condition: conditionParam, door: doorParam, lit: litParam,
  },
  presets: {
    village: { description: 'Half-timbered mill on stone', params: {} },
    stone: { description: 'Stone mill', params: { style: 'stone', width: 9 } },
    river: { description: 'Without channel, for a river bank', params: { channel: false, style: 'log' } },
    ruined: { description: 'Forgotten mill', params: { condition: 'ruined', style: 'stone' } },
  },
  footprint: (p) => ({ width: p.width + 7.4, depth: p.depth + 2.2, height: p.floors * 2.8 + 1 + p.depth * 0.65 }),
  build(p, ctx) {
    const k = startKit('Watermill', ctx, p, { ground: 'cobblestone', ...(p.style === 'log' ? { framing: 'boards' as const } : {}) }), w = even(p.width), d = even(p.depth), x0 = -Math.round((w + 60) / 2), z0 = -d / 2 - 4;
    const m = k.mass({ rect: { x0, x1: x0 + w, z0, z1: z0 + d }, floors: p.floors }), x = m.rect.x1, z = Math.round(z0 + d / 2), r = 27, y = 29;
    foundation(k, m, 6); walls(k, m);
    k.reserve(m, 'right', { u0: d / 2 - 32, u1: d / 2 + 32, y0: 0, y1: 62 });
    layoutRooms(k, m, { types: [['workshop', 'storage', 'storage'], ['bedroom', 'living-room', 'storage'], ['storage']], mainOn: 'left', door: { open: p.door === 'open', hood: true, lantern: true } });
    const info = roof(k, m, { ridge: 'x', finials: k.style.id === 'nordic' });
    if (k.style.pitch > 0.75) dormers(k, m, info, 'front', 1);
    roofChimney(k, m, 0.2, 0.35);
    wheel(k, x + 11, y, z, r, 13);
    // outer bearing pier and channel
    const b = k.b.part('details'), stone = 'mossy_cobblestone';
    b.box([x + 28, 0, z - 5], [x + 34, y - 2, z + 6], stone).box([x + 27, y - 4, z - 6], [x + 35, y - 2, z + 7], k.style.foundation);
    if (p.channel) {
      const a = m.rect.z0 - 3, c = m.rect.z1 + 8;
      b.box([x + 1, 0, a], [x + 34, 1, c], stone).box([x + 5, 1, a], [x + 30, 4, c], 'water').box([x + 1, 1, a], [x + 5, 7, c], stone).box([x + 30, 1, a], [x + 34, 7, c], stone).box([x + 28, 1, z - 5], [x + 34, y - 4, z + 6], stone);
      // flume bringing water from the back over the wheel
      const fy = y + r + 4;
      b.box([x + 12, fy, a], [x + 23, fy + 1, z + 2], 'oak_planks').box([x + 12, fy + 1, a], [x + 13, fy + 5, z + 2], 'oak_boards').box([x + 22, fy + 1, a], [x + 23, fy + 5, z + 2], 'oak_boards').box([x + 13, fy + 1, a], [x + 22, fy + 3, z + 3], 'water');
      for (const q of [a + 2, z - r - 7]) for (const dx of [11, 22]) b.box([x + dx, 1, q], [x + dx + 2, fy, q + 2], 'oak_beam');
      if (p.condition === 'new') b.box([x + 14, 4, z + r + 1], [x + 21, 6, z + r + 6], '#DDF1FA', { mode: 'fill' });
    }
    sack(k, x0 + w - 10, 0, m.rect.z1 + 6); sack(k, x0 + w - 16, 0, m.rect.z1 + 5);
    k.b.anchor('wheel', 'interact', [x + 17, 0, m.rect.z1 + 10], 180);
    rafters(k, m, info); dress(k, m); windowsAround(k, m);
    return k;
  },
});
