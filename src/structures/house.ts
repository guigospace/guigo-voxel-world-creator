import { conditionParam, defineBuilding, doorParam, even, floorsParam, litParam, metresParam, optionalTexture, styleParam, textureOverrides } from './kit/define.js';
import { buildHouse } from './shared/house-plan.js';

const ROOFS = ['auto', 'gable', 'front-gable', 'hip', 'gambrel', 'flat'] as const;
export const house = defineBuilding({
  id: 'house', name: 'House', 
  description: 'Free-standing enterable house from 5x5 m to 14x12 m with 1 to 4 storeys, stairs and rooms. First choice for villages, towns and farms; every seed changes colours, openings, chimney, porch and dormers.',
  tags: ['home', 'residential', 'village', 'town', 'farm'],
  params: {
    width: metresParam(8, 5, 14, 'Wall to wall along the front, metres'),
    depth: metresParam(7, 5, 12, 'Wall to wall from front to back, metres'),
    floors: floorsParam(2, 4),
    style: styleParam('timber'),
    roof: { type: 'enum', default: 'auto', options: ROOFS, description: 'auto = from the style; front-gable shows the triangle to the street; flat is a terrace' },
    shape: { type: 'enum', default: 'auto', options: ['auto', 'box', 'l'], description: 'l adds a front wing inside the same width and depth (needs 9x8 m); auto decides by seed' },
    condition: conditionParam, door: doorParam, lit: litParam,
    wallTexture: optionalTexture('Outer wall texture'), roofTexture: optionalTexture('Roof texture'),
  },
  presets: {
    timber: { description: 'Half-timbered town house', params: { style: 'timber' } },
    stone: { description: 'Rustic stone house', params: { style: 'stone', width: 9 } },
    brick: { description: 'Tall brick house', params: { style: 'brick', floors: 3 } },
    log: { description: 'Forest log cabin', params: { style: 'log', floors: 1, width: 7, depth: 6 } },
    villa: { description: 'Mediterranean plaster villa', params: { style: 'plaster', width: 11, depth: 9, shape: 'l' } },
    desert: { description: 'Flat-roofed adobe house', params: { style: 'adobe', width: 8, depth: 8 } },
    nordic: { description: 'Steep-roofed dark wooden house', params: { style: 'nordic', roof: 'front-gable', width: 7, depth: 9 } },
    elegant: { description: 'White and slate house of a rich family', params: { style: 'elegant', width: 12, depth: 9 } },
    abandoned: { description: 'Ruined stone house with a broken roof', params: { style: 'stone', condition: 'ruined' } },
  },
  footprint: (p) => ({ width: p.width + 1.4, depth: p.depth + 2.6, height: p.floors * 2.8 + (p.roof === 'flat' ? 1.5 : 1 + Math.min(p.width, p.depth) * 0.8) }),
  build: (p, ctx) => buildHouse({
    name: 'House', rng: ctx.rng, style: p.style, overrides: textureOverrides({ wall: p.wallTexture, roof: p.roofTexture }), width: even(p.width), depth: even(p.depth), floors: p.floors, roof: p.roof, shape: p.shape,
    condition: p.condition, open: p.door === 'open', lit: p.lit,
  }),
});
