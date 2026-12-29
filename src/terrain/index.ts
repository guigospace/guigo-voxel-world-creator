/** Terrain: presets, edits, queries and meshes. See `createTerrain` for the guide to terrain edits. */
export { listTerrainPresets, hasTerrainPreset, defineTerrainPreset, type TerrainPreset, type TerrainField, type FieldContext } from './fields.js';
export { listBiomes, type BiomeDefinition } from './biomes.js';
export { createTerrain, isUnderground, type Terrain } from './sampler.js';
export { buildTerrainMeshes, buildTerrainChunk, listTerrainChunks, terrainChunkAt, terrainChunkSize, CHUNK_COLUMNS, type TerrainMesh } from './mesher.js';
