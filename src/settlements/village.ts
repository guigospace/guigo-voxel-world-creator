import { defineComposer } from '../core/registry.js';
import { composeSettlement } from './compose/settlement.js';
import { settlementParams, toSpec } from './params.js';

const base = settlementParams({ width: 90, depth: 80, min: 60, max: 180, layout: 'organic', density: 0.35, wealth: 0.4, walls: false, gates: 2, center: 'well' });

export const village = defineComposer({
  id: 'village', name: 'Village', category: 'city',
  description: 'Small rural settlement: a winding road, a green with a well, cottages with yards and gardens, tavern, blacksmith, church, barns and crop fields around. For something bigger or with rows of houses use `town`.',
  tags: ['settlement', 'rural', 'houses', 'farm', 'hamlet'],
  params: { ...base, farmland: { ...base.farmland, default: 0.6 } },
  presets: {
    hamlet: { description: 'A handful of houses along a road', params: { width: 60, depth: 60, density: 0.2, wealth: 0.25 } },
    large: { description: 'Large prosperous village', params: { width: 140, depth: 120, density: 0.5, wealth: 0.6 } },
    palisade: { description: 'Frontier village behind a palisade', params: { width: 100, depth: 90, walls: true, farmland: 0.3 } },
    nordic: { description: 'Wooden northern village', params: { style: 'nordic', density: 0.3 } },
    desert: { description: 'Adobe village with palms', params: { style: 'desert', density: 0.5, farmland: 0.3 } },
    riverside: { description: 'Village with docks on the river behind it', params: { width: 100, depth: 100, waterside: 'back' } },
  },
  footprint: (p) => ({ width: p.width, depth: p.depth }),
  compose: (p, ctx) => composeSettlement(toSpec('village', p), ctx),
});
