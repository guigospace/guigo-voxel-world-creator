import { defineComposer } from '../core/registry.js';
import type { SceneNode } from '../core/types.js';
import { Yard } from './layout/courtyard.js';
import { edgeRotation, offsetOutline, polygon, rectangle } from './layout/geometry.js';
import { woodKit } from './layout/kit.js';
import { buildPerimeter } from './layout/perimeter.js';

export const outpost = defineComposer({
  id: 'outpost', name: 'Wooden outpost', category: 'fortress',
  description: 'Small frontier fort of 22 to 40 m: palisade with a gate, one or two look-out towers, a guard house, tents and a campfire. For roads, borders and first levels; use fortress for anything bigger.',
  tags: ['fort', 'camp', 'wood', 'palisade', 'border', 'soldiers', 'poi'],
  params: {
    size: { type: 'number', default: 28, min: 22, max: 40, description: 'Side or diameter in metres' },
    shape: { type: 'enum', default: 'square', options: ['square', 'hexagon'], description: 'Outline of the palisade' },
    towers: { type: 'int', default: 2, min: 0, max: 4, description: 'Look-out towers in the corners' },
    height: { type: 'number', default: 3.4, min: 2.6, max: 4.5, description: 'Palisade height in metres' },
    garrison: { type: 'boolean', default: true, description: 'Guard house, tents, fire and supplies inside' },
  },
  presets: {
    border: { description: 'Square border fort', params: {} },
    roundel: { description: 'Hexagonal fort with three towers', params: { shape: 'hexagon', size: 34, towers: 3 } },
    abandoned: { description: 'Only the walls', params: { garrison: false, towers: 1 } },
  },
  footprint: (p) => ({ width: p.size + 1, depth: p.size + 1, height: 12 }),
  compose(p, ctx) {
    const kit = woodKit({ height: p.height }), w = p.size - 3, outline = p.shape === 'hexagon' ? polygon(6, w, w) : rectangle(w, w);
    const wall = buildPerimeter(outline, { kit, gates: [0], towers: 0 }), gate = wall.gates[0]!;
    const yard = new Yard({ ctx, rng: ctx.rng.fork('yard'), outline, half: 1.3, towers: wall.towers }), nodes: SceneNode[] = [...wall.nodes];
    yard.reserve({ x: 0, z: gate.z / 2 + 0.5, width: 4.4, depth: gate.z + 1, rotation: 0 });
    // opposite corners first; the back of the hexagon stays free for the house
    const inner = offsetOutline(outline, -3.5), order = (outline.length === 6 ? [2, 5, 0, 1] : [0, 2, 1, 3]).slice(0, p.towers);
    for (const i of order) {
      const c = inner[i]!, rotation = edgeRotation(outline[i]!, outline[(i + 1) % outline.length]!);
      yard.put('watchtower', { x: c[0], z: c[1], width: 4.4, depth: 4.6, rotation }, { params: { style: 'wood', height: p.height + 2.8, seed: 1 }, tags: ['tower'] });
    }
    if (p.garrison) {
      const house = { width: 8, depth: 6, style: 'nordic' }, f = yard.size('barracks', house)!;
      for (let z = -w / 2 + 1.4 + f.depth / 2; z < 0; z += 0.5) {
        const slot = { x: 0, z, width: f.width, depth: f.depth, rotation: 0 };
        if (yard.fits(slot, 0.6, 0.6)) { yard.put('barracks', slot, { id: 'guard-house', params: { ...house, seed: 1 }, tags: ['main'] }); break; }
      }
      yard.at('campfire', 4.2, 1, 0); yard.row('tent', 2, 3.6); yard.row('training-dummy', 2, 2.2, {}, [{ type: 'dummy' }, { type: 'archery' }]);
      for (const a of ['woodpile', 'crate', 'crate', 'barrel', 'barrel', 'sack', 'cart']) yard.scatter(a);
    }
    const height = ctx.ground ? ctx.ground.height(0, 0) : 0;
    return {
      nodes: [...nodes, ...yard.nodes],
      terrain: [
        { type: 'flatten', height, falloff: 4, area: { shape: 'polygon', points: offsetOutline(outline, 1.5) } },
        { type: 'paint', texture: 'dirt_path', falloff: 1.5, area: { shape: 'polygon', points: offsetOutline(outline, -2.5) } },
        { type: 'path', points: [[0, p.size / 2 + 0.5], [0, 0]], width: 3, texture: 'dirt', smooth: false },
      ],
    };
  },
});
