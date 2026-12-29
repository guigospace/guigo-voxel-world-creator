# Implementation plan

One package, three doors into the same catalog:

| Door | For | Where |
|---|---|---|
| npm package | games (TypeScript/JavaScript, Three.js) | `src/` |
| MCP server + CLI | an AI creating and editing worlds with tools and image previews | `src/mcp/` |
| Skill / Claude Code plugin | teaching the AI when and how to use both | `skills/`, `.claude-plugin/`, `.mcp.json` |

## Core ideas

1. **Everything is data.** A world is a small JSON document: terrain (preset + seed + ordered edits) and nodes (`asset` + `params` + position). Nothing generated is stored, so documents stay small and an AI can read and change them.
2. **Two kinds of generator.** A *model* returns a `Blueprint` (named parts made of voxel operations). A *composer* returns nodes that point to other generators, plus terrain edits (yards, roads). A city is a composer of houses; a house is a model.
3. **Ready to use or editable at any level.** Preset → params → extra voxel `edits` on a node → expand a composer and move its pieces → detach a model into a blueprint owned by the document → write a new blueprint/texture/generator.
4. **See the result.** `src/preview` renders PNG in Node with no GPU, so the AI can check what it made.

## Tasks

| # | Task | Owns | Status |
|---|---|---|---|
| 0 | Foundation: contracts, blueprint compiler, textures, scene resolve/editor, preview | `src/core`, `src/textures`, `src/scene`, `src/preview` | done |
| 1 | Terrain and world generation | `src/terrain`, `src/world` | done |
| 2 | Nature and caves | `src/nature` | done |
| 3 | Interiors and furniture | `src/interiors` | done |
| 4 | Buildings | `src/structures` | done |
| 5 | Fortresses | `src/fortress` | done |
| 6 | Props and POIs | `src/pois` | done |
| 7 | Cities | `src/settlements` | done |
| 8 | World map diorama | `src/worldmap` | done |
| 9 | Texture tools, GLB export, Three.js view, visual editor page | `src/export`, `src/render`, `src/textures`, `app` | done |
| 10 | MCP server, CLI, skill, plugin | `src/mcp`, `skills` | done |
| 11 | Integration, full tests, visual review, README | everything | done |

Tasks 1 to 10 run in parallel because each one owns its folders and the modules meet only through generator ids (see `AUTHORING.md`).
