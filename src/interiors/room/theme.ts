import type { Rng } from '../../core/rng.js';
import type { TextureRef } from '../../core/types.js';

export type Wealth = 'poor' | 'common' | 'rich';
/** Materials and styles shared by every piece of a room, so it looks like one household. */
export interface Theme {
  wealth: Wealth; rich: boolean; poor: boolean;
  wood: TextureRef; cloth: TextureRef; quilt: TextureRef; accent: TextureRef; stone: TextureRef; metal: TextureRef;
  rug: { color: TextureRef; border: TextureRef; style: string };
  seat: 'rustic' | 'simple' | 'noble';
  /** Chance of each optional decoration, 0 to 1. */
  clutter: number;
}
export function makeTheme(wealth: Wealth, clutter: number, wood: TextureRef, cloth: TextureRef, rng: Rng): Theme {
  const rich = wealth === 'rich', poor = wealth === 'poor';
  const dye = rng.pick(poor ? (['canvas', 'leather'] as const) : (['cloth_red', 'cloth_blue', 'cloth_green', ...(rich ? (['cloth_purple'] as const) : [])] as const));
  const [color, border] = rng.pick<readonly [string, string]>(poor ? [['#8A7A5E', '#6E5F48'], ['#7D5B45', '#A08A6A']] : [['#9E2F2F', '#D9B25F'], ['#37589F', '#DCD6C4'], ['#3F7048', '#D9C98A'], ['#7E2A33', '#D9B25F']]);
  return {
    wealth, rich, poor, clutter,
    wood: wood || (poor ? 'worn_wood' : rich ? rng.pick(['polished_walnut', 'polished_mahogany']) : rng.pick(['polished_oak', 'polished_oak', 'polished_pine', 'polished_walnut'])),
    cloth: cloth || dye, accent: poor ? 'canvas' : 'cloth_yellow',
    quilt: poor ? 'canvas' : rich ? cloth || dye : rng.pick(['quilt_red', 'quilt_blue', 'quilt_green', 'quilt_patchwork']),
    stone: poor ? 'cobblestone' : rich ? rng.pick(['castle_stone', 'limestone']) : rng.pick(['stone_bricks', 'red_brick']),
    metal: rich ? 'gold' : '#4A4F58',
    rug: { color, border, style: poor ? 'fur' : rng.pick(rich ? ['medallion', 'medallion', 'bordered'] : ['bordered', 'striped', 'medallion']) },
    seat: poor ? 'rustic' : rich ? 'noble' : 'simple',
  };
}
