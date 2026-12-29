import { BlueprintBuilder } from '../core/builder.js';
import { defineModel } from '../core/registry.js';
import type { Vec2 } from '../core/types.js';
import { GATE_CLEAR_WIDTH, GATEHOUSE_BACK, GATEHOUSE_FRONT, GATEHOUSE_MIN_HEIGHT, GATEHOUSE_WIDTH, PARAPET, VOXEL, WALL_HEIGHT } from './dims.js';
import { battlement, corbels, doorway, finish, flag, hangingCloth, opening, roofedCrown, ruin, weather } from './parts.js';
import { fill, grown, hollowOut, spot, type Plan } from './plan.js';
import { flat, fortressStyle, styleParam } from './styles.js';

/** Arched outline in the XY plane, `half` wide, with its crown at `crown`. */
export function archOutline(half: number, spring: number, crown: number): Vec2[] {
  const pts: Vec2[] = [[-half, 0], [-half, spring]];
  for (let i = 1; i < 12; i++) { const a = Math.PI * (1 - i / 12); pts.push([Math.round(Math.cos(a) * half * 100) / 100, Math.round((spring + Math.sin(a) * (crown - spring)) * 100) / 100]); }
  return [...pts, [half, spring], [half, 0]];
}

export const gatehouse = defineModel({
  id: 'gatehouse', name: 'Gatehouse', category: 'fortress',
  description: 'Fortified gate between two towers: vaulted passage about 4 m wide and more than 4 m high, portcullis, open wooden doors, chamber above and walkway doors on both sides that meet wall-segment pieces of the same height.',
  tags: ['gate', 'entrance', 'castle', 'portcullis', 'wall', 'city-gate'],
  params: {
    width: { type: 'number', default: GATEHOUSE_WIDTH, min: 11, max: 20, description: 'Total width in metres including both towers; walls join at its sides' },
    height: { type: 'number', default: WALL_HEIGHT, min: GATEHOUSE_MIN_HEIGHT, max: 16, description: 'Walkway height of the joined walls in metres; the gatehouse rises about 5 m above it' },
    style: styleParam(),
    gateWidth: { type: 'number', default: GATE_CLEAR_WIDTH, min: 3.2, max: 6, description: 'Clear width of the passage in metres' },
    portcullis: { type: 'enum', default: 'raised', options: ['raised', 'lowered', 'none'], description: 'raised = passable, lowered = closed' },
    banners: { type: 'boolean', default: true, description: 'Banners on the front and flags on top' },
  },
  presets: {
    castle: { description: 'Open castle gate', params: {} },
    closed: { description: 'Portcullis down', params: { portcullis: 'lowered' } },
    citadel: { description: 'Tall dark gate', params: { style: 'dark', height: 8, width: 14.4 } },
    desert: { description: 'Sandstone city gate', params: { style: 'desert' } },
    elven: { description: 'White gate with pointed roofs', params: { style: 'elven' } },
    longhall: { description: 'Nordic timber gate', params: { style: 'nordic' } },
    broken: { description: 'Ruined gate, passable', params: { style: 'ruined', portcullis: 'none', banners: false } },
  },
  footprint: (p) => ({ width: p.width + 1.2, depth: 2 * GATEHOUSE_FRONT + 0.6, height: p.height + 7 + ((p.width - p.gateWidth) / 4) * 4 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(VOXEL, 'Gatehouse'), s = fortressStyle(p.style), H = Math.max(b.v(GATEHOUSE_MIN_HEIGHT), b.v(p.height));
    const hw = Math.round(p.width / VOXEL / 2), g = Math.round(p.gateWidth / VOXEL / 2), tr = (hw - g) / 2, cx = g + tr;
    const back = -b.v(GATEHOUSE_BACK), front = 8, room = 15, blockTop = H + 17, towerTop = H + 23, crown = Math.min(H - 4, 28), spring = crown - Math.min(6, Math.max(4, crown - 20));
    const towerKind = s.towerShape === 'square' ? 'square' : 'octagon', kind = s.towerShape === 'round' ? 'round' : towerKind;
    const towerZ = Math.round(b.v(GATEHOUSE_FRONT) - 3 - tr), tower: Plan = { kind, r: tr, x: cx, z: towerZ, mirror: 'x' };
    const block: Plan = { kind: 'square', r: hw, rz: (front - back) / 2, z: (front + back) / 2 }, mid = s.upper === s.wall ? towerTop : Math.round(H * 0.45);

    b.part('walls'); fill(b, block, 0, Math.min(mid, blockTop), s.wall); if (mid < blockTop) fill(b, block, mid, blockTop, s.upper);
    b.part('towers'); fill(b, tower, 0, Math.min(mid, towerTop), s.wall); if (mid < towerTop) fill(b, tower, mid, towerTop, s.upper);
    b.part('foot'); fill(b, grown(tower, 1), 0, 6, s.base, { mode: 'fill' }); b.box([g, 0, back - 1], [hw, 6, back], s.base, { mirror: 'x' });
    weather(b.part('weathering'), ctx.rng, 26, [4, 2, 1], [-hw, 7, back], [hw - 4, Math.min(mid, blockTop) - 4, back], s.wall);
    weather(b, ctx.rng, 40, [3, 2, 14], [-hw, 7, front - 4], [hw - 4, mid === towerTop ? H + 14 : mid - 4, front - 2], s.wall);
    b.part('string-courses').box([-hw, H - 1, back - 1], [hw, H, back], s.trim);
    fill(b, grown(tower, 1), H - 1, H, s.trim, { mode: 'fill' });
    if (mid < towerTop) { fill(b, grown(tower, 1), mid, mid + 1, s.trim, { mode: 'fill' }); b.box([-hw, mid, back - 1], [hw, mid + 1, back], s.trim); }

    b.part('arch').extrude('z', archOutline(g + 2, spring, crown + 2), front, front + 1, s.trim).extrude('z', archOutline(g + 2, spring, crown + 2), back - 1, back, s.trim);
    b.box([-1, crown + 1, front], [1, crown + 4, front + 2], s.accent);
    b.part('passage').op({ op: 'extrude', axis: 'z', points: archOutline(g, spring, crown), start: back - 2, end: b.v(GATEHOUSE_FRONT) + 2, mode: 'carve' });
    b.box([-g, 0, back], [g, 1, front], s.street, { mode: 'fill' }).carve([-g, 0, back], [g, 1, front]);
    // doors folded into niches of the passage walls
    b.part('doors').carve([g, 0, -6], [g + 1, spring, 3], { mirror: 'x' }).box([g, 0, -6], [g + 1, spring, 3], s.boards, { mirror: 'x' });
    for (const y of [3, spring - 5]) b.box([g, y, -6], [g + 1, y + 1, 3], s.metal, { mode: 'paint', mirror: 'x' });
    if (p.portcullis !== 'none') {
      const low = p.portcullis === 'lowered' ? 0 : crown - 1;
      b.part('portcullis');
      if (p.portcullis === 'lowered') {
        for (let x = 1; x < g; x += 3) b.box([x, low, 5], [x + 1, crown, 6], s.metal, { mode: 'fill', mirror: 'x' });
        b.box([-g, low + 2, 5], [g, low + 3, 6], s.metal, { mode: 'fill', repeat: { count: Math.floor((crown - low - 2) / 4) + 1, step: [0, 4, 0] } });
      } else for (let x = 1; x < g; x += 3) b.box([x, crown - 2, 5], [x + 1, crown, 6], s.metal, { mode: 'fill', mirror: 'x' });
    }

    b.part('chamber');
    const inside: Plan = { ...block, r: hw - 4, rz: block.rz! - 3 };
    hollowOut(b, { ...tower, r: tr - 3, z: Math.min(towerZ, front - 3) }, H + 1, H + room); hollowOut(b, inside, H + 1, H + room); fill(b, inside, H, H + 1, flat(s.boards));
    for (const a of [90, 270]) doorway(b, block, spot(block, a, a === 90 ? block.z! : -block.z!), H + 1, 11, 3.5, 4, s.trim);
    b.anchor('walkway-door-1', 'door', [hw, H + 1, 0], 90).anchor('walkway-door-2', 'door', [-hw, H + 1, 0], 270);
    doorway(b, block, spot(block, 180, 0), H + 1, 11, 2.5, 3, s.trim);
    b.part('back-balcony').box([-6, H, back - 3], [6, H + 1, back], s.boards).box([-6, H + 1, back - 3], [6, H + 6, back - 2], s.timber).carve([-5, H + 2, back - 3], [-1, H + 5, back - 2]).carve([1, H + 2, back - 3], [5, H + 5, back - 2]);
    b.part('openings');
    for (const y of [Math.round(H * 0.42), H + 5]) for (const a of kind === 'square' ? [0] : [0, 45, 315]) opening(b, tower, spot(tower, a), y, 6, 0.5, s.slit, s.trim);
    for (const o of [-9, 0, 9]) if (Math.abs(o) < g + 1) opening(b, block, spot(block, 0, o), H + 5, 6, o ? 0.5 : 1, o ? s.slit : s.window, s.trim);

    b.part('crown'); corbels(b, block, blockTop, s); fill(b, block, blockTop - 1, blockTop, s.floor, { mode: 'fill' }); battlement(b, block, blockTop, s);
    fill(b, tower, blockTop - 1, towerTop, s.upper);
    corbels(b, tower, towerTop, s);
    if (s.towerTop === 'battlement') { fill(b, tower, towerTop - 1, towerTop, s.floor); battlement(b, tower, towerTop, s); }
    else roofedCrown(b, tower, towerTop, s, s.towerTop);
    if (p.banners) {
      const L = Math.round(H * 0.38);
      hangingCloth(b.part('banners'), Math.round(cx), H + 3, towerZ + Math.ceil(tr), 2, L, s, { mirror: 'x' });
      if (s.towerTop === 'battlement' && !s.decay) flag(b.part('flags'), Math.round(cx), towerTop, towerZ, 20, s, { mirror: 'x' });
    }
    if (s.decay) ruin(b, ctx.rng, s.decay, [hw, front], towerTop + PARAPET + 4, H + 14);
    b.anchor('gate', 'door', [0, 0, front], 0).anchor('guard-left', 'spawn', [-g - 3, 0, b.v(GATEHOUSE_FRONT) + 2], 0).anchor('guard-right', 'spawn', [g + 3, 0, b.v(GATEHOUSE_FRONT) + 2], 0);
    b.anchor('torch', 'light', [g, 14, front + 2], 0);
    return finish(b);
  },
});
