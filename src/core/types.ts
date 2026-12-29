/**
 * Shared contracts. Everything here is plain JSON-serializable data except the generator definitions.
 *
 * Units and axes: metres and degrees in scene space, integers in voxel space.
 * X right, Y up, Z forward. Every model faces +Z ("front") and stands on y = 0, centred on x = z = 0.
 */

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type Vec2 = [number, number];
export type Vec3 = [number, number, number];
export type RGB = [number, number, number];

// ---------------------------------------------------------------- textures

/** How a texture is projected: `wall` u=x+z v=y, `top` u=x v=z, `topRotated` u=z v=x, `auto` = the texture's default. */
export type TextureMapping = 'auto' | 'wall' | 'top' | 'topRotated';

/** Texture reference with per-use adjustments. */
export interface TextureUse {
  /** Registered texture id or `#RRGGBB`. */
  id: string;
  /** Multiplies the colour (`#RRGGBB`). */
  tint?: string;
  /** Brightness factor, 1 = unchanged. */
  shade?: number;
  /** Pattern size multiplier, 1 = unchanged. */
  scale?: number;
  mapping?: TextureMapping;
}
/** `"oak_planks"`, `"#A0703A"` or an object with adjustments. */
export type TextureRef = string | TextureUse;

/** JSON description of a texture; see `src/textures/patterns.ts` for the available patterns and options. */
export interface TextureDefinition {
  id: string;
  description?: string;
  tags?: string[];
  pattern: string;
  /** Main colours, `#RRGGBB`. Meaning depends on the pattern (usually variation tones of the main material). */
  colors: string[];
  /** Secondary colour: mortar, gaps, grain, veins... */
  accent?: string;
  /** Pattern-specific numbers, strings and arrays (all measured in voxels). */
  options?: Record<string, JsonValue>;
  mapping?: Exclude<TextureMapping, 'auto'>;
  /** Unlit material (lamps, lava, magic). */
  glow?: boolean;
  /** See-through material (windows). Strong colours are less transparent: stained glass. */
  glass?: boolean;
}

/**
 * How voxels move in a WorldView. Everything else (exports, previews, colliders) sees them still.
 * flame: flickers (each separate flame on its own); hang: cloth fixed at the top; flag: cloth fixed at its pole;
 * spin: turns around the axis through `center` (voxels) at `speed` degrees per second; float: rocks on the water.
 */
export type Motion =
  | { kind: 'flame' } | { kind: 'hang' } | { kind: 'flag' } | { kind: 'float' }
  | { kind: 'spin'; axis: 'x' | 'z'; center: Vec3; speed: number };

// ---------------------------------------------------------------- blueprints (voxel models)

/** `add` replaces voxels, `fill` only writes empty cells, `paint` only recolours existing cells, `carve` erases. */
export type OpMode = 'add' | 'fill' | 'paint' | 'carve';

export interface OpCommon {
  /** Required unless mode is `carve`. */
  tex?: TextureRef;
  mode?: OpMode;
  /** Force the unlit material. */
  glow?: boolean;
  /** Movement of these voxels. Glowing voxels of parts named flame, fire, torch or candles flicker by themselves; `null` stops that. */
  motion?: Motion | null;
  /** Mirrored copy across x = 0 (`x`), z = 0 (`z`) or both (`xz`, four copies). */
  mirror?: 'x' | 'z' | 'xz';
  /** Repeats the shape `count` times, moving by `step` voxels each time. */
  repeat?: { count: number; step: Vec3 };
}
/** Box from `from` (inclusive) to `to` (exclusive). `hollow` keeps only a shell this many voxels thick. */
export interface BoxOp extends OpCommon { op: 'box'; from: Vec3; to: Vec3; hollow?: number }
/** `noise` roughens the surface: 0.3 is organic, 0.6 very irregular. */
export interface EllipsoidOp extends OpCommon {
  op: 'ellipsoid'; center: Vec3; radius: Vec3; noise?: number; noiseScale?: number; noiseSeed?: number;
}
/** Cylinder or cone along `axis` (default y): `base` is the centre of the first disc. */
export interface CylinderOp extends OpCommon {
  op: 'cylinder'; base: Vec3; height: number; radius: number; radiusTop?: number; axis?: 'x' | 'y' | 'z'; hollow?: number;
}
/** Tube between two points, radius r0 to r1. */
export interface LineOp extends OpCommon { op: 'line'; from: Vec3; to: Vec3; r0: number; r1?: number }
/** Tube through many points, radius r0 to r1. */
export interface CurveOp extends OpCommon { op: 'curve'; points: Vec3[]; r0: number; r1?: number }
/**
 * Polygon extruded along `axis` from `start` (incl.) to `end` (excl.).
 * Polygon plane: axis y -> [x, z]; axis z -> [x, y]; axis x -> [z, y].
 */
export interface ExtrudeOp extends OpCommon { op: 'extrude'; axis: 'x' | 'y' | 'z'; points: Vec2[]; start: number; end: number }
/**
 * Roof over the rectangle `from`..`to` ([x, z], exclusive end) starting at height `y`.
 * `rise` is the total height. `ridge` is the direction of the gable ridge. `thickness` leaves the attic empty.
 * `gableTex` closes the triangular walls of a gable roof.
 */
export interface RoofOp extends OpCommon {
  op: 'roof'; style: 'gable' | 'hip' | 'pyramid' | 'shed'; from: Vec2; to: Vec2; y: number; rise: number;
  ridge?: 'x' | 'z'; thickness?: number; gableTex?: TextureRef;
}
/** Explicit cells. */
export interface CellsOp extends OpCommon { op: 'cells'; cells: Vec3[] }

export type VoxelOp = BoxOp | EllipsoidOp | CylinderOp | LineOp | CurveOp | ExtrudeOp | RoofOp | CellsOp;

/** Named group of operations, so a person or an AI can edit "roof" or "door" without touching the rest. */
export interface BlueprintPart {
  name: string; ops: VoxelOp[];
  /** Movement of the whole part. */
  motion?: Motion;
  /** false = people walk through it. Leaves, flowers, grass and crops are not solid by default. */
  solid?: boolean;
  /** 'near' = left out when seen from afar and in light exports. */
  detail?: 'near';
}

/** Useful point of a model, in voxels: door, seat, bed, light, spawn, interact... `facing` in degrees (0 = +Z). */
export interface Anchor { name: string; kind: string; position: Vec3; facing?: number; /** Colour of a `light`, `#RRGGBB`. Default warm fire. */ color?: string }

/** Editable voxel model. Voxel (0,0,0) occupies [0, voxelSize] on each axis; the pivot is the origin. */
export interface Blueprint {
  name?: string;
  /** Voxel edge in metres. */
  voxelSize: number;
  parts: BlueprintPart[];
  anchors?: Anchor[];
  /** Bends the model so it follows uneven ground. Filled in by `resolveScene` for generators with `followsGround`. */
  drape?: Drape;
}
/**
 * Without `rows`: heights in metres every `step` metres along X, centred on x = 0, with straight lines between them.
 * With `rows`: a grid of `step` metre cells, row after row along Z, centred on the pivot; null = nothing grows there.
 */
export interface Drape { step: number; heights: (number | null)[]; rows?: number }

// ---------------------------------------------------------------- terrain

export type Shape2D =
  | { shape: 'circle'; x: number; z: number; radius: number }
  | { shape: 'rect'; x: number; z: number; width: number; depth: number; rotation?: number }
  | { shape: 'polygon'; points: Vec2[] };

/** Level rectangle for one building. Without `height`, uses the ground in front of its door (+Z side). */
export interface Pad { x: number; z: number; width: number; depth: number; rotation?: number; height?: number }

/** Terrain edits, applied in order. Coordinates in metres. `falloff` = width in metres of the soft border outside the shape. */
export type TerrainEdit =
  /**
   * Levels the area. Without `height`, uses the terrain height at the centre of the shape.
   * `falloff: "auto"` makes the border as wide as the height difference needs, so no cliff appears, and lets shores keep their slope.
   * `keep` (0 to 1, default 0) preserves that share of the natural relief: 0.4 = gentle ground instead of a table.
   */
  | { type: 'flatten'; area: Shape2D; height?: number; falloff?: number | 'auto'; keep?: number }
  /** Level ground under buildings, blended together with soft borders. `resolveScene` adds one for the buildings of the document. */
  | { type: 'pads'; pads: Pad[] }
  /** Adds `amount` metres (negative digs). */
  | { type: 'raise'; area: Shape2D; amount: number; falloff?: number }
  /** Changes only the surface texture. */
  | { type: 'paint'; area: Shape2D; texture: TextureRef; falloff?: number }
  /** Road: paints and smooths the ground along the line. Never raises a road out of deep water. */
  | { type: 'path'; points: Vec2[]; width: number; texture: TextureRef; smooth?: boolean }
  /** Digs a river bed below the water level. */
  | { type: 'river'; points: Vec2[]; width: number; depth?: number }
  /** Hollow tunnel through the ground (cave). Points are [x, y, z] in scene metres. */
  | { type: 'tunnel'; points: Vec3[]; radius: number; texture?: TextureRef }
  /**
   * Natural cave: galleries with uneven walls, floor and ceiling. Points are [x, y, z] on the FLOOR in scene metres; `radius` (half width)
   * and `height` are one number or one per point, so a gallery opens into halls. Edits with the same `seed` and `origin` join into one cave.
   */
  | { type: 'cave'; points: Vec3[]; radius: number | number[]; height: number | number[]; seed?: number; /** 0 = smooth, 1 = very rough. Default 0.5. */ roughness?: number; origin?: { x: number; z: number; rotation?: number; scale?: number }; texture?: TextureRef; floor?: TextureRef }
  /** Room under the ground (cellar, dungeon) between two heights in scene metres. The surface above stays as it is. */
  | { type: 'hollow'; area: Shape2D; floor: number; ceiling: number; texture?: TextureRef };

/** Deterministic terrain: preset + seed + adjustments + ordered edits. The heights are never stored. */
export interface TerrainSpec {
  /** Terrain preset id, see `listTerrainPresets()`. `flat` always exists. */
  preset: string;
  seed: number;
  /** Width (x) and depth (z) in metres, centred on the origin. */
  size: Vec2;
  /** Ground voxel edge in metres (default 0.5). */
  voxelSize?: number;
  /** Preset parameter overrides. */
  params?: Record<string, JsonValue>;
  edits?: TerrainEdit[];
}

export type BiomeId = string;

/** Queries over a terrain with all its edits applied. */
export interface TerrainSampler {
  readonly spec: TerrainSpec;
  /** Water surface height in metres, or null for a terrain without water. */
  readonly waterLevel: number | null;
  /** Ground surface height in metres (snapped to the ground voxel). */
  height(x: number, z: number): number;
  isWater(x: number, z: number): boolean;
  biome(x: number, z: number): BiomeId;
  texture(x: number, z: number): TextureRef;
  /** Steepness: metres of rise per metre around the point. */
  slope(x: number, z: number): number;
  inBounds(x: number, z: number): boolean;
}

// ---------------------------------------------------------------- scene document

export interface SceneNode {
  /** Unique among siblings; the full address is the path "city/house-3". No slashes. */
  id: string;
  name?: string;
  /** Registered generator (model or composer). */
  asset?: string;
  /** Or a blueprint stored in `doc.blueprints`. */
  blueprint?: string;
  params?: Record<string, JsonValue>;
  /** Metres, relative to the parent. */
  position: Vec3;
  /** Degrees around Y, counter-clockwise seen from above; 0 faces +Z, 90 faces +X. */
  rotation?: number;
  scale?: number;
  /** When true the node sits on the terrain: position[1] is an offset above the ground. */
  snap?: boolean;
  /** Id of an earlier sibling this stands on: `position[1]` is measured from its base (rooms inside a building). */
  on?: string;
  tags?: string[];
  /** Extra voxel operations applied over the generated model. */
  edits?: VoxelOp[];
  /** Materialised children. Absent on a composer = generated on demand from params. */
  children?: SceneNode[];
  /** Terrain edits owned by this group (metres, local to the node). */
  terrain?: TerrainEdit[];
}

/** Scenery beyond the edge of the map: the landform goes on, with woods, bushes, rocks, grass, rivers and sea. `{}` = defaults. */
export interface BackdropSpec {
  /** Metres of scenery beyond each edge (default 420). */
  distance?: number;
  /** Height in metres of the hills that close the horizon (default 34; 0 = none). Open sea stays open. */
  hills?: number;
  /** Amount of trees, 1 = like the map, 0 = none. */
  trees?: number;
  /** Amount of bushes, rocks and grass near the map (default 1, 0 = none). */
  undergrowth?: number;
}

export type WeatherKind = 'normal' | 'sunny' | 'cloudy' | 'rain' | 'storm' | 'snow' | 'sandstorm';
/** Sky and weather of the world. Every field is optional: a normal day at 10 in the morning. */
export interface WeatherSpec {
  kind?: WeatherKind;
  /** 0 to 1 (default 1): strength of the weather. */
  intensity?: number;
  /** 0 to 24 (default 10). */
  hour?: number;
  /** Seconds that a whole day lasts; 0 = the hour stands still (default). */
  dayLength?: number;
}

export interface WorldDocument {
  format: 'guigo-voxel-world';
  version: 1;
  name: string;
  seed: number;
  terrain?: TerrainSpec;
  nodes: SceneNode[];
  /** Country around the map, to be looked at only. Needs a terrain; absent = the map ends at its edge. */
  backdrop?: BackdropSpec;
  /** Weather and hour in which the world opens. */
  weather?: WeatherSpec;
  /** Custom editable models, by id. */
  blueprints?: Record<string, Blueprint>;
  /** Custom textures. */
  textures?: TextureDefinition[];
  meta?: Record<string, JsonValue>;
}

// ---------------------------------------------------------------- generators

export type Category =
  | 'nature' | 'cave' | 'furniture' | 'interior' | 'prop' | 'building' | 'poi'
  | 'fortress' | 'city' | 'world' | 'worldmap' | 'custom';

interface ParamBase { description: string }
export interface NumberParam extends ParamBase { type: 'number' | 'int'; default: number; min: number; max: number }
export interface BooleanParam extends ParamBase { type: 'boolean'; default: boolean }
export interface EnumParam<T extends string = string> extends ParamBase { type: 'enum'; default: T; options: readonly T[] }
export interface TextureParam extends ParamBase { type: 'texture'; default: TextureRef }
export interface StringParam extends ParamBase { type: 'string'; default: string }
/** Free-form JSON; document the expected shape in `description`. */
export interface JsonParam extends ParamBase { type: 'json'; default: JsonValue }
export type ParamSpec = NumberParam | BooleanParam | EnumParam | TextureParam | StringParam | JsonParam;
export type ParamSchema = Record<string, ParamSpec>;

export type ParamValue<S extends ParamSpec> =
  S extends NumberParam ? number :
  S extends BooleanParam ? boolean :
  S extends EnumParam<infer T> ? T :
  S extends TextureParam ? TextureRef :
  S extends StringParam ? string : JsonValue;
export type ParamValues<P extends ParamSchema> = { [K in keyof P]: ParamValue<P[K]> };

/** Size in metres, unrotated, centred on the pivot. */
export interface Footprint { width: number; depth: number; height?: number }

interface GeneratorBase<P extends ParamSchema> {
  /** kebab-case, unique. */
  id: string;
  name: string;
  category: Category;
  /** One or two sentences for an AI choosing between generators. */
  description: string;
  tags: string[];
  /** `seed` is always added automatically; do not declare it. */
  params: P;
  /** Ready-to-use variations. */
  presets?: Record<string, { description: string; params: Partial<ParamValues<P>> }>;
  /** Space it needs (walls, eaves and yard included), so composers can avoid overlaps. */
  footprint(params: ParamValues<P>): Footprint;
}
export interface BuildContext { seed: number; rng: import('./rng.js').Rng }

/** Generates one voxel model. */
export interface ModelDefinition<P extends ParamSchema = ParamSchema> extends GeneratorBase<P> {
  kind: 'model';
  /** Bends with the ground instead of being buried in it. true = long, low things along X (fences, hedges); 'area' = carpets such as grass. */
  followsGround?: boolean | 'area';
  build(params: ParamValues<P>, ctx: BuildContext): Blueprint;
}

export interface ComposeContext extends BuildContext {
  /** Terrain under the composition in LOCAL metres (null when there is none). Before this composition's own edits. */
  ground: Pick<TerrainSampler, 'height' | 'isWater' | 'slope' | 'biome' | 'texture' | 'inBounds' | 'waterLevel'> | null;
  /** Footprint of another generator with the given params. Null if it is not registered. */
  footprintOf(asset: string, params?: Record<string, JsonValue>): Footprint | null;
}
export interface Composition { nodes: SceneNode[]; terrain?: TerrainEdit[] }

/** Arranges other generators in space (POIs, fortresses, cities, rooms, worlds). */
export interface ComposerDefinition<P extends ParamSchema = ParamSchema> extends GeneratorBase<P> {
  kind: 'composer';
  compose(params: ParamValues<P>, ctx: ComposeContext): Composition;
}
export type GeneratorDefinition = ModelDefinition<any> | ComposerDefinition<any>;
