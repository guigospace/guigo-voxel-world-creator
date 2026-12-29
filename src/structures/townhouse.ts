import { conditionParam, defineBuilding, doorParam, even, floorsParam, litParam, metresParam, optionalTexture, styleParam, textureOverrides } from './kit/define.js';
import { buildTownhouse } from './shared/row-plan.js';

export const townhouse = defineBuilding({
  id: 'townhouse', name: 'Town house',
  description: 'Narrow row house with jettied upper storeys and blank side walls: put several side by side with no gap to make a street. The width of its footprint is exactly the width param.',
  tags: ['home', 'residential', 'town', 'city', 'row', 'street'],
  params: {
    width: metresParam(6, 5, 8, 'Lot width in metres, also the footprint width'),
    depth: metresParam(9, 6, 12, 'Total depth of the walls in metres, jetties included'),
    floors: floorsParam(3, 4),
    style: styleParam('timber'),
    front: { type: 'enum', default: 'auto', options: ['auto', 'gable', 'eaves', 'stepped'], description: 'Silhouette to the street: pointed gable, eaves with dormer, or stepped brick gable' },
    ground: { type: 'enum', default: 'auto', options: ['auto', 'home', 'shop'], description: 'Ground floor: home with a normal door, or shop with display windows and awning' },
    condition: conditionParam, door: doorParam, lit: litParam,
    wallTexture: optionalTexture('Outer wall texture'), roofTexture: optionalTexture('Roof texture'),
  },
  presets: {
    timber: { description: 'Medieval jettied house', params: {} },
    brick: { description: 'Brick house with stepped gable', params: { style: 'brick', front: 'stepped', floors: 4 } },
    shop: { description: 'Shop below, home above', params: { ground: 'shop', front: 'eaves' } },
    elegant: { description: 'Wide stone-trimmed town residence', params: { style: 'elegant', width: 8, floors: 3 } },
    slum: { description: 'Worn narrow house', params: { width: 5, floors: 3, condition: 'worn', lit: 0.2 } },
  },
  footprint: (p) => ({ width: p.width, depth: p.depth + 2.4, height: p.floors * 2.8 + 1 + p.width * 0.8 }),
  build: (p, ctx) => buildTownhouse({
    name: 'Town house', rng: ctx.rng, style: p.style, overrides: textureOverrides({ wall: p.wallTexture, roof: p.roofTexture }), width: even(p.width), depth: even(p.depth), floors: p.floors, front: p.front, ground: p.ground,
    condition: p.condition, open: p.door === 'open', lit: p.lit,
  }),
});
