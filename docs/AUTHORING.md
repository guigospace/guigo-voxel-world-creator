# Authoring generators

Read `src/core/types.ts` (the contracts) and `src/structures/well.ts` (a complete model). Code, comments, ids and descriptions are in English.

## Rules

- **Units**: metres and degrees in scene space, integers in voxel space. X right, Y up, **front faces +Z**, base at y = 0, centred on x = z = 0. Rotation 90 turns the front to +X.
- **Voxel sizes**: furniture and small props 0.05; buildings, large props, trees 0.1; big walls and towers 0.2; ground 0.5; world map 0.5 to 1. Human scale: person 1.75 m, door 1.1 x 2.1 m, storey 2.8 m, table 0.75 m, seat 0.45 m.
- **Deterministic**: only `ctx.rng` / `ctx.seed` / `core/rng.ts`. Never `Math.random`, `Date`, or module-level mutable state. `ctx.rng.fork('roof')` isolates branches.
- **Data only**: blueprints and nodes must survive `JSON.parse(JSON.stringify(x))`; integer voxel coordinates for boxes and cells.
- **Named parts** ("walls", "roof", "door"), so an AI can edit one of them. Prefer few large ops (box with `hollow`, `repeat`, `mirror`) over thousands of `cells`.
- **Order**: parts compile in the order they were first created. Resuming an earlier part adds its operations before the later parts, so put final carves in a part of their own (`openings`).
- **Anchors** in voxels for what a game needs: `door`, `seat`, `bed`, `light`, `storage`, `interact`, `spawn`, `work`.
- **Footprint** must contain the whole model/composition (eaves and yard included; 0.3 m tolerance). Composers never overlap solid pieces and leave paths at least 1.2 m wide.
- **Composers**: child ids are readable and unique among siblings (`house-3`, `barn`); every child has explicit `params.seed`. For repeated pieces use few seeds (1 to 6), because equal asset + params share one geometry. Put `snap: true` on pieces that stand on the ground, flatten the yard with a `terrain` edit with falloff, and connect with `path` edits. Use `ctx.footprintOf(id, params)` for spacing: it returns null when the generator is not registered, and then the piece must be skipped or have a fallback.
- **Slopes**: `followsGround: true` on a model bends it along X with the ground (fences, hedges); `'area'` lays it as a carpet (grass). Small props and plants placed by a composer are moved up to 3.5 m by `src/scene/settle.ts` when the ground would hide them, and compact groups (up to 9 m) get level ground.
- **Params**: few and meaningful (3 to 10), metres instead of voxels, every one with a description. Offer 2+ `presets`. Descriptions tell an AI when to choose the generator.
- **Budget**: model up to 60k triangles and 300 ms to build (furniture 6k), composer up to 1 s without counting models.
- Module-specific textures: `defineTexture` in `src/<module>/textures.ts`. Existing ones: `src/textures/library.ts`.

## Checking your work

```sh
npx tsx scripts/preview.ts previews/tmp/x.png 'house:{"seed":3}' 'house:{"preset":"stone"}'   # then look at the PNG
npx tsx scripts/preview.ts previews/tmp/in.png house --cut 2.2 --el 60                          # inside
MODULE=structures npx vitest run tests/generators.test.ts                                        # contract tests of a module
npx tsc --noEmit | grep src/structures
```

## Generator ids shared between modules

Modules refer to each other only by these ids. The owner must provide them with at least the params listed; extra ids are welcome.

| Owner | Ids |
|---|---|
| nature | models: `tree` {species: oak, birch, pine, palm, willow, autumn, cherry, dead, jungle, acacia; height}, `bush` {style}, `rock` {size, style}, `grass-tuft`, `grass-field` {height, style, density}, `flowers`, `fern`, `mushroom`, `reeds`, `cactus`, `fallen-log`, `stump`, `crystal-cluster` {color}, `hedge` {length, height}, `cave-entrance`; composers: `grove` {radius, species, density}, `cave` |
| pois (props) | `barrel`, `crate`, `sack`, `cart`, `fence` {length, style}, `fence-gate`, `lamp-post`, `signpost`, `bench`, `campfire`, `tent` {style}, `haystack`, `banner` {color}, `gravestone`, `statue`, `fountain` {radius}, `bridge` {length, width, style}, `crop-field` {width, depth, crop}, `woodpile`, `market-stall` {goods}, `scarecrow`, `boat`, `dock` {length, width} |
| structures | `well`, `house` {width, depth, floors, style, roof}, `townhouse` {width, depth, floors}, `cottage`, `manor`, `tavern`, `shop` {trade}, `blacksmith`, `bakery`, `warehouse`, `barn`, `stable`, `windmill`, `watermill`, `church`, `town-hall`, `guild-hall`, `lighthouse`; composer `furnished-building` {building, params} |
| interiors | furniture: `table`, `chair`, `stool`, `bed`, `wardrobe`, `chest`, `bookshelf`, `shelf`, `desk`, `fireplace`, `stove`, `counter`, `rug` {width, depth}, `chandelier`, `candle`, `barrel-rack`, `throne`, `anvil`, `workbench`, `weapon-rack`, `altar`, `pew`...; composer `room` {type, width, depth}: furnishes a rectangle whose door is at the middle of the +Z side, no walls |
| fortress | models: `wall-segment` {length, height, thickness, style}, `wall-tower` {radius, height, style, shape}, `gatehouse` {width, height, style}, `keep`, `barracks`, `watchtower`, `palisade` {length, height}, `drawbridge`, `ballista`; composers: `fortress`, `town-wall` {width, depth, gates, towers, style} |
| settlements | composers: `village`, `town`, `city` {width, depth, ...}, `city-block`, `plaza` {size, center}, `harbor` |
| pois | composers: `farm`, `mine`, `sawmill`, `hunter-camp`, `bandit-camp`, `sanctuary`, `ruins`, `graveyard`, `watchtower-post`, `inn-stop`, `fishing-hamlet`, `trading-post`, `quarry`, `stone-circle`, `dungeon`, `battlefield`, `wizard-tower`, `oasis`, `shipwreck` |
| world | `generateWorld(options): WorldDocument`, composer `wilderness` {width, depth, biome, density} |
| worldmap | composer `world-map` {seed, format, climate, size, landmarks...}, models `map-*` (miniatures) |

## Movement, glass, collision and ground

- **Movement**: `.motion({ kind: 'spin', axis, center, speed })` (also `flame`, `hang`, `flag`, `float`) after `.part(name)`. Fire needs nothing: glowing voxels of parts named `flame`, `fire`, `torch` or `candle` flicker. Anchors of kind `smoke` and `spray`, and lights named `fire`, give off particles; add them only while the thing is lit.
- **Glass**: `window_glass` / `window_glass_lit`, or any texture with `glass: true`. Only in thin panes, with a hollow room behind.
- **Collision**: voxel by voxel, from the model itself. Leaves, crops and flames are soft by part name; override with `.solid(true | false)`. Nothing may stand in the first metre behind or in front of a door.
- **Ground**: buildings and large props get their own level pad with a soft border, so composers should not flatten hard. When a site needs calmer ground use `{ type: 'flatten', area: roundedArea(...), falloff: 'auto', keep: 0.4 }`: `auto` fits the border to the height difference and returns to the natural banks beside rivers.
