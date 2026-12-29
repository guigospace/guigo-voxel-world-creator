import { BlueprintBuilder } from '../core/builder.js';
import { defineModel } from '../core/registry.js';
import type { JsonValue } from '../core/types.js';
import { PARAPET, TOWER_RADIUS, TOWER_RISE, TOWER_SHELL, VOXEL, WALL_HEIGHT } from './dims.js';
import { battlement, corbels, doorway, finish, flag, hangingCloth, ladder, opening, roofedCrown, ruin } from './parts.js';
import { around, fill, grown, hollowOut, spot, type Plan } from './plan.js';
import { flat, fortressStyle, shaded, styleParam } from './styles.js';

const numbers = (v: JsonValue): number[] => (Array.isArray(v) ? v.filter((n): n is number => typeof n === 'number') : []);

export const wallTower = defineModel({
  id: 'wall-tower', name: 'Fortress wall tower', category: 'fortress',
  description: 'Defensive tower that closes the joints of wall-segment pieces: round, square or octagonal, with battlements, a pointed roof or a dome, corbels, slits, and doors at the walkway level. Front is +Z (outside).',
  tags: ['tower', 'castle', 'defense', 'wall', 'corner', 'turret'],
  params: {
    radius: { type: 'number', default: TOWER_RADIUS, min: 2.2, max: 7, description: 'Radius (half width for square) in metres' },
    height: { type: 'number', default: WALL_HEIGHT + TOWER_RISE, min: 5, max: 30, description: 'Height of the top deck in metres; at least walkway + 4 when it has a walkway' },
    walkway: { type: 'number', default: WALL_HEIGHT, min: 0, max: 24, description: 'Height of the walkway of the joined walls (wall-segment height); 0 = free-standing tower without upper doors' },
    style: styleParam(),
    shape: { type: 'enum', default: 'auto', options: ['auto', 'round', 'square', 'octagon'], description: 'Floor plan; auto follows the style' },
    top: { type: 'enum', default: 'auto', options: ['auto', 'battlement', 'cone', 'dome'], description: 'Open battlement, pointed roof or dome; auto follows the style' },
    doors: { type: 'json', default: [90, 270], description: 'Directions in degrees of the walkway doors (0 = front +Z, 90 = +X); multiples of 90 for square towers' },
    groundDoor: { type: 'boolean', default: true, description: 'Door at the ground on the back (-Z) and ladders inside; false = solid base' },
    banner: { type: 'boolean', default: false, description: 'Cloth banner on the front' },
    flag: { type: 'boolean', default: true, description: 'Flag on top of a battlement' },
  },
  presets: {
    corner: { description: 'Round castle tower', params: {} },
    'square-keep': { description: 'Big square corner tower', params: { shape: 'square', radius: 3.6, height: 13, banner: true } },
    roofed: { description: 'Round tower with a tall pointed roof', params: { top: 'cone', height: 12 } },
    spire: { description: 'Slender elven spire', params: { style: 'elven', radius: 2.4, height: 17 } },
    dark: { description: 'Tall octagonal dark tower', params: { style: 'dark', height: 14, banner: true } },
    minaret: { description: 'Desert tower with a dome', params: { style: 'desert', top: 'dome', shape: 'octagon', radius: 2.6, height: 14 } },
    broken: { description: 'Ruined tower', params: { style: 'ruined' } },
  },
  footprint: (p) => ({ width: 2 * p.radius + 1.6, depth: 2 * p.radius + 1.6, height: p.height + 3 + p.radius * 3.6 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(VOXEL, 'Wall tower'), s = fortressStyle(p.style), rng = ctx.rng;
    const r = b.v(p.radius), walk = b.v(p.walkway), deck = Math.max(b.v(p.height), walk ? walk + b.v(TOWER_RISE) : 0), shell = b.v(TOWER_SHELL);
    const kind = p.shape === 'auto' ? s.towerShape : p.shape, plan: Plan = { kind, r }, inner = grown(plan, -shell);
    const topKind = p.top === 'auto' ? s.towerTop : p.top, mid = s.upper === s.wall ? deck : Math.round((walk || deck) * 0.45);

    b.part('walls'); fill(b, plan, 0, mid, s.wall); fill(b, plan, mid, deck, s.upper);
    if (mid < deck) {
      fill(b, grown(plan, 1), mid, mid + 1, s.trim);
      if (kind === 'square') b.box([r - 3, mid, r - 3], [r + 1, deck, r + 1], s.timber, { mirror: 'xz' });
    }
    b.part('foot'); fill(b, grown(plan, 2), 0, 4, s.base); fill(b, grown(plan, 1), 4, 8, s.base); fill(b, plan, 8, mid, s.wall);
    if (kind === 'square' && mid === deck) {
      // quoins: alternating corner stones
      b.part('quoins');
      for (let y = 8, k = 0; y + 3 <= deck - 5; y += 3, k++) { const l = k % 2 ? 3 : 5, w = k % 2 ? 5 : 3; b.box([r - l, y, r - w], [r, y + 3, r], s.trim, { mode: 'paint', mirror: 'xz' }); }
    }
    b.part('weathering');
    for (let i = 0; i < Math.round((r * deck) / 28); i++) {
      const c = spot(plan, kind === 'square' ? rng.pick([0, 90, 180, 270]) : rng.range(0, 360), kind === 'square' ? rng.range(-r + 3, r - 3) : 0), y = rng.int(8, Math.max(9, mid - 6));
      stone(c, y);
    }
    function stone(c: ReturnType<typeof spot>, y: number): void { opTone(c, y, rng.pick([0.84, 0.91, 1.08, 1.14])); }
    function opTone(c: ReturnType<typeof spot>, y: number, tone: number): void {
      const a = (c.angle * Math.PI) / 180, x = Math.round(Math.sin(a) * c.dist + Math.cos(a) * c.offset), z = Math.round(Math.cos(a) * c.dist - Math.sin(a) * c.offset);
      b.box([x - 2, y, z - 2], [x + 2, y + 2, z + 2], shaded(s.wall, tone), { mode: 'paint' });
    }

    // rooms: ground (optional), walkway level, then one every 4 m
    const floors: number[] = [];
    if (walk) { for (let y = walk + 1; y + 14 <= deck; y += 20) floors.push(y); }
    else for (let y = p.groundDoor ? 22 : deck; y + 14 <= deck; y += 20) floors.push(y);
    b.part('rooms');
    if (p.groundDoor) { hollowOut(b, inner, 1, (floors[0] ?? deck - 1) - 1); fill(b, inner, 0, 1, s.floor); }
    floors.forEach((y, i) => { hollowOut(b, inner, y, (floors[i + 1] ?? deck) - 1); fill(b, inner, y - 1, y, flat(s.boards)); });

    b.part('string-courses');
    for (const y of [walk ? walk - 1 : 0, ...floors.slice(1)]) if (y > 8 && y < deck - 6) { fill(b, grown(plan, 1), y - 1, y, s.trim, { mode: 'fill' }); }
    fill(b, plan, deck - 1, deck, s.floor);
    b.part('openings');
    const slitSpots = kind === 'square' ? [0, 90, 180, 270].map((a) => spot(plan, a)) : around(plan, (2 * Math.PI * r) / 8), doors = numbers(p.doors);
    const nearDoor = (a: number): boolean => walk > 0 && doors.some((d) => Math.abs(((a - d + 540) % 360) - 180) < 40);
    for (const y of [Math.round((walk || deck) * 0.45), ...floors.map((f) => f + 4)])
      for (const c of slitSpots) if (!(nearDoor(c.angle)) && !(c.angle === 180 && p.groundDoor && y < 16)) opening(b, plan, c, y, 6, 0.5, s.slit, s.trim);
    if (walk) doors.forEach((d, i) => {
      doorway(b, plan, spot(plan, d), walk + 1, 11, 3.5, shell, s.trim);
      b.anchor(`walkway-door-${i + 1}`, 'door', [Math.round(Math.sin((d * Math.PI) / 180) * r), walk + 1, Math.round(Math.cos((d * Math.PI) / 180) * r)], d);
    });
    if (p.groundDoor) { doorway(b, plan, spot(plan, 180), 1, 11, 3, shell + 2, s.trim); b.anchor('door', 'door', [0, 1, -r], 180); }

    // ladders with hatches, along the front wall
    if (p.groundDoor || walk) {
      b.part('ladders');
      const lz = kind === 'octagon' || kind === 'round' ? r - shell - 1 : r - shell, stops = [...(p.groundDoor ? [1] : []), ...floors, deck];
      for (let i = 0; i + 1 < stops.length; i++) {
        if (stops[i + 1] === deck && topKind !== 'battlement') break;
        b.carve([-2, stops[i + 1]! - 1, lz - 4], [2, stops[i + 1]!, lz]); ladder(b, 0, lz, stops[i]!, stops[i + 1]!, s.timber);
      }
    }
    b.part('corbels'); corbels(b, plan, deck, s);
    let top = deck + PARAPET;
    if (topKind === 'battlement') {
      b.part('battlement'); top = battlement(b, plan, deck, s);
      if (p.flag && !s.decay) flag(b.part('flag'), -1, deck, -1, 22, s);
      b.anchor('lookout', 'spawn', [0, deck, 0], 0);
    } else { b.part('roof'); top = roofedCrown(b, plan, deck, s, topKind); }
    if (p.banner) hangingCloth(b.part('banner'), 0, deck - 7, r + (kind === 'square' ? 0 : -0), Math.min(4, Math.round(r / 4)), Math.round(deck * 0.3), s);
    if (s.decay && topKind === 'battlement') ruin(b, rng, s.decay * 1.6, [r, r], top, walk ? walk + 13 : deck - 8, kind !== 'square');
    if (floors[0]) b.anchor('light', 'light', [0, floors[0] + 10, 0]);
    return finish(b);
  },
});
