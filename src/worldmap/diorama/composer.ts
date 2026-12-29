import { clamp } from '../../core/math.js';
import { defineComposer } from '../../core/registry.js';
import { hashString, Rng } from '../../core/rng.js';
import type { JsonValue, SceneNode } from '../../core/types.js';
import type { MapSite } from '../field/types.js';
import { createWorldMap, type WorldMapData } from '../map.js';
import { MAP_PARAMS } from '../options.js';
import { decorations } from './decor.js';
import { mountains, Occupancy, vegetation } from './scenery.js';
import { mapFootprint } from './terrain-model.js';

/** Miniature and params that represent a site, in the materials of its biome and the colours of its kingdom. */
export function siteMiniature(site: MapSite, map: WorldMapData): { asset: string; params: Record<string, JsonValue> } {
  const seed = (hashString(site.id) % 4) + 1, own = site.kingdom === null ? undefined : map.regions[site.kingdom]?.color, color: Record<string, JsonValue> = own ? { color: own } : {};
  const style = site.biome === 'desert' ? 'desert' : site.biome === 'snow' ? 'snow' : 'temperate', dry = site.biome === 'desert' || site.biome === 'savanna';
  const asset = `map-${site.type}`;
  switch (site.type) {
    case 'city': case 'town': case 'village': case 'castle': return { asset, params: { seed, ...color, style } };
    case 'port': return { asset, params: { seed: 1, ...color, style } };
    case 'fortress': return { asset, params: { seed: 1, ...color, ...(dry ? { stone: 'map_wall_sand' } : {}) } };
    case 'windmill': case 'marker': case 'ship': return { asset, params: { seed: 1, ...color } };
    case 'tower': return { asset, params: { seed, ...color, magic: seed % 2 === 0 } };
    case 'temple': return { asset, params: { seed: 1, shape: dry || site.biome === 'jungle' ? 'pyramid' : 'columns' } };
    case 'ruins': return { asset, params: { seed, ...(dry ? { stone: 'map_wall_sand' } : {}) } };
    case 'mine': return { asset, params: { seed, ore: seed % 2 ? 'map_gold' : 'map_iron' } };
    case 'pine-forest': return { asset, params: { seed, snow: site.biome === 'snow' } };
    case 'hill': return { asset, params: { seed, land: site.biome === 'desert' ? 'sand' : site.biome === 'snow' ? 'snow' : 'grass' } };
    default: return { asset, params: { seed } };
  }
}

export const worldMap = defineComposer({
  id: 'world-map', name: 'World map diorama', category: 'worldmap',
  description: 'Campaign map as a handmade tabletop diorama: continents, biomes, mountain ranges, rivers, roads, kingdoms and named miniature sites. Use createWorldMap with the same params for the game data (sites, routes, regions).',
  tags: ['map', 'world', 'diorama', 'campaign', 'overworld', 'continent', 'tabletop'],
  params: { ...MAP_PARAMS, decorations: { type: 'boolean', default: true, description: 'Compass, sea serpent, ships and clouds' } },
  presets: {
    campaign: { description: 'Continents in a wooden tray, every climate', params: {} },
    'floating-island': { description: 'One continent on a floating slab of rock with waterfalls', params: { base: 'island', format: 'pangea', climate: 'temperate' } },
    archipelago: { description: 'Tropical islands on a plinth, linked by ship routes', params: { base: 'plinth', format: 'archipelago', climate: 'tropical', cities: 2, fortresses: 2 } },
    'northern-realm': { description: 'Cold and mountainous land around an inner sea', params: { format: 'lake', climate: 'snow', relief: 1.4 } },
    'small-board': { description: 'Small board for a short campaign', params: { size: 40, format: 'pangea', cities: 1, towns: 2, villages: 3, fortresses: 1, pois: 5, kingdoms: 2 } },
  },
  footprint: mapFootprint,
  compose({ decorations: decorated, ...params }, { seed }) {
    const map = createWorldMap({ ...params, seed }), rng = new Rng(seed).fork('diorama'), space = new Occupancy(map);
    const nodes: SceneNode[] = [{ id: 'terrain', name: map.name, asset: 'map-terrain', params: { ...params, seed } as Record<string, JsonValue>, position: [0, 0, 0], tags: ['map-terrain'] }];
    for (const s of map.sites) {
      const mini = siteMiniature(s, map);
      nodes.push({
        id: s.id, name: s.name, ...mini, position: s.position, rotation: s.rotation, scale: map.scale,
        tags: ['site', `site:${s.type}`, `biome:${s.biome}`, ...(s.kingdom === null ? [] : [`kingdom:${s.kingdom}`]), ...(map.regions.some((r) => r.capital === s.id) ? ['capital'] : [])],
      });
    }
    const group = (id: string, children: SceneNode[]): void => { if (children.length) nodes.push({ id, position: [0, 0, 0], children }); };
    if (params.showRoads) group('bridges', map.bridges.map((b, i) => ({ id: `bridge-${i + 1}`, asset: 'map-bridge', params: { seed: 1, length: Math.round(clamp(b.length / map.scale, 1.6, 8) * 100) / 100, material: i % 3 === 2 ? 'wood' : 'stone' }, position: b.position, rotation: b.rotation, scale: map.scale, tags: ['bridge'] })));
    group('mountains', mountains(map, space, rng.fork('mountains')));
    group('nature', vegetation(map, space, rng.fork('nature')));
    if (decorated) group('decor', decorations(map, rng.fork('decor')));
    return { nodes };
  },
});
