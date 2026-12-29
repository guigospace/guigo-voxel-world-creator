---
name: voxel-world-creator
description: Creates and edits voxel game content with guigo-voxel-world-creator - procedural worlds and terrain, trees, rocks and caves, furniture and rooms, houses and buildings, POIs and dungeons, fortresses, cities, world map dioramas and custom textures - and puts it in Three.js games. Use whenever the user wants scenery, a map, a level, a building, a prop or an environment for a game made with guigo-voxel-engine, or mentions this package or its MCP tools.
---

# Voxel world creator

Do not model from zero what the catalog already has. A world is a JSON document (terrain + nodes `{ asset, params, position, rotation }`); generators turn it into voxels deterministically.

## Choose the door

- **MCP tools available** (`catalog`, `edit_world`, `preview`...): use them to design content. Call `guide("workflow")` once, then follow the loop below.
- **No MCP**: run the CLI from the game's folder: `npx guigo-voxel-world list|describe|preview`.
- **Writing game code**: read [references/game-integration.md](references/game-integration.md).
- **Something the catalog lacks**: blueprint in the document (one-off, no code) or a new generator in TypeScript (reusable, parametric): read [references/new-generators.md](references/new-generators.md).

The full list of generators is in [references/catalog.md](references/catalog.md).

## Loop

1. **Find**: `catalog({ query })`, then `catalog({ id })` for params and presets.
2. **Build**: `create_world` (with `generate` for a complete world), then `edit_world` in batches.
3. **Look**: `preview` the whole, a close-up (`target` + `span`), a plan view (`elevation: 90`) for layouts, `cut_y: 2.2` for interiors. Judge the image: floating or buried pieces, blocked doors, overlaps, empty or repetitive areas, wrong scale.
4. **Fix and look again** until it is right. Only then report it as done.
5. **Deliver**: `inspect_world({ validate: true })`, then `export_world` into the game's assets folder (`json` keeps it editable and small; `glb` for other tools; `data` for collision and anchors).

## Editing: use the cheapest level that solves it

1. another preset or params → 2. `edits` on the node (a few extra voxels, `carve`, `paint`) → 3. `expand` the composer and move or replace its pieces → 4. `detach` a model and rewrite one part with `set_part` → 5. a new blueprint.

Changing the params of an expanded composer regenerates it and discards manual changes inside it: settle params first, details later.

## Conventions

Metres and degrees; X right, Y up, Z forward; models face +Z and stand on y = 0; rotation 90 faces +X. Voxels: 0.05 furniture and props, 0.1 buildings and trees, 0.2 big walls, 0.5 ground. Person 1.75 m, door 1.1 x 2.1 m, storey 2.8 m. The same asset + params share geometry, so vary with a handful of seeds, not hundreds. Texture ids are snake_case, generator ids are kebab-case.
