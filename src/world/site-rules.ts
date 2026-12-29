/** What each kind of place wants from the terrain. Ids without a rule want flat dry ground. */
export interface SiteRule {
  /** Liked biomes: other biomes are penalised, never forbidden. */
  biomes?: string[];
  /** Back side (-Z) in the water, front on land. */
  shore?: boolean;
  /** Needs relief (built into a hillside): the ground is not levelled. */
  hillside?: boolean;
  /** Prefers high ground. */
  high?: boolean;
  /** Metres of dry ground that it needs under the surface. */
  deep?: number;
  /** Relative chance when POIs are chosen automatically (0 = only on request). */
  chance?: number;
}
export const SITE_RULES: Record<string, SiteRule> = {
  fortress: { high: true }, harbor: { shore: true },
  farm: { biomes: ['plains', 'savanna', 'forest'], chance: 3 },
  'inn-stop': { chance: 2 }, 'trading-post': { chance: 1.5 }, 'watchtower-post': { high: true, chance: 2 },
  'hunter-camp': { biomes: ['forest', 'snow', 'mountain', 'savanna'], chance: 2 }, 'bandit-camp': { biomes: ['forest', 'badlands', 'desert', 'savanna'], chance: 2 },
  sawmill: { biomes: ['forest', 'jungle', 'snow'], chance: 1.6 }, mine: { biomes: ['mountain', 'badlands', 'snow'], hillside: true, chance: 1.5 }, quarry: { biomes: ['mountain', 'badlands', 'desert'], chance: 1 },
  sanctuary: { chance: 1.2 }, ruins: { chance: 2 }, graveyard: { chance: 1.4 }, 'stone-circle': { biomes: ['plains', 'forest', 'snow'], chance: 1.4 },
  dungeon: { biomes: ['mountain', 'swamp', 'volcanic', 'forest'], deep: 7, chance: 1.2 }, battlefield: { biomes: ['plains', 'badlands', 'savanna'], chance: 0.8 }, 'wizard-tower': { high: true, chance: 1 },
  oasis: { biomes: ['desert'], chance: 1.5 }, 'fishing-hamlet': { shore: true, chance: 1 }, shipwreck: { shore: true, chance: 0.7 },
};
/** Settlement params that suit a biome, used when the request does not choose a style. */
export const STYLE_BY_BIOME: Record<string, string> = { desert: 'desert', badlands: 'desert', savanna: 'desert', snow: 'nordic', mountain: 'nordic' };
