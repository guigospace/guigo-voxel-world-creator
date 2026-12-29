import { Rng } from '../core/rng.js';
import { assignSites, KINGDOM_COLORS, paintTerritory, pickCapitals } from './field/kingdoms.js';
import { NameMaker } from './field/names.js';
import { buildRoads } from './field/roads.js';
import { miniScale, SITE_RULES } from './field/site-rules.js';
import { applyLandmarks, biomeAt, forcedGround, placeSites } from './field/sites.js';
import { buildField, levelGround, sculptField } from './field/terrain.js';
import { CELL, KIND_RIVER, KIND_SEA, type MapBridge, type MapField, type MapKingdom, type MapOptions, type MapRoad, type MapSite } from './field/types.js';
import { mapOptions, SEA_LEVEL } from './options.js';

/**
 * A whole campaign map as data. Everything is plain JSON except `heightAt` and the typed arrays in `field`; store the
 * options, not the map: the same options always give the same map.
 */
export interface WorldMapData {
  name: string;
  options: MapOptions;
  /** Metres, equal to `options.size`. */
  size: number;
  /** Height of the sea surface above the floor of the diorama, metres. */
  seaLevel: number;
  /** Multiplier of the miniatures at this map size. */
  scale: number;
  sites: MapSite[];
  roads: MapRoad[];
  /** Kingdoms: territory, colour, capital and sites. */
  regions: MapKingdom[];
  bridges: MapBridge[];
  /** Raster behind the map: land, biome, roads and owner of every 0.5 m column. */
  field: MapField;
  /** Surface height in metres at a point of the diorama (local metres, centre = 0, 0). */
  heightAt(x: number, z: number): number;
}

/** Generates the campaign map: land, climate, rivers, sites, roads, kingdoms and names. Same options, same map. */
export function createWorldMap(input: Parameters<typeof mapOptions>[0] = {}): WorldMapData {
  const options = mapOptions(input), { seed, size } = options, seaLevel = SEA_LEVEL[options.base] * CELL, scale = miniScale(size);
  const field = buildField(options), { n } = field, placed = placeSites(field, options);
  sculptField(field, options.terrainEdits, forcedGround(options));
  applyLandmarks(field, options, placed);
  for (const p of placed) {
    const rule = SITE_RULES[p.type];
    if (rule.sea || rule.coast) continue;
    levelGround(field, p.i, p.j, p.radius / CELL + 0.5, rule.most);
  }
  const { roads, bridges, neighbors } = buildRoads(field, placed, seed, seaLevel), rng = new Rng(seed).fork('people');
  const capitals = pickCapitals(placed, options.kingdoms), owner = assignSites(placed, roads, capitals);
  paintTerritory(field, placed, owner, rng.fork('borders'));

  const heightAt = (x: number, z: number): number => {
    const i = Math.floor((x + size / 2) / CELL), j = Math.floor((z + size / 2) / CELL);
    return seaLevel + (i < 0 || j < 0 || i >= n || j >= n ? 0 : field.height[j * n + i]! * CELL);
  };
  const names = new NameMaker(rng.fork('names')), round = (v: number): number => Math.round(v * 1000) / 1000 + 0;
  for (const p of placed) if (p.name) names.reserve(p.name);
  const name = names.realm();
  const sites = placed.map((p, s): MapSite => {
    const x = (p.i + 0.5) * CELL - size / 2, z = (p.j + 0.5) * CELL - size / 2, k = Math.round(p.j) * n + Math.round(p.i), rule = SITE_RULES[p.type];
    const biome = biomeAt(field, p.i, p.j), coastal = field.kind[k] !== KIND_SEA && field.shore[k]! < p.radius / CELL + 5, y = rule.coast || rule.sea ? seaLevel : heightAt(x, z);
    return {
      id: p.id, type: p.type, name: p.name ?? names.site(p.type, biome, coastal), u: round(x / size + 0.5), v: round(z / size + 0.5), position: [round(x), y, round(z)],
      radius: round(p.radius), rotation: rule.coast ? p.rotation : facing(p.id, p.radius, [x, z], roads), biome, coastal, neighbors: neighbors[s]!,
      kingdom: rule.scenery ? (field.owner[k]! >= 0 ? field.owner[k]! : null) : owner[s]!,
    };
  });
  const regions = capitals.map((c, id): MapKingdom => {
    const own = sites.filter((s) => s.kingdom === id);
    return { id, name: names.kingdom(), color: KINGDOM_COLORS[id]!, capital: sites[c]!.id, sites: own.map((s) => s.id), center: [round(own.reduce((t, s) => t + s.position[0], 0) / own.length), round(own.reduce((t, s) => t + s.position[2], 0) / own.length)] };
  });
  return { name, options, size, seaLevel, scale, sites, roads, regions, bridges, field, heightAt };
}

/** Turns the front of a site to its first road, in quarter turns. */
function facing(id: string, radius: number, [x, z]: [number, number], roads: readonly MapRoad[]): number {
  const road = roads.find((r) => r.kind !== 'sea' && (r.from === id || r.to === id));
  if (!road) return 0;
  const points = road.from === id ? road.points : [...road.points].reverse(), exit = points.find((p) => Math.hypot(p[0] - x, p[2] - z) > radius) ?? points[points.length - 1]!;
  return (Math.round(Math.atan2(exit[0] - x, exit[2] - z) / (Math.PI / 2)) * 90 + 360) % 360;
}

/** Site under a point of the diorama (local metres), for mouse picking. `slack` = extra metres around each site. */
export function siteAt(map: WorldMapData, x: number, z: number, slack = 0.5): MapSite | null {
  let best: MapSite | null = null, d = Infinity;
  for (const s of map.sites) {
    const e = Math.hypot(s.position[0] - x, s.position[2] - z);
    if (e <= s.radius + slack && e < d) { d = e; best = s; }
  }
  return best;
}
/** True when the point of the diorama is sea, lake or river. */
export function isMapWater(map: WorldMapData, x: number, z: number): boolean {
  const { n, kind } = map.field, i = Math.floor((x + map.size / 2) / CELL), j = Math.floor((z + map.size / 2) / CELL);
  return i < 0 || j < 0 || i >= n || j >= n || kind[j * n + i] === KIND_SEA || kind[j * n + i] === KIND_RIVER;
}
/** The map without the raster and the function: small plain JSON for saves, tools and prompts. */
export function mapSummary(map: WorldMapData): Omit<WorldMapData, 'field' | 'heightAt'> {
  const { field: _field, heightAt: _heightAt, ...data } = map;
  return data;
}
