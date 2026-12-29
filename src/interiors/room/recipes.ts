import * as hall from './recipes-hall.js';
import * as home from './recipes-home.js';
import * as work from './recipes-work.js';
import type { Recipe } from './recipe.js';

export const ROOM_TYPES = [
  'bedroom', 'kitchen', 'living-room', 'dining-room', 'study', 'library', 'bathroom', 'children-room',
  'tavern-hall', 'shop', 'smithy', 'workshop', 'storage', 'alchemy-lab', 'stable-stalls',
  'barracks', 'armory', 'throne-room', 'great-hall', 'chapel', 'dungeon-cell', 'crypt', 'treasury',
] as const;
export type RoomType = (typeof ROOM_TYPES)[number];

export const RECIPES: Record<RoomType, Recipe> = {
  'bedroom': home.bedroom, 'kitchen': home.kitchen, 'living-room': home.livingRoom, 'dining-room': home.diningRoom, 'study': home.study, 'library': hall.library, 'bathroom': home.bathroom, 'children-room': home.childrenRoom,
  'tavern-hall': work.tavernHall, 'shop': work.shop, 'smithy': work.smithy, 'workshop': work.workshop, 'storage': work.storage, 'alchemy-lab': work.alchemyLab, 'stable-stalls': work.stableStalls,
  'barracks': hall.barracks, 'armory': hall.armory, 'throne-room': hall.throneRoom, 'great-hall': hall.greatHall, 'chapel': hall.chapel, 'dungeon-cell': hall.dungeonCell, 'crypt': hall.crypt, 'treasury': hall.treasury,
};
