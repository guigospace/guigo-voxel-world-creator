# Building kit

Functions that draw one element each on a `BuildingKit`. All numbers are **voxels of 0.1 m** (`k.v(2.4)` = 24). Storey 28, normal door 12 x 21, ground floor surface at y = 2.

```ts
import { conditionParam, defineBuilding, even, litParam, metresParam, styleParam } from './kit/define.js';
import { startKit } from './shared/start.js';

export const chapel = defineBuilding({            // like defineModel, but build returns the kit
  id: 'chapel', name: 'Chapel', description: '...', tags: ['...'],
  params: { width: metresParam(7, 5, 10, 'Width in metres'), style: styleParam('stone'), condition: conditionParam, lit: litParam },
  footprint: (p) => ({ width: p.width + 1.4, depth: 10.6, height: 9 }),
  build(p, ctx) {
    const k = startKit('Chapel', ctx, p, { window: 'stained' });          // style + overrides
    const m = k.mass({ width: even(p.width), depth: 80, z: -6, floors: 1 }); // 1. every mass first
    foundation(k, m); walls(k, m);
    layoutRooms(k, m, { types: [['chapel']], split: false, door: { arched: true, lantern: true } }); // 2. floors, stairs, front door, rooms
    const info = roof(k, m, { ridge: 'z' });                              // 3. roofs, then chimneys and dormers
    roofChimney(k, m, 0.8, 0.3); rafters(k, m, info);
    dress(k, m); windowsAround(k, m);                                     // 4. framing and windows last: they avoid what is reserved
    return k;
  },
});
```

Export it from `catalog.ts`; `interiorRooms` and `furnished-building` then work with no extra code.

| File | What it gives |
|---|---|
| `building.ts` | `BuildingKit` (`mass`, `facade`, `reserve`, `isFree`, `finish`), part order |
| `facade.ts` | `Facade`: draw on any side with `u` (along, left to right seen from outside), `y`, `d` (outwards; 0 = wall face, negative = into the wall): `box`, `carve`, `poly`, `profile`, `disc`, `offset`, `step` for repeats |
| `style.ts` | `makeStyle(id, rng, overrides)`: timber, stone, brick, log, plaster, adobe, nordic, elegant |
| `walls.ts` | `walls`, `foundation`, `bays` (odd grid shared by posts, windows and doors), `timberFrame`, `cornerPosts`, `quoins`, `logCorners`, `band`, `brace`, `dress` (framing of the style) |
| `windows.ts` | `windowAt`, `windowRow`, `windowsAround`; 8 window styles, shutters, flower boxes, lit panes |
| `doors.ts` | `door` (single, double, arched, crossed, folded outside, on upper floors), `lantern`, `crossBoards` |
| `floors.ts` | `floors`, `stairs` (straight, stacked, with railings), `partition`, `passage` between masses |
| `rooms.ts` | `layoutRooms` (complete interior), `splitPlan`, `joinWing`, `addRoom` |
| `roofs.ts` | `roof` (gable, hip, gambrel, pyramid, flat; swept eaves; `ends`, `flush`), `dormers`, `steppedGable`, `rafters` |
| `round.ts` | `roundTower`, `roundFloor`, `spiralStairs`, `coneRoof` |
| `towers.ts` | `belfry`, `clock`, `roseWindow`, `buttresses` |
| `extras.ts` | `porch`, `balcony`, `awning`, `hangingSign`, `wallSign` (`SIGN_ICONS`), `banner`, `ivy`, chimneys, `jettyBrackets` |
| `sheds.ts`, `props.ts` | `openShed`, `forgeHearth`; crates, barrels, goods, tables, hay, anvil |
| `decay.ts` | `condition` worn and ruined, applied by `finish` |

Rules that avoid surprises:

- Parts are sorted by `PART_ORDER` when finished, so a carve only affects parts drawn before its own.
- Wings overlap the main wall by the wall thickness (2). Use `joinWing` for one big room or `passage` for a doorway.
- `roof(..., { ends: { back: n } })` extends or cuts a wing roof where it meets another mass; `flush` closes a side with no overhang.
- Large surfaces cost triangles: use plain colours inside and the `floorboards_*` or `floor_slabs` textures.
