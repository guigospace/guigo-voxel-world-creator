import { defineComposer } from '../core/registry.js';
import type { Vec2 } from '../core/types.js';
import { INTERIORS, INTERIORS_TEXT } from '../structures/furnish.js';
import { composeSettlement } from './compose/settlement.js';
import { one } from './compose/program.js';
import { SETTLEMENT_STYLES } from './compose/spec.js';
import { rectPolygon, type StreetNetwork } from './layout/index.js';

const WATER = 0.34;

export const harbor = defineComposer({
  id: 'harbor', name: 'Harbor', category: 'city',
  description: 'Waterfront quarter: a paved quay with docks, boats, cargo, warehouses and a harbour tavern. The water is at the back (-Z) and the road arrives from the front (+Z). Place it with its back to a shore, or anywhere: it digs its own water when there is none.',
  tags: ['port', 'docks', 'boats', 'water', 'quay', 'trade', 'fishing'],
  params: {
    width: { type: 'number', default: 80, min: 40, max: 200, description: 'Length of the quay in metres (X)' },
    depth: { type: 'number', default: 64, min: 48, max: 110, description: 'Depth in metres (Z); about a third is water' },
    style: { type: 'enum', default: 'medieval', options: SETTLEMENT_STYLES, description: 'Architecture and paving' },
    density: { type: 'number', default: 0.7, min: 0, max: 1, description: '0 = few buildings, 1 = continuous rows' },
    wealth: { type: 'number', default: 0.45, min: 0, max: 1, description: 'Richness of the buildings and amount of lamps' },
    interiors: { type: 'enum', default: 'auto', options: INTERIORS, description: INTERIORS_TEXT },
  },
  presets: {
    fishing: { description: 'Small fishing port', params: { width: 50, depth: 52, density: 0.4, wealth: 0.2 } },
    trade: { description: 'Long busy trading port', params: { width: 140, depth: 80, density: 0.9, wealth: 0.7 } },
    nordic: { description: 'Northern wooden harbour', params: { style: 'nordic' } },
  },
  footprint: (p) => ({ width: p.width, depth: p.depth }),
  compose(p, ctx) {
    const W = p.width, D = p.depth, strip = Math.min(26, Math.max(15, Math.round(D * WATER * 2) / 2)), shore = -D / 2 + strip, quay = 6, land = D - strip, back = shore + quay + Math.min(24, Math.max(16, land - quay - 13.5));
    const lanes: Vec2[][] = W > 70 ? [-1, 1].map((s) => [[s * W * 0.32, back], [s * W * 0.32, shore + quay / 2]] as Vec2[]) : [];
    const network: StreetNetwork = {
      layout: 'grid', width: W, depth: D, boundary: rectPolygon(W, land, 0, D / 2 - land / 2), gates: [{ id: 'south', x: 0, z: D / 2, rotation: 0 }], blocks: [],
      squares: [],
      streets: [
        { id: 'quay', kind: 'street', width: quay, points: [[-W / 2 + 1, shore + quay / 2], [W / 2 - 1, shore + quay / 2]] },
        { id: 'harbor-road', kind: 'main', width: 4.5, points: [[0, D / 2], [0, shore + quay / 2]] },
        ...(D / 2 - back > 9 ? [{ id: 'back-street', kind: 'street' as const, width: 3.5, points: [[-W / 2 + 1, back], [W / 2 - 1, back]] as Vec2[] }] : []),
        ...lanes.map((points, i) => ({ id: `lane-${i + 1}`, kind: 'lane' as const, width: 3, points })),
      ],
    };
    return composeSettlement({
      kind: 'harbor', width: W, depth: D, layout: 'grid', style: p.style, density: p.density, wealth: p.wealth, interiors: p.interiors, walls: false, gates: 1, waterside: 'back', waterStrip: strip, districts: ['docks', 'craft'], farmland: 0, squareCenter: 'none',
      publics: [
        one('warehouse', 'quay'), one('harbor-tavern', 'quay', 'tavern'),
        ...(W > 60 ? [one('customs-house', 'quay', 'guild-hall'), one('warehouse-east', 'quay', 'warehouse')] : []), ...(W > 110 ? [one('warehouse-west', 'quay', 'warehouse'), one('blacksmith', 'main')] : []),
      ], network,
    }, ctx);
  },
});
