# Using worlds in a Three.js game

```sh
npm install three@0.187 github:guigospace/guigo-voxel-engine#v0.4.1 <path>/guigo-voxel-world-creator-0.1.0.tgz
```
The package is not on npm: create the `.tgz` with `npm pack` in its folder. If it is missing, ask the user where the project is.

`three` and the engine are peer dependencies: keep a single copy of each (`npm ls three`).

## Show a world

```ts
import { loadWorld } from 'guigo-voxel-world-creator';
import { createWorldView } from 'guigo-voxel-world-creator/render';
import saved from './worlds/village.world.json';

const view = createWorldView(loadWorld(saved));
scene.add(view.group);                       // renderer belongs to the game; lights and sky: see Weather
renderer.setAnimationLoop((ms) => { view.update(camera, ms / 1000); renderer.render(scene, camera); });
```
`update` is required every frame: it chooses levels of detail. Games should pass `{ instanceFrom: 1 }`: every model then shares a few draw calls, which is many times cheaper than one mesh per model. Large worlds: `await createWorldViewAsync(doc, { onProgress })`.
Big single models (a cavern, a castle): `{ chunks: 16 }` draws only the 16 m blocks in sight and simplifies the far ones; `getObject(path)` is then the parent of the blocks.

| Need | Call |
|---|---|
| ground height for a character | `view.heightAt(x, z)` |
| what was clicked | `view.pick(raycaster)` -> `{ path, point }` |
| hide / take out a piece (open a chest, cut a tree) | `view.setVisible(path, false)`, `view.extract(path)` |
| change the world while playing | edit with `WorldEditor`, then `view.setDocument(editor.doc)` (rebuilds only what changed) |
| one object, no world | `createAssetObject('chest', { open: true })` |
| scenery beyond the edge of the map | `doc.backdrop` = `{ distance, hills, trees, undergrowth }` (`{}` = defaults); `generateWorld` sets it, `backdrop: false` leaves it out. The view draws it; `createWorldView(doc, { backdrop: false })` hides it and `true` forces it. No collision. Fog should end before `distance` (420 m) and the camera `far` after it. Own renderer: `buildBackdrop(terrain, spec)` gives plain geometries |
| tall grass | asset `grass-field` { height, style, density }, or `nature: { meadows: 0-3 }` in `generateWorld`; no collision, sways with the `wind` of the view |
| free memory | `view.dispose()` |

Fire, smoke, sparks, cloth, sails, water wheels, fountains and boats move by themselves with the time given to `update`; turn smoke, sparks and drops off with `effects: false`. Window glass is transparent up close.

## Weather, day and night

```ts
import { createAtmosphere } from 'guigo-voxel-world-creator/render';
const air = createAtmosphere(scene, {
  ...doc.weather, renderer,                    // renderer: shadows on, renewed every 2nd frame
  lamps: () => view.lights(),                  // the 3 nearest shine at night
  cover: (x, z) => Math.max(terrain.height(x, z), solids.support(x, z, 0.1, Infinity)), // rain stops at roofs
  onLightning: (metres) => playThunder(metres / 340),
});
air.update(dt, camera, player.position); view.setWind(air.wind); view.update(camera, seconds); // every frame, then render
air.setWeather('snow', { intensity: 0.7 }); air.setHour(21); air.dayLength = 600; air.strike();
```
Kinds: normal, sunny, cloudy, rain, storm, snow, sandstorm. It brings sun, moon, ambient light, sky and `scene.fog`: do not add your own. Snow, wetness and sand on surfaces are shared by all views of the page; draw icons inside `withDrySurfaces(() => ...)`. In the document: `weather: { kind, intensity, hour, dayLength }`.

## Many lamps that never move

Each real light costs in every pixel. Bake the fixed ones into a light volume: two texture lookups, with any number of lamps. Keep 1 or 2 real lights for a torch in the hand or a spell.

```ts
import { LightVolume } from 'guigo-voxel-world-creator/render';
const volume = await LightVolume.create({
  min: [-50, 0, -50], size: [100, 40, 100],    // world metres; the default cell of 1 m takes 12 bytes per cubic metre
  lights: view.lights().map((l) => ({ position: l, color: l.color ?? '#ff9a45', intensity: 30, distance: 17, decay: 1.5, flame: true })),
  blocked: (x, y, z) => solids.contains(x, y, z), // optional: walls hold the light back
});
volume.apply(scene);                           // again for what is created later (enemies, chests) and after view.setDocument
volume.update(seconds);                        // every frame: flames tremble
```
It gives no shine and no sharp shadows. Full example: `examples/rift-dungeon`.

## Furniture

Buildings of settlements, sites and fortresses are `furnished-building` nodes: `<id>/shell` plus `<id>/room-*`. Param `interiors` of the settlement: auto, all, public, none. Furniture is drawn up to 32 m away and collides like the rest.

## Walking character

`createCollisionWorld` is exact to the voxel: doors stay open, floors are where they are drawn, leaves and flowers do not collide. The ground is separate.

```ts
import { createCollisionWorld, createTerrain, resolveScene } from 'guigo-voxel-world-creator';

const scene = resolveScene(doc), terrain = createTerrain(scene.terrain!.spec), solids = createCollisionWorld(scene.models);
// after moving, feet at y: STEP 0.45 climbs stairs and thresholds
[x, z] = solids.pushOut(x, z, 0.26, y + 0.45, y + 1.6);
const floor = Math.max(terrain.floorBelow(x, y + 0.45, z), solids.support(x, z, 0.16, y + 0.45));
```
`floorBelow` and `ceilingAbove` of the terrain know caves and buried dungeons; `height` is always the surface. Dungeons: 1.3 m free under a portcullis, so the character must crouch (use a lower `head`); doors with the tag `closed` are solid until `remove(path)`. In `createAtmosphere` pass `underground: (x, y, z) => isUnderground(terrain, x, y, z)`: no sun or rain below and the torches shine.

Worlds have walkable caves (`caves` option, nodes `mountain-cave`); lamps carry a `color`, so crystals and mushrooms light them in blue or red.

Also `ceiling` (jumps), `contains` (camera), `remove(path)` (a felled tree, an opened door). Loading bar: iterate `new CollisionWorld().add(scene.models)`. Prefer this to the boxes of `sceneData`, which are for physics engines.

## Gameplay data

`sceneData(doc)` (or MCP export `data`) gives plain JSON: collision boxes per model, anchors in world metres (`door`, `seat`, `bed`, `light`, `storage`, `spawn`...) and, with `grid`, heights and walkable cells for pathfinding. Compute it once at build time for big worlds.

## Generate and edit in code

```ts
import { generateWorld, WorldEditor, saveWorld } from 'guigo-voxel-world-creator';

const doc = generateWorld({ seed: 7, size: 256, terrain: 'hills', settlements: { village: 1 }, pois: ['farm', 'mine'], rivers: 1 });
const editor = new WorldEditor(doc);
const house = editor.add({ asset: 'house', params: { floors: 2 }, position: [10, 0, 5], rotation: 90 });
editor.update(house, { params: { roof: 'hip' } });
editor.editTerrain({ type: 'raise', area: { shape: 'circle', x: 40, z: 0, radius: 12 }, amount: 6, falloff: 10 });
editor.undo();
localStorage.setItem('world', saveWorld(editor.doc));
```
Same seed and options give the same world, so a save can hold only the seed plus the player's edits.

## Campaign map

`createWorldMap(params)` returns sites, roads and regions for the same params as the `world-map` composer; `findRoute(map, a, b)` for travel, `siteAt(map, x, z)` for clicks and `generateWorld(worldFromSite(map, id))` for the playable local map of a site.

## With the character and creature creators

They share the engine, scale and axes (+Z front): place the character at `[x, view.heightAt(x, z), z]`.

A complete working example (character, collision, stairs, swimming, follow camera) is in the package repository: `examples/walking-girl/src`. Copy its `player.ts` instead of writing movement from zero.
