import type { TextureRef, Vec2 } from '../core/types.js';
import { conditionParam, defineBuilding, doorParam, litParam } from './kit/define.js';
import { door } from './kit/doors.js';
import { sack } from './kit/props.js';
import { roundFloor, roundTower, spiralStairs } from './kit/round.js';
import { addRoom } from './kit/rooms.js';
import type { Facade } from './kit/facade.js';
import type { BuildingKit } from './kit/building.js';
import type { Style } from './kit/style.js';
import { windowAt } from './kit/windows.js';
import { startKit } from './shared/start.js';

const LOOKS: Record<string, Partial<Style>> = {
  plaster: { ground: 'stone_bricks', wall: 'plaster_white', frame: 'dark_oak_beam', trim: 'dark_oak_beam', roof: 'wood_shingles' },
  stone: { ground: 'cobblestone', wall: 'cobblestone', frame: 'oak_beam', trim: 'castle_stone', roof: 'slate_roof' },
  wood: { ground: 'red_brick', wall: { id: 'wood_shingles', shade: 1.1 }, frame: '#E9E1CF', trim: '#E9E1CF', roof: 'dark_oak_planks' },
  brick: { ground: 'red_brick', wall: 'red_brick', frame: '#E9E1CF', trim: '#E9E1CF', roof: 'thatch' },
};

/** Four lattice sails with cloth, turned by `angle` degrees, on a plane in front of the cap. */
function sails(k: BuildingKit, f: Facade, u: number, y: number, length: number, angle: number, cloth: TextureRef, torn: boolean): void {
  k.b.part('sails'); const wood: TextureRef = 'dark_oak_beam', r = k.rng.fork('sails');
  for (let i = 0; i < 4; i++) {
    const a = ((angle + i * 90) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), at = (along: number, side: number): Vec2 => [u + 0.5 + along * s + side * c, y + 0.5 + along * c - side * s];
    const quad = (l0: number, l1: number, s0: number, s1: number): Vec2[] => [at(l0, s0), at(l1, s0), at(l1, s1), at(l0, s1)];
    if (!torn || r.chance(0.6)) f.poly(quad(14, torn ? length * r.range(0.4, 0.9) : length - 2, 0, 11), 0, 1, cloth);
    f.poly(quad(-3, length, -1.3, 1.3), 1, 3, wood);
    for (let l = 13; l <= length; l += 8) f.poly(quad(l, l + 1.4, 0, 12), 1, 2, wood);
    f.poly(quad(13, length, 11, 12.4), 1, 2, wood).poly(quad(13, length, 5.2, 6.4), 1, 2, wood);
  }
  f.disc(u, y, 4, 0, 4, 'dark_iron').disc(u, y, 2, 4, 6, 'bronze');
}

export const windmill = defineBuilding({
  id: 'windmill', name: 'Windmill',
  description: 'Round tapered mill with four big sails, a turning cap, wooden gallery and spiral stairs up to the machinery floor. Landmark for farmland, hills and villages.',
  tags: ['mill', 'farm', 'landmark', 'flour', 'tower', 'wind'],
  params: {
    height: { type: 'number', default: 10, min: 8.5, max: 14, description: 'Height of the tower without cap, metres' },
    look: { type: 'enum', default: 'plaster', options: ['plaster', 'stone', 'wood', 'brick'], description: 'Tower materials' },
    sailAngle: { type: 'number', default: 20, min: 0, max: 90, description: 'Position of the sails in degrees; 0 is an upright cross, 45 an X' },
    gallery: { type: 'boolean', default: true, description: 'Wooden balcony around the tower' },
    condition: conditionParam, door: doorParam, lit: litParam,
  },
  presets: {
    farm: { description: 'White mill with timber details', params: {} },
    dutch: { description: 'Tall brick and shingle mill', params: { look: 'wood', height: 13, sailAngle: 45 } },
    coast: { description: 'Low stone mill without gallery', params: { look: 'stone', height: 8.5, gallery: false } },
    ruined: { description: 'Broken mill with torn sails', params: { look: 'stone', condition: 'ruined' } },
  },
  footprint: (p) => { const d = 2 * sailLength(p.height * 10) / 10 + 0.8; return { width: d, depth: 10.6, height: p.height + 0.6 + sailLength(p.height * 10) / 10 }; },
  build(p, ctx) {
    const k = startKit('Windmill', ctx, { ...p, style: 'plaster' }, { shutter: null, flowerBoxes: 0, windowWidth: 7, windowHeight: 10, window: 'cross', floor: 'floorboards_oak', foundation: 'cobblestone', ...LOOKS[p.look] }), H = k.v(p.height), s = k.style, z = -8;
    const levels = Math.floor((H - 6) / 28), t = roundTower(k, { z, y1: H, r0: 34, r1: 24, wall: 3 }), lower = 26, b = k.b;
    b.part('walls').cylinder([0, 0, z], lower, 34, s.ground, { radiusTop: t.radiusAt(lower - 1), hollow: 1.6 });
    b.part('foundation').cylinder([0, 0, z], 4, 35, s.foundation, { hollow: 2.5 });
    for (const y of [lower, Math.round(H * 0.68), H - 3]) b.part('frame').cylinder([0, y, z], 2, t.radiusAt(y) + 1, s.frame, { hollow: 2 });
    const slabs = Array.from({ length: levels }, (_, i) => 2 + i * 28);
    for (const y of slabs) roundFloor(k, t, y);
    let angle = 55;
    for (let i = 0; i + 1 < levels; i++) angle = spiralStairs(k, t, { y0: slabs[i]!, y1: slabs[i + 1]!, angle, slabs: [slabs[i + 1]!] });
    door(k, t.mass, 'front', { open: p.door === 'open', arched: true, lantern: false });
    for (let i = 0; i < levels; i++) for (const side of ['front', 'left', 'back', 'right'] as const) {
      if (i === 0 && side === 'front') continue;
      const y = slabs[i]! + 10, f = k.facade(t.mass, side).offset(Math.ceil(t.radiusAt(y + 5)) - 34);
      windowAt(k, f, 34.5, y, { wall: 5 });
    }
    if (p.gallery) {
      const y = 30, r = Math.round(t.radiusAt(y)), R = r + 11, o = b.part('balcony');
      o.cylinder([0, y - 2, z], 2, R, 'oak_planks', { hollow: 12 }).cylinder([0, y + 8, z], 1, R, s.frame, { hollow: 1.4 });
      for (let i = 0; i < 20; i++) { const a = (i * Math.PI) / 10, x = Math.round((R - 0.7) * Math.sin(a)), q = Math.round(z + (R - 0.7) * Math.cos(a)); o.box([x, y, q], [x + 1, y + 8, q + 1], s.frame); if (i % 2 === 0 && i > 0) o.line([Math.round(r * Math.sin(a)), y - 13, Math.round(z + r * Math.cos(a))], [Math.round((R - 3) * Math.sin(a)), y - 3, Math.round(z + (R - 3) * Math.cos(a))], 0.9, 0.9, s.frame); }
      if (levels > 1) door(k, { ...t.mass, y: 30, rect: { x0: -r, x1: r + 1, z0: z - r, z1: z + r + 1 } }, 'front', { open: true, anchor: 'gallery-door', step: false, height: 20 });
    }
    // cap: boat-shaped roof along z with the axle at the front
    const r = 28, cap: Vec2[] = [[-r, H], [-r + 1, H + 8], [-19, H + 18], [-9, H + 25], [1, H + 27], [10, H + 25], [20, H + 18], [r, H + 8], [r + 1, H]];
    b.part('roof').cylinder([0, H, z], 2, r + 1, s.frame).extrude('z', cap, z - r + 3, z + r - 1, s.roof).extrude('z', cap.map(([x, y]): Vec2 => [x * 0.93, H + 2 + (y - H) * 0.86]), z - r + 5, z + r - 3, s.roof, { mode: 'carve' });
    b.part('gables').extrude('z', cap.map(([x, y]): Vec2 => [x * 0.93, H + (y - H) * 0.9]), z + r - 4, z + r - 3, 'dark_oak_boards').extrude('z', cap.map(([x, y]): Vec2 => [x * 0.93, H + (y - H) * 0.9]), z - r + 5, z - r + 6, 'dark_oak_boards');
    b.part('roof-trim').extrude('z', cap.map(([x, y]): Vec2 => [x * 1.02, y + 1]), z + r - 2, z + r, s.frame).extrude('z', cap.map(([x, y]): Vec2 => [x * 0.9, y - 3]), z + r - 2, z + r, s.frame, { mode: 'carve' });
    const hub = H + 10, reach = p.gallery ? 15 : 8, plane = k.facade(t.mass, 'front').offset(r - 34 + reach);
    b.part('sails').box([-2, hub - 2, z - 10], [3, hub + 3, z + r + reach], 'dark_oak_beam');
    sails(k, plane, 34, hub, sailLength(H), p.sailAngle, p.condition === 'new' ? 'canvas' : { id: 'canvas', shade: 0.8 }, p.condition === 'ruined');
    if (p.condition !== 'ruined') b.part('sails').motion({ kind: 'spin', axis: 'z', center: [0.5, hub + 0.5, 0], speed: -20 });
    // millstones on the ground floor
    if (p.condition !== 'ruined') b.part('details').cylinder([-13, 2, z - 6], 5, 9, 'oak_boards').cylinder([-13, 7, z - 6], 2, 8, 'stone').cylinder([-13, 9, z - 6], 2, 7.4, 'limestone').cylinder([-13, 11, z - 6], 15, 1.5, 'dark_oak_beam');
    sack(k, -20, 0, z + 38); sack(k, -26, 0, z + 34);
    k.b.anchor('millstone', 'work', [-13, 2, z + 7], 180);
    // largest square inside the ring of the stairs
    const fit = (y: number): number => Math.floor((t.radiusAt(y + 26) - 12) / 1.42);
    for (let i = 0; i < levels; i++) addRoom(k, { ...t.mass, y: slabs[i]! }, { name: i ? `floor-${i + 1}` : 'ground', type: 'storage', area: { x0: -fit(slabs[i]!), x1: fit(slabs[i]!) + 1, z0: z - fit(slabs[i]!), z1: z + fit(slabs[i]!) + 1 }, door: 'front', height: 24, blocked: i ? [] : [{ x0: -23, x1: -3, z0: z - 16, z1: z + 4 }] });
    return k;
  },
});
/** Sails stop 1.2 m above the ground, whatever the height. */
function sailLength(H: number): number { return Math.min(66, Math.round(H + 10 - 14)); }
