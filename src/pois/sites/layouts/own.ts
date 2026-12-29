import type { RecipeSkeleton } from '../../recipe.js';

/** Layouts designed for sites that did not exist in the legacy generator. */
export const recipeLayouts = {
  tower: [
    { id: 'garden', slots: [['main', -5, -9, 10, 10, 'S'], ['support', -11, -11, 6, 7, 'E'], ['support', 5, -11, 6, 7, 'W'], ['yard', -4, 1, 8, 7], ['field', -11, -3, 6, 6], ['field', 5, -3, 6, 6], ['field', -11, 4, 6, 6], ['support', 5, 4, 6, 6, 'W']] },
    { id: 'side-tower', slots: [['main', -11, -9, 9, 10, 'E'], ['yard', -1, -8, 7, 10], ['support', 6, -11, 5, 6, 'W'], ['field', 6, -4, 5, 6], ['field', -11, 3, 8, 6], ['support', 4, 4, 7, 6, 'N']] },
    { id: 'court', slots: [['main', -5, -11, 10, 9, 'S'], ['yard', -5, -1, 10, 6], ['field', -11, -10, 5, 9], ['field', 6, -10, 5, 9], ['support', -11, 0, 6, 7, 'E'], ['support', 5, 0, 6, 7, 'W']] },
  ],
  graveyardSmall: [
    { id: 'rows', slots: [['main', -4, -9, 8, 7, 'S'], ['field', -9, -8, 4, 16], ['field', 5, -8, 4, 16], ['yard', -2, -1, 4, 9], ['support', -5, 1, 3, 4, 'E', 0.4]] },
    { id: 'corner', slots: [['main', -9, -9, 8, 7, 'E'], ['field', 1, -9, 8, 7], ['field', -9, -1, 6, 9], ['field', 3, -1, 6, 9], ['yard', -2, -1, 4, 9]] },
  ],
  graveyardMedium: [
    { id: 'avenue', slots: [['main', -5, -14, 10, 9, 'S'], ['field', -13, -13, 7, 10], ['field', 6, -13, 7, 10], ['yard', -3, -4, 6, 16], ['field', -13, -1, 9, 6], ['field', 4, -1, 9, 6], ['support', -13, 7, 5, 5, 'E'], ['support', 8, 7, 5, 5, 'W'], ['field', -7, 7, 3, 5], ['field', 4, 7, 3, 5]] },
    { id: 'chapel-side', slots: [['main', -14, -6, 10, 10, 'E'], ['field', -13, -14, 12, 7], ['field', 1, -14, 12, 7], ['yard', -3, -6, 5, 18], ['field', 4, -5, 9, 8], ['support', -13, 6, 6, 6, 'E'], ['field', 4, 5, 9, 7]] },
    { id: 'four-quarters', slots: [['main', -4, -14, 8, 8, 'S'], ['field', -13, -13, 8, 11], ['field', 5, -13, 8, 11], ['support', -3, -3, 6, 6, 'S'], ['yard', -4, 4, 8, 6], ['field', -13, 1, 8, 11], ['field', 5, 1, 8, 11]] },
  ],
  oasisSmall: [
    { id: 'pool', slots: [['main', -5, -6, 10, 9, 'S'], ['support', -10, 3, 6, 6, 'E'], ['field', 5, -9, 5, 7], ['field', -10, -8, 5, 9], ['support', 4, 3, 6, 6, 'W'], ['yard', -3, 4, 6, 5]] },
    { id: 'pool-back', slots: [['main', -6, -10, 12, 9, 'S'], ['yard', -4, 0, 8, 7], ['support', -10, 0, 5.5, 6, 'E'], ['support', 4.5, 0, 5.5, 6, 'W'], ['field', -10, -9, 4, 8], ['field', 6, -9, 4, 8]] },
  ],
  oasisMedium: [
    { id: 'lake', slots: [['main', -7, -8, 14, 12, 'S'], ['support', -14, 5, 6, 6, 'E'], ['support', 8, 5, 6, 6, 'W'], ['support', -14, -4, 6, 6, 'E'], ['field', 8, -8, 6, 11], ['field', -14, -14, 10, 5], ['field', 0, -14, 12, 5], ['yard', -6, 5, 12, 7]] },
    { id: 'side-lake', slots: [['main', -14, -9, 12, 14, 'E'], ['yard', -1, -7, 7, 14], ['support', 7, -11, 6, 6, 'W'], ['support', 7, -3, 6, 6, 'W'], ['support', 6, 5, 7, 6, 'N'], ['field', -13, 6, 10, 6], ['field', -12, -14, 14, 4]] },
  ],
} satisfies Record<string, RecipeSkeleton[]>;
