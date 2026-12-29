import { defineComposer } from '../core/registry.js';
import { composeSettlement } from './compose/settlement.js';
import { settlementParams, toSpec } from './params.js';

export const city = defineComposer({
  id: 'city', name: 'City', category: 'city',
  description: 'Large walled city with 100 to 400 buildings and distinct districts (market, centre, craft, noble, poor, religious, docks). Streets can be medieval, grid or radial. The heaviest composer: for up to 130 m use `town`.',
  tags: ['settlement', 'capital', 'districts', 'streets', 'walls', 'houses', 'metropolis'],
  params: settlementParams({ width: 210, depth: 190, min: 140, max: 400, layout: 'medieval', density: 0.75, wealth: 0.6, walls: true, gates: 4, center: 'statue' }),
  presets: {
    capital: { description: 'Radial capital with elegant buildings', params: { width: 240, depth: 240, layout: 'radial', style: 'elegant', wealth: 0.95, squareCenter: 'fountain' } },
    port: { description: 'Harbour city with docks behind it', params: { width: 220, depth: 220, waterside: 'back', gates: 3 } },
    grid: { description: 'Planned city with straight streets', params: { layout: 'grid', style: 'stone' } },
    desert: { description: 'Dense sandstone city', params: { style: 'desert', density: 0.95, squareCenter: 'fountain' } },
    open: { description: 'Peaceful city without walls', params: { walls: false, width: 190, depth: 170, density: 0.65 } },
  },
  footprint: (p) => ({ width: p.width, depth: p.depth }),
  compose: (p, ctx) => composeSettlement(toSpec('city', p), ctx),
});
