import { defineComposer, footprintOf } from '../core/registry.js';
import { Rng } from '../core/rng.js';
import type { JsonValue, SceneNode } from '../core/types.js';
import './catalog.js';
import { interiorRooms, listBuildings } from './kit/define.js';

const asParams = (v: JsonValue): Record<string, JsonValue> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? v : {});

/** Building shell plus one `room` composer per interior room. */
export const furnishedBuilding = defineComposer({
  id: 'furnished-building', name: 'Furnished building', category: 'building',
  description: 'Any enterable building with furniture in every room (shell + interiors). Use it for the buildings a player can enter; use the plain building id for the ones only seen from outside, which are much lighter.',
  tags: ['interior', 'furniture', 'house', 'enterable', 'rooms'],
  params: {
    building: { type: 'enum', default: 'house', options: listBuildings(), description: 'Id of the building' },
    params: { type: 'json', default: {}, description: 'Params of the building, e.g. {"preset":"stone","floors":2}; its seed defaults to the seed of this composer' },
    wealth: { type: 'enum', default: 'common', options: ['poor', 'common', 'rich'], description: 'Quality of the furniture' },
  },
  presets: {
    home: { description: 'Two-storey family home', params: {} },
    tavern: { description: 'Tavern ready to visit', params: { building: 'tavern' } },
    manor: { description: 'Rich manor', params: { building: 'manor', wealth: 'rich' } },
    cottage: { description: 'Poor cottage', params: { building: 'cottage', wealth: 'poor' } },
  },
  footprint: (p) => buildingFootprint(p.building, asParams(p.params)),
  compose(p, ctx) {
    const params: Record<string, JsonValue> = { seed: ctx.seed, ...asParams(p.params) }, nodes: SceneNode[] = [{ id: 'shell', name: 'Building', asset: p.building, params, position: [0, 0, 0], snap: true }];
    if (ctx.footprintOf('room') && params.condition !== 'ruined') for (const r of interiorRooms(p.building, params)) {
      if (r.width < 2 || r.depth < 2) continue;
      nodes.push({
        id: `room-${r.name}`, name: r.name, asset: 'room', position: [r.x, r.y, r.z], rotation: r.rotation, on: 'shell', tags: ['interior', r.type],
        params: { type: r.type, width: r.width, depth: r.depth, height: r.height, wealth: p.wealth, doorX: r.doorX, blocked: r.blocked.map((b) => ({ ...b })), windows: r.windows.map((w) => ({ ...w })), seed: new Rng(ctx.seed).fork(r.name).childSeed() },
      });
    }
    return { nodes };
  },
});
function buildingFootprint(id: string, params: Record<string, JsonValue>): { width: number; depth: number; height?: number } {
  return footprintOf(id, params) ?? { width: 10, depth: 10 };
}
