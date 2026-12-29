import { hasGenerator } from '../core/registry.js';
import type { SceneNode } from '../core/types.js';
import { interiorRooms, listBuildings } from './kit/define.js';

export const INTERIORS = ['auto', 'all', 'public', 'none'] as const;
export type Interiors = (typeof INTERIORS)[number];
/** Description shared by the generators with this param. */
export const INTERIORS_TEXT = 'Furniture inside the buildings: all of them, only the public ones (tavern, shops, church...), none, or auto = the public ones first, up to 40 buildings';
const HOMES = new Set(['house', 'townhouse', 'cottage']);
const LIMIT = 40;

export interface FurnishOptions { interiors?: Interiors; wealth?: 'poor' | 'common' | 'rich' }
/**
 * Turns the enterable buildings of a composition into `furnished-building` nodes with the same id, place and params.
 * Changes the nodes in place and returns them. Ruins stay empty.
 */
export function furnishBuildings(nodes: SceneNode[], o: FurnishOptions = {}): SceneNode[] {
  const mode = o.interiors ?? 'auto';
  if (mode === 'none' || !hasGenerator('furnished-building') || !hasGenerator('room')) return nodes;
  const known = new Set(listBuildings()), found: SceneNode[] = [];
  const walk = (list: SceneNode[]): void => { for (const n of list) { if (n.children) walk(n.children); else if (n.asset && known.has(n.asset) && !n.edits?.length && n.params?.condition !== 'ruined' && interiorRooms(n.asset, n.params ?? {}).length) found.push(n); } };
  walk(nodes);
  let chosen = found;
  if (mode === 'public') chosen = found.filter((n) => !HOMES.has(n.asset!));
  else if (mode === 'auto' && found.length > LIMIT) chosen = [...found].sort((a, b) => Number(HOMES.has(a.asset!)) - Number(HOMES.has(b.asset!))).slice(0, LIMIT);
  for (const n of chosen) {
    const building = n.asset!, seed = n.params?.seed;
    n.asset = 'furnished-building';
    n.params = { building, params: n.params ?? {}, wealth: building === 'manor' || building === 'town-hall' ? 'rich' : o.wealth ?? 'common', ...(typeof seed === 'number' ? { seed } : {}) };
  }
  return nodes;
}
