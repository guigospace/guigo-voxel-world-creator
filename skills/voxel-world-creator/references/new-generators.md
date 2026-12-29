# New models, textures and generators

Pick the lightest option:

| Need | Use |
|---|---|
| one special object in one world | blueprint in the document: MCP `edit_world` with `set_blueprint`, or `new WorldEditor(doc).setBlueprint(id, bp)` |
| a new place made of existing pieces | group node with `children`, or composer `custom-site` with a `recipe` param |
| a reusable, parametric object | `defineModel` in the game's code |
| a reusable, parametric place | `defineComposer` |

## Model

```ts
import { BlueprintBuilder, defineModel } from 'guigo-voxel-world-creator';

export const milestone = defineModel({
  id: 'milestone', name: 'Milestone', category: 'prop',
  description: 'Short carved stone that marks distances beside roads.',
  tags: ['road', 'stone'],
  params: {                                   // `seed` and `preset` already exist
    height: { type: 'number', default: 0.8, min: 0.4, max: 1.5, description: 'Height in metres' },
    stone: { type: 'texture', default: 'stone', description: 'Main texture' },
  },
  presets: { mossy: { description: 'Old and mossy', params: { stone: 'mossy_cobblestone' } } },
  footprint: () => ({ width: 0.6, depth: 0.5 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(0.05, 'Milestone'), h = b.v(p.height);   // b.v: metres -> voxels
    b.part('base').box([-6, 0, -5], [6, 2, 5], 'dark_stone');
    b.part('body').box([-4, 2, -2], [4, h, 2], p.stone).cylinder([0, h, -2], 4, 4, p.stone, { axis: 'z' });
    if (rng.chance(0.5)) b.part('moss').ellipsoid([3, 2, 2], [2, 1, 2], 'moss');
    b.anchor('read', 'interact', [0, 0, 8], 180);
    return b.done();
  },
});
```

## Composer

`compose(params, ctx)` returns `{ nodes, terrain? }`. Use `ctx.footprintOf(id, params)` for spacing, `ctx.ground` (may be null) to avoid water and slopes, `snap: true` on what stands on the ground, `terrain` edits for yards and paths. Give children readable unique ids and explicit seeds. Small props that the ground would hide are moved to a better spot nearby after `compose`; long pieces should set `followsGround: true`.

## Texture

```ts
import { defineTexture } from 'guigo-voxel-world-creator';
defineTexture({ id: 'violet_bricks', pattern: 'bricks', colors: ['#6A4C8C', '#745596', '#7E5FA0'], accent: '#3E2C55', options: { width: 6, height: 3 } });
```
Textures used only by one document can live in `doc.textures`. Pixel art and image files: pattern `image`, `textureFromImage` (browser) and `textureFromPng` (Node, `guigo-voxel-world-creator/node`).

## Rules

- Only `ctx.rng` for randomness: same seed, same result.
- Integers in voxel coordinates; base at y = 0, centred, front +Z; footprint covers everything.
- Named parts and anchors (`door`, `seat`, `bed`, `light`, `storage`, `interact`, `spawn`, `work`).
- To make them available to the MCP server: `npx guigo-voxel-world mcp --generators ./dist/my-generators.js` (the module must import this same installed package, so use the npm command, not the bundled plugin server).

## Check

`npx guigo-voxel-world preview <id> out.png --generators ./dist/my-generators.js --params '{"seed":2}'`, then look at the image from more than one side.
