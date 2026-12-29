import { BlueprintBuilder } from '../../core/builder.js';
import { Noise2 } from '../../core/rng.js';
import { defineModel } from '../../core/registry.js';
import type { ParamValues, TextureRef } from '../../core/types.js';
import { KINGDOM_COLORS } from '../field/kingdoms.js';
import { CELL, KIND_LAND, KIND_RIVER, KIND_SEA, MAP_BIOMES, ROAD_MAIN, ROAD_SEA, ROAD_TRAIL, type MapField } from '../field/types.js';
import { createWorldMap } from '../map.js';
import { BASE_MARGIN, MAP_PARAMS, SEA_LEVEL } from '../options.js';
import { buildBase, slabMask } from './base.js';
import { mergeCells } from './rects.js';

export const mapFootprint = (p: Pick<ParamValues<typeof MAP_PARAMS>, 'size' | 'base'>): { width: number; depth: number; height: number } => {
  const w = p.size + BASE_MARGIN[p.base] * 2;
  return { width: w, depth: w, height: SEA_LEVEL[p.base] * CELL + 12 };
};

/** Land heights share a key with their texture, so equal neighbours become one box. */
const pack = (texture: number, height: number): number => texture * 256 + height;

function surfaces(b: BlueprintBuilder, f: MapField, S: number, showRoads: boolean): void {
  const h = f.n / 2, names: string[] = [...MAP_BIOMES, 'beach', 'road', 'trail', 'red_rock'], beach = 8;
  const textureOf = (k: number): number => {
    if (showRoads && f.road[k] === ROAD_MAIN) return 9;
    if (showRoads && f.road[k] === ROAD_TRAIL) return 10;
    return f.shore[k]! <= 1.5 && f.height[k] === 1 && !f.plateau[k] && MAP_BIOMES[f.biome[k]!] !== 'snow' ? beach : f.dry[k] && MAP_BIOMES[f.biome[k]!] === 'mountain' ? 11 : f.biome[k]!;
  };
  const rects = mergeCells(f.n, (k) => (f.kind[k] === KIND_LAND ? pack(textureOf(k), f.height[k]!) : -1));
  b.part('cliffs');
  for (const q of mergeCells(f.n, (k) => (f.kind[k] === KIND_LAND && f.height[k]! > 1 ? pack(MAP_BIOMES[f.biome[k]!] === 'mountain' || MAP_BIOMES[f.biome[k]!] === 'snow' ? 1 : 0, f.height[k]!) : -1)))
    b.box([q.x0 - h, S, q.z0 - h], [q.x1 - h, S + (q.key & 255) - 1, q.z1 - h], q.key >= 256 ? 'map_rock' : 'map_soil');
  names.forEach((name, t) => {
    const own = rects.filter((q) => q.key >> 8 === t);
    if (!own.length) return;
    b.part(name === 'road' || name === 'trail' ? `${name}s` : `land-${name.replace('_', '-')}`);
    for (const q of own) { const top = S + (q.key & 255); b.box([q.x0 - h, top - 1, q.z0 - h], [q.x1 - h, top, q.z1 - h], `map_${name}`); }
  });
}

function waters(b: BlueprintBuilder, f: MapField, S: number, seed: number, exists: (i: number, j: number) => boolean, showRoads: boolean): void {
  const h = f.n / 2, wave = new Noise2(seed + 9), tones = ['map_sea_shallow', 'map_sea', 'map_sea_deep', 'map_sea_route'];
  b.part('sea');
  for (const q of mergeCells(f.n, (k, i, j) => {
    if (!exists(i, j)) return -1;
    if (f.kind[k] !== KIND_SEA) return 0;
    if (showRoads && f.road[k] === ROAD_SEA) return 3;
    const d = f.shore[k]! + (wave.fbm(i * 0.12, j * 0.12, 2) - 0.5) * 5;
    return d < 2.6 ? 0 : d < 7.5 ? 1 : 2;
  })) b.box([q.x0 - h, S - 1, q.z0 - h], [q.x1 - h, S, q.z1 - h], tones[q.key]!);
  const rivers = mergeCells(f.n, (k) => (f.kind[k] === KIND_RIVER ? f.height[k]! : -1));
  if (rivers.length) b.part('rivers');
  for (const q of rivers) b.box([q.x0 - h, S - 1, q.z0 - h], [q.x1 - h, S + q.key, q.z1 - h], 'map_river');
}

/** Dashed line in the colours of the two kingdoms that meet. */
function borders(b: BlueprintBuilder, f: MapField, S: number): void {
  const { n } = f, h = n / 2, meets = (k: number, m: number): boolean => f.owner[m]! >= 0 && f.owner[m] !== f.owner[k];
  b.part('borders');
  for (const q of mergeCells(n, (k, i, j) => {
    if (f.kind[k] !== KIND_LAND || f.owner[k]! < 0 || f.road[k] || f.plateau[k] || Math.floor((i + j) / 2) % 3 === 2) return -1;
    return (i > 0 && meets(k, k - 1)) || (i < n - 1 && meets(k, k + 1)) || (j > 0 && meets(k, k - n)) || (j < n - 1 && meets(k, k + n)) ? pack(f.owner[k]!, f.height[k]!) : -1;
  })) { const top = S + (q.key & 255), tex: TextureRef = KINGDOM_COLORS[q.key >> 8]!; b.box([q.x0 - h, top - 1, q.z0 - h], [q.x1 - h, top, q.z1 - h], tex); }
}

export const mapTerrain = defineModel({
  id: 'map-terrain', name: 'Map terrain', category: 'worldmap',
  description: 'Only the land of a world map diorama: stepped relief, biomes, sea, rivers, roads and base, without miniatures. The world-map composer uses it with its own params, so both always match.',
  tags: ['map', 'terrain', 'diorama', 'continent'],
  params: MAP_PARAMS,
  presets: { island: { description: 'Floating island', params: { base: 'island', format: 'pangea' } } },
  footprint: mapFootprint,
  build(p, { seed }) {
    const map = createWorldMap({ ...p, seed }), f = map.field, S = SEA_LEVEL[p.base], b = new BlueprintBuilder(CELL, `Map of ${map.name}`);
    buildBase(b, p.base, f.n, seed);
    waters(b, f, S, seed, slabMask(p.base, f.n, seed), p.showRoads);
    surfaces(b, f, S, p.showRoads);
    if (p.showBorders && map.regions.length > 1) borders(b, f, S);
    for (const s of map.sites) b.anchor(s.id, 'site', [Math.floor(s.position[0] / CELL), Math.round(s.position[1] / CELL), Math.floor(s.position[2] / CELL)], s.rotation);
    return b.done();
  },
});
