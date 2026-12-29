import { z } from 'zod';
import type { NewNode, NodePatch } from '../scene/editor.js';
import type { Blueprint, JsonValue, TerrainEdit, TerrainSpec, TextureDefinition, VoxelOp } from '../core/types.js';
import { WEATHER_KINDS } from '../world/weather.js';

/** Input shapes. Deep structures are checked by the package itself, whose messages say how to fix them. */
const json = z.record(z.string(), z.unknown());
const vec3 = z.tuple([z.number(), z.number(), z.number()]);
const as = <T>(schema: z.ZodType) => schema as unknown as z.ZodType<T>;

export const params = as<Record<string, JsonValue>>(json).describe('Generator params, e.g. { "seed": 3, "preset": "stone", "floors": 2 }. See catalog({ id }).');
const node = {
  asset: z.string().optional().describe('Generator id from the catalog'),
  blueprint: z.string().optional().describe('Or id of a custom blueprint of this world'),
  name: z.string().optional(), params: params.optional(),
  position: vec3.optional().describe('[x, y, z] metres relative to the parent'),
  rotation: z.number().optional().describe('Degrees around Y: 0 faces +Z, 90 faces +X'),
  scale: z.number().positive().optional(),
  snap: z.boolean().optional().describe('Stand on the terrain (default true at top level); y becomes an offset'),
  tags: z.array(z.string()).optional(),
  edits: as<VoxelOp[]>(z.array(json)).optional().describe('Extra voxel operations over the generated model; see guide("blueprints")'),
};
const terrainEdit = as<TerrainEdit>(json.describe('Terrain edit; see guide("terrain")'));

export const operation = z.discriminatedUnion('op', [
  z.object({ op: z.literal('add'), parent: z.string().optional().describe('Path of the group'), id: z.string().optional(), ...node }).describe('Place an asset or blueprint'),
  z.object({ op: z.literal('update'), path: z.string(), id: z.string().optional().describe('New id'), ...node }).describe('Move, rotate or change params (merged). New params regenerate a composer'),
  z.object({ op: z.literal('remove'), path: z.string() }),
  z.object({ op: z.literal('duplicate'), path: z.string(), offset: vec3.optional() }),
  z.object({ op: z.literal('expand'), path: z.string() }).describe('Write the pieces of a composer into the document so they can be edited'),
  z.object({ op: z.literal('regenerate'), path: z.string(), seed: z.number().int().optional() }).describe('Discard manual changes inside a composer'),
  z.object({ op: z.literal('detach'), path: z.string(), blueprint: z.string().optional() }).describe('Turn a generated model into an editable blueprint'),
  z.object({ op: z.literal('set_blueprint'), id: z.string(), blueprint: as<Blueprint>(json) }).describe('Create or replace a custom model: { voxelSize, parts: [{ name, ops }], anchors? }'),
  z.object({ op: z.literal('set_part'), blueprint: z.string(), part: z.string(), ops: as<VoxelOp[]>(z.array(json)).nullable() }).describe('Replace, add or (null) remove one part'),
  z.object({ op: z.literal('set_texture'), texture: as<TextureDefinition>(json) }).describe('{ id, pattern, colors, accent?, options?, glow?, glass? }; see textures({ patterns: true })'),
  z.object({ op: z.literal('set_terrain'), terrain: as<Partial<TerrainSpec>>(json).nullable() }).describe('{ preset, seed, size: [x, z], params }, merged; null removes'),
  z.object({ op: z.literal('set_backdrop'), backdrop: z.object({ distance: z.number().optional(), hills: z.number().optional(), trees: z.number().optional(), undergrowth: z.number().optional() }).nullable() }).describe('Country around the map, scenery without collision: { distance (m), hills (m), trees, undergrowth }; {} = defaults, null removes'),
  z.object({ op: z.literal('set_weather'), weather: z.object({ kind: z.enum(WEATHER_KINDS).optional(), intensity: z.number().min(0).max(1).optional(), hour: z.number().min(0).max(24).optional(), dayLength: z.number().min(0).optional().describe('Seconds of a whole day, 0 = still') }).nullable() }).describe('Weather and hour in which the world opens, merged; null = normal'),
  z.object({ op: z.literal('edit_terrain'), edits: z.array(terrainEdit) }),
  z.object({ op: z.literal('remove_terrain_edit'), index: z.number().int() }),
]);
export type Operation = z.infer<typeof operation>;
export type AddInput = NewNode; export type UpdateInput = NodePatch;

export const camera = {
  azimuth: z.number().optional().describe('Degrees; 0 = straight at the front (+Z side), 90 = from the right, default 35'),
  elevation: z.number().min(-20).max(90).optional().describe('Degrees above the horizon, default 32; 90 = plan view'),
  target: vec3.optional().describe('Point to look at (metres); default: centre of everything'),
  span: z.number().positive().optional().describe('Visible height in metres, to zoom in'),
  cut_y: z.number().optional().describe('Hide everything above this height, to look inside buildings (2.2 for a ground floor)'),
  width: z.number().int().min(64).max(1600).optional(), height: z.number().int().min(64).max(1600).optional(),
};
