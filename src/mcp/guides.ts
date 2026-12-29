/** Reference texts served by the `guide` tool. */
export const GUIDES: Record<string, string> = {
  workflow: `# Workflow
1. catalog() -> ids; catalog({ id }) -> params and presets. Prefer an existing generator + preset + params over building from zero.
2. create_world (optionally with "generate" for a complete world), or preview({ asset, params }) to look at one piece.
3. edit_world with a batch of operations. Everything in a batch is one undo step, all or nothing.
4. preview the result and LOOK at it: general view, then a close-up (target + span), then a plan view (elevation 90) for layouts, cut_y for interiors. Fix and repeat.
5. inspect_world({ validate: true }), then export_world.

Axes: X right, Y up, Z forward. Metres and degrees. Models face +Z, rotation 90 faces +X. A house facing a road that passes at larger Z needs rotation 0.
Levels of editing, from cheapest: preset -> params -> node "edits" (extra voxels) -> expand a composer and change its pieces -> detach a model and edit its parts -> write a new blueprint.
Paths: "village/house-3". Editing a path inside a composer expands it automatically; changing the params of the composer afterwards regenerates it and discards those manual changes.`,
  blueprints: `# Blueprints: { "voxelSize": metres, "parts": [{ "name", "ops": [...] }], "anchors": [{ "name", "kind", "position", "facing" }] }
Voxel coordinates are integers. Pivot at the origin: centre the model on x = z = 0, base at y = 0, front to +Z. voxelSize: 0.05 furniture/props, 0.1 buildings/trees, 0.2 big walls.
Common fields: "tex" (texture id, "#RRGGBB" or { id, tint, shade, scale, mapping }), "mode": add (default) | fill (only empty cells) | paint (only existing) | carve (erase, no tex), "glow", "mirror": x|z|xz (across the origin), "repeat": { count, step: [x,y,z] }.
- { "op":"box", "from":[x,y,z], "to":[x,y,z], "hollow":n }  "to" is exclusive; hollow = shell thickness
- { "op":"cylinder", "base":[x,y,z], "height":n, "radius":r, "radiusTop":r, "axis":"x|y|z", "hollow":n }  cone with radiusTop 0
- { "op":"ellipsoid", "center":[x,y,z], "radius":[x,y,z], "noise":0.3, "noiseScale":3.5 }  noise makes foliage and rocks
- { "op":"line", "from":[..], "to":[..], "r0":1, "r1":0.5 }   { "op":"curve", "points":[[..],[..]], "r0":1, "r1":0.5 }
- { "op":"extrude", "axis":"y", "points":[[x,z],...], "start":0, "end":5 }  polygon planes: y->[x,z], z->[x,y], x->[z,y]
- { "op":"roof", "style":"gable|hip|pyramid|shed", "from":[x,z], "to":[x,z], "y":n, "rise":n, "ridge":"x|z", "thickness":2, "gableTex":"..." }
- { "op":"cells", "cells":[[x,y,z],...] }  for small details only
Example, a stool: { "voxelSize":0.05, "parts":[{ "name":"legs","ops":[{"op":"box","from":[2,0,2],"to":[4,8,4],"tex":"oak_beam","mirror":"xz"}] },{ "name":"seat","ops":[{"op":"box","from":[-4,8,-4],"to":[4,10,4],"tex":"oak_planks"}] }] }
Hollow rooms: box with hollow, then carve doors and windows. Later operations win.
Per part or op, "motion": { "kind":"flame" | "hang" (cloth from its top) | "flag" (from its pole) | "float" } or { "kind":"spin", "axis":"x|z", "center":[x,y,z] voxels, "speed": degrees/s }. Glowing voxels in parts named flame, fire, torch or candle flicker by themselves.
Per part, "solid": false lets characters through (parts named leaves, needles, crops... already do) and true makes leaves solid. Transparent panes: texture window_glass.`,
  terrain: `# Terrain: { "preset", "seed", "size":[x,z], "voxelSize":0.5, "params":{} }, centred on the origin; presets in catalog({ terrain: true }).
Edits run in order (metres). area = { "shape":"circle","x","z","radius" } | { "shape":"rect","x","z","width","depth","rotation" } | { "shape":"polygon","points":[[x,z],...] }; falloff = soft border in metres.
- { "type":"flatten", "area", "height"?, "falloff": metres | "auto" (no cliffs), "keep"?: 0-1 share of the relief to keep }   { "type":"raise", "area", "amount", "falloff" } (negative digs)
- { "type":"paint", "area", "texture" }   { "type":"path", "points":[[x,z],...], "width":3, "texture":"dirt_path", "smooth":true }
- { "type":"river", "points", "width", "depth" }   { "type":"tunnel", "points":[[x,y,z],...], "radius" } (cave through the ground)
- { "type":"cave", "points":[[x,y,z],...] on the floor, "radius":[...], "height":[...], "seed", "roughness":0-1 } (natural galleries and halls; the asset mountain-cave plans them by itself: put it with snap at the foot of a slope, hill at -Z)
  Generated worlds dig caves into their hillsides: generate.caves = how many, 0 = none; terrain "mountains" has the most room.
- { "type":"hollow", "area", "floor":y, "ceiling":y } (cellar or room under the ground; the surface above stays)
Composers bring their own flattening and roads; nodes with snap follow the final ground. fence and hedge bend with slopes; small props of composers move a little to where the ground does not hide them.
Meadows: asset grass-field (tall or short dense grass, follows the ground, leaves roads and buildings free); the wilderness composer adds them by itself, param "meadows" 0-3.
Beyond the map: { "op":"set_backdrop", "backdrop":{ "distance":420, "hills":34, "trees":1, "undergrowth":1 } } continues the landform with woods and water, scenery without collision. Generated worlds have it; look at it with preview({ world, backdrop: true }).
Weather: { "op":"set_weather", "weather":{ "kind":"normal|sunny|cloudy|rain|storm|snow|sandstorm", "hour":0-24, "dayLength":seconds of a day (0 = still), "intensity":0-1 } }. The game draws it with createAtmosphere; previews always show clear daylight.
Furniture: settlements, sites and fortresses furnish their buildings (param "interiors"); a building placed by itself is empty, use furnished-building for it.`,
  textures: `# Textures: { "id":"snake_case", "pattern", "colors":["#RRGGBB",...], "accent"?, "options"?, "mapping"?: "wall|top|topRotated", "glow"?: bool, "glass"?: bool (transparent) }
textures() lists ids, textures({ patterns: true }) lists patterns with options (sizes in voxels). 3 or 4 close tones look better than one flat colour; keep contrast between tones low and use accent for joints.
Pixel art: pattern "image", options { "width": n, "pixels": ["#RRGGBB", ...] } row by row from the top. From a PNG file: texture_from_png.
Variation without a new texture: { "id":"stone_bricks", "tint":"#C8B090", "shade":0.9, "scale":2 }.`,
};
