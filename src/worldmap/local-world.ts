import { hashString } from '../core/rng.js';
import { components } from './field/grid.js';
import { KIND_SEA, type MapSite, type SiteType } from './field/types.js';
import type { WorldMapData } from './map.js';

export type LocalTerrain = 'flat' | 'plains' | 'hills' | 'mountains' | 'desert' | 'snowlands' | 'swamp' | 'island' | 'archipelago' | 'coast' | 'canyon' | 'volcano' | 'mixed';
/** Options for `generateWorld`: plain JSON, change anything before using it. */
export interface LocalWorldOptions {
  seed: number; name: string;
  /** Side of the local map in metres. */
  size: number;
  terrain: LocalTerrain;
  /** Composer ids: city, town, village, fortress, harbor. */
  settlements: string[];
  /** Composer ids: farm, mine, ruins, dungeon... */
  pois: string[];
}

const PLACES: Record<SiteType, { size: number; settlements: string[]; pois: string[] }> = {
  city: { size: 640, settlements: ['city'], pois: ['farm', 'inn-stop', 'trading-post'] },
  town: { size: 448, settlements: ['town'], pois: ['farm', 'graveyard', 'inn-stop'] },
  village: { size: 288, settlements: ['village'], pois: ['farm', 'sawmill'] },
  castle: { size: 384, settlements: ['fortress', 'village'], pois: ['farm', 'watchtower-post'] },
  fortress: { size: 352, settlements: ['fortress'], pois: ['watchtower-post', 'battlefield'] },
  port: { size: 384, settlements: ['harbor', 'village'], pois: ['fishing-hamlet', 'trading-post'] },
  mine: { size: 256, settlements: [], pois: ['mine', 'quarry', 'inn-stop'] },
  farm: { size: 256, settlements: [], pois: ['farm', 'farm', 'inn-stop'] },
  tower: { size: 224, settlements: [], pois: ['watchtower-post', 'bandit-camp'] },
  ruins: { size: 256, settlements: [], pois: ['ruins', 'dungeon', 'bandit-camp'] },
  temple: { size: 256, settlements: [], pois: ['sanctuary', 'stone-circle', 'ruins'] },
  cave: { size: 224, settlements: [], pois: ['dungeon', 'hunter-camp'] },
  oasis: { size: 256, settlements: [], pois: ['oasis', 'trading-post'] },
  windmill: { size: 256, settlements: [], pois: ['farm', 'inn-stop'] },
  volcano: { size: 384, settlements: [], pois: ['ruins', 'dungeon'] },
  mountain: { size: 384, settlements: [], pois: ['watchtower-post', 'mine'] },
  'snow-mountain': { size: 384, settlements: [], pois: ['hunter-camp', 'watchtower-post'] },
  forest: { size: 256, settlements: [], pois: ['hunter-camp', 'sawmill'] },
  'pine-forest': { size: 256, settlements: [], pois: ['hunter-camp', 'sawmill'] },
  jungle: { size: 256, settlements: [], pois: ['ruins', 'hunter-camp'] },
  hill: { size: 256, settlements: [], pois: ['stone-circle'] },
  monster: { size: 256, settlements: [], pois: ['shipwreck'] },
  ship: { size: 256, settlements: [], pois: ['shipwreck'] },
  marker: { size: 256, settlements: [], pois: [] },
};

/** Share of the map covered by the landmass of a site. */
function landShare(map: WorldMapData, site: MapSite): number {
  const { n, kind } = map.field, at = Math.min(n - 1, Math.floor(site.v * n)) * n + Math.min(n - 1, Math.floor(site.u * n));
  const mask = kind.map((k) => (k === KIND_SEA ? 0 : 1));
  return (components(mask, n, 1).find((c) => c.includes(at))?.length ?? 0) / (n * n);
}

function terrainOf(map: WorldMapData, site: MapSite): LocalTerrain {
  if (site.type === 'volcano') return 'volcano';
  if (site.type === 'monster' || site.type === 'ship') return 'archipelago';
  if (site.type === 'port') return 'coast';
  if (site.type === 'mountain' || site.type === 'mine' || site.biome === 'mountain') return 'mountains';
  if (site.biome === 'desert') return 'desert';
  if (site.biome === 'snow') return 'snowlands';
  if (site.biome === 'swamp') return 'swamp';
  if (landShare(map, site) < 0.045) return 'island';
  if (site.coastal && site.type !== 'castle') return 'coast';
  return site.biome === 'plains' || site.biome === 'savanna' ? 'plains' : 'hills';
}

/**
 * Suggested options to turn a site of the map into a playable local world: `generateWorld(worldFromSite(map, 'city-1'))`.
 * The seed depends on the map and on the site, so going back to a place shows the same place.
 */
export function worldFromSite(map: WorldMapData, siteId: string): LocalWorldOptions {
  const site = map.sites.find((s) => s.id === siteId);
  if (!site) throw new Error(`Site "${siteId}" does not exist on this map (available: ${map.sites.map((s) => s.id).join(', ')})`);
  const place = PLACES[site.type], terrain = terrainOf(map, site);
  // farms need soil that can grow something
  const pois = place.pois.map((p) => (p === 'farm' && (terrain === 'desert' || terrain === 'snowlands') ? 'hunter-camp' : p));
  return { seed: (hashString(`${map.options.seed}:${site.id}`) % 999_999) + 1, name: site.name, size: place.size, terrain, settlements: [...place.settlements], pois };
}
