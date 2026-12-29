import { defineComposer } from '../core/registry.js';
import { composeSettlement } from './compose/settlement.js';
import { settlementParams, toSpec } from './params.js';

export const town = defineComposer({
  id: 'town', name: 'Town', category: 'city',
  description: 'Market town of 30 to 100 buildings: town hall, church, guild hall and taverns around a square with stalls, rows of town houses, workshops and paved streets with lamps. Optional walls and waterfront. Use `village` for rural places and `city` above 170 m.',
  tags: ['settlement', 'market', 'houses', 'streets', 'square', 'walls'],
  params: settlementParams({ width: 130, depth: 120, min: 80, max: 220, layout: 'medieval', density: 0.65, wealth: 0.5, walls: false, gates: 2, center: 'fountain' }),
  presets: {
    walled: { description: 'Medieval town behind stone walls', params: { width: 150, depth: 140, walls: true, gates: 3 } },
    planned: { description: 'Town with straight streets', params: { layout: 'grid', gates: 4 } },
    river: { description: 'Trading town on a river', params: { width: 140, depth: 140, waterside: 'back' } },
    desert: { description: 'Adobe caravan town', params: { style: 'desert', density: 0.8, squareCenter: 'well' } },
    nordic: { description: 'Northern wooden town', params: { style: 'nordic', density: 0.5, layout: 'organic', squareCenter: 'tree' } },
    elegant: { description: 'Rich town in rings around a round square', params: { style: 'elegant', layout: 'radial', wealth: 0.9, squareCenter: 'statue' } },
  },
  footprint: (p) => ({ width: p.width, depth: p.depth }),
  compose: (p, ctx) => composeSettlement(toSpec('town', p), ctx),
});
