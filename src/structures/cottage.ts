import { conditionParam, defineBuilding, doorParam, even, litParam, metresParam, optionalTexture, textureOverrides } from './kit/define.js';
import { buildHouse } from './shared/house-plan.js';

export const cottage = defineBuilding({
  id: 'cottage', name: 'Cottage',
  description: 'Small one-storey country home with a deep thatched roof, roof windows, ivy and flower boxes. For villages, farms, forests and fishing hamlets.',
  tags: ['home', 'village', 'farm', 'rural', 'cozy', 'small'],
  params: {
    width: metresParam(8, 5, 10, 'Wall to wall along the front, metres'),
    depth: metresParam(6, 5, 8, 'Wall to wall front to back, metres'),
    style: { type: 'enum', default: 'stone', options: ['stone', 'timber', 'log', 'plaster', 'nordic'], description: 'Wall style; the roof stays thatched unless roofTexture is given' },
    condition: conditionParam, door: doorParam, lit: litParam, roofTexture: optionalTexture('Roof texture'),
  },
  presets: {
    thatched: { description: 'Stone and thatch', params: {} },
    fairytale: { description: 'Timber-framed with thatch', params: { style: 'timber', width: 9, depth: 7 } },
    woodland: { description: 'Log walls and mossy shingles', params: { style: 'log', width: 6.4, roofTexture: 'moss' } },
    fisher: { description: 'White coastal cottage with slate roof', params: { style: 'plaster', roofTexture: 'slate_roof', width: 7 } },
    abandoned: { description: 'Overgrown ruin', params: { condition: 'ruined' } },
  },
  footprint: (p) => ({ width: p.width + 1.6, depth: p.depth + 2.6, height: 4 + p.depth * 0.7 }),
  build: (p, ctx) => buildHouse({
    name: 'Cottage', rng: ctx.rng, style: p.style, width: even(p.width), depth: even(p.depth), floors: 1, roof: 'gable', shape: 'box', condition: p.condition, open: p.door === 'open', lit: p.lit, rustic: true,
    overrides: { roof: 'thatch', pitch: ctx.rng.fork('pitch').range(1.05, 1.3), overhang: 7, swept: true, flowerBoxes: 0.8, ...textureOverrides({ roof: p.roofTexture }) },
  }),
});
