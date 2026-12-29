import { defineComposer } from '../core/registry.js';
import { INTERIORS, INTERIORS_TEXT } from '../structures/furnish.js';
import { composeSettlement } from './compose/settlement.js';
import { SETTLEMENT_STYLES } from './compose/spec.js';
import { DISTRICT_KINDS, rectPolygon, type Street, type StreetNetwork } from './layout/index.js';

const STREET = 3;

export const cityBlock = defineComposer({
  id: 'city-block', name: 'City block', category: 'city',
  description: 'One block of buildings facing outwards to the four streets around it, with yards in the middle. A piece for hand-made cities: put several side by side, or use it as a street scene.',
  tags: ['block', 'houses', 'street', 'town', 'row'],
  params: {
    width: { type: 'number', default: 44, min: 24, max: 90, description: 'Size along X in metres, half of the surrounding streets included' },
    depth: { type: 'number', default: 38, min: 24, max: 90, description: 'Size along Z in metres' },
    district: { type: 'enum', default: 'centre', options: DISTRICT_KINDS, description: 'Kind of buildings: centre and market = rows of town houses and shops, noble = manors, poor = cottages, craft, docks...' },
    style: { type: 'enum', default: 'medieval', options: SETTLEMENT_STYLES, description: 'Architecture and paving' },
    density: { type: 'number', default: 0.8, min: 0, max: 1, description: '0 = separate houses, 1 = continuous rows' },
    wealth: { type: 'number', default: 0.5, min: 0, max: 1, description: 'Richness of the houses' },
    interiors: { type: 'enum', default: 'auto', options: INTERIORS, description: INTERIORS_TEXT },
  },
  presets: {
    shops: { description: 'Shopping street block', params: { district: 'market', density: 0.95 } },
    slum: { description: 'Poor cottages', params: { district: 'poor', wealth: 0.1, density: 0.6 } },
    noble: { description: 'Manors with gardens', params: { district: 'noble', width: 60, depth: 50, wealth: 0.9, density: 0.4, style: 'elegant' } },
  },
  footprint: (p) => ({ width: p.width, depth: p.depth }),
  compose(p, ctx) {
    const x = p.width / 2, z = p.depth / 2, e = STREET / 2, line = (id: string, a: [number, number], b: [number, number], kind: Street['kind'] = 'street'): Street => ({ id, kind, width: STREET, points: [a, b] });
    const polygon = rectPolygon(p.width - STREET * 2, p.depth - STREET * 2), network: StreetNetwork = {
      layout: 'grid', width: p.width, depth: p.depth, boundary: rectPolygon(p.width, p.depth), gates: [], squares: [],
      streets: [line('front-street', [-x, z - e], [x, z - e], 'main'), line('back-street', [-x, e - z], [x, e - z]), line('left-street', [e - x, -z], [e - x, z]), line('right-street', [x - e, -z], [x - e, z])],
      blocks: [{ id: 'block-1', polygon, center: [0, 0], area: polygon.length ? (p.width - 6) * (p.depth - 6) : 0 }],
    };
    return composeSettlement({
      kind: 'block', width: p.width, depth: p.depth, layout: 'grid', style: p.style, density: p.density, wealth: p.wealth, interiors: p.interiors, walls: false, gates: 1, waterside: 'none', districts: [p.district],
      publics: [], farmland: 0, squareCenter: 'none', network,
    }, ctx);
  },
});
