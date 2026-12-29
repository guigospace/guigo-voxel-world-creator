import type { RecipeSkeleton } from '../../recipe.js';

/** Hand-designed layouts, ported from the author's legacy generator. Slots: [kind, x, z, width, depth, facing, chance]. */
/** Half side 10. */
export const sanctuarySmall: RecipeSkeleton[] = [
  { id: 'axis', slots: [
    ['main', -5, -10, 10, 9, 'S'], ['support', -10, -10, 5, 6, 'E'], ['support', 5, -10, 5, 6, 'W'], ['yard', -5, 0, 10, 6],
    ['field', -10, 0, 5, 6], ['field', 5, 0, 5, 6],
  ] },
  { id: 'front', slots: [
    ['main', -5, -3, 10, 9, 'S'], ['support', -10, -10, 10, 5, 'S'], ['support', 0, -10, 10, 5, 'S'], ['field', -10, -4, 5, 8],
    ['field', 5, -4, 5, 8], ['yard', -5, 7, 10, 1.9],
  ] },
  { id: 'side', slots: [
    ['main', -10, -5, 10, 9, 'E'], ['yard', 0, -5, 5, 9], ['support', 5, -10, 5, 6, 'W'], ['field', 5, -3, 5, 7],
    ['field', -10, 5, 6, 4],
  ] },
  { id: 'tombs', slots: [
    ['main', -5, -10, 10, 9, 'S'], ['support', 5, -10, 5, 6, 'W'], ['support', -10, -10, 5, 6, 'E'], ['field', -10, 0, 6, 7],
    ['field', 4, 0, 6, 7], ['yard', -4, 0, 8, 6],
  ] },
];
/** Half side 13. */
export const sanctuaryMedium: RecipeSkeleton[] = [
  { id: 'axis', slots: [
    ['main', -5, -13, 10, 10, 'S'], ['support', -13, -13, 7, 7, 'E'], ['support', 6, -13, 7, 7, 'W'], ['yard', -5, -2, 10, 8],
    ['field', -13, 0, 8, 10], ['field', 5, 0, 8, 10],
  ] },
  { id: 'cloister', slots: [
    ['main', -5, -13, 10, 10, 'S'], ['yard', -13, -2, 26, 6], ['support', -13, -13, 7, 8, 'S'], ['support', 6, -13, 7, 8, 'S'],
    ['field', -13, 5, 9, 7], ['field', 4, 5, 9, 7],
  ] },
  { id: 'side', slots: [
    ['main', -13, -5, 10, 10, 'E'], ['yard', -3, -6, 9, 12], ['support', -13, -13, 8, 7, 'E'], ['field', 7, -6, 6, 8],
    ['field', 7, 3, 6, 8], ['support', -13, 6, 8, 6, 'E'],
  ] },
  { id: 'isolated', slots: [
    ['main', -5, -5, 10, 10, 'S'], ['support', -13, -13, 8, 7, 'S'], ['support', 5, -13, 8, 7, 'S'], ['field', -13, -5, 8, 10],
    ['field', 5, -5, 8, 10], ['yard', -5, 6, 10, 5], ['yard', -5, -13, 10, 8],
  ] },
];
/** Half side 8. */
export const ruinsSmall: RecipeSkeleton[] = [
  { id: 'beside', slots: [
    ['main', -8, -8, 8, 7, 'S'], ['support', 1, -8, 7, 6, 'S'], ['field', -8, 0, 6, 6], ['field', 2, 0, 6, 6],
  ] },
  { id: 'centre', slots: [
    ['main', -4, -1, 8, 7, 'S'], ['support', -8, -8, 8, 5, 'S'], ['support', 0, -8, 8, 5, 'S'],
  ] },
  { id: 'right', slots: [
    ['main', 0, -8, 8, 7, 'S'], ['support', -8, -8, 7, 6, 'S'], ['field', -8, 0, 6, 6], ['field', 2, 0, 6, 6],
  ] },
  { id: 'yard', slots: [
    ['main', -4, -8, 8, 7, 'S'], ['field', -8, 0, 6, 6], ['field', 2, 0, 6, 6], ['yard', -2, 0, 4, 6],
  ] },
];
/** Half side 10. */
export const ruinsMedium: RecipeSkeleton[] = [
  { id: 'nave', slots: [
    ['main', -5, -10, 10, 8, 'S'], ['support', -10, -10, 5, 6, 'S'], ['support', 5, -10, 5, 6, 'S'], ['yard', -5, -1, 10, 5],
    ['field', -10, -3, 5, 7], ['field', 5, -3, 5, 7], ['field', -10, 5, 7, 4], ['field', 3, 5, 7, 4],
  ] },
  { id: 'circle', slots: [
    ['main', -4, -4, 8, 8, 'S'], ['support', -10, -10, 7, 5, 'S'], ['support', 3, -10, 7, 5, 'S'], ['support', -10, -4, 6, 8, 'E'],
    ['support', 4, -4, 6, 8, 'W'], ['yard', -4, 5, 8, 3],
  ] },
  { id: 'gallery', slots: [
    ['main', -4, -10, 8, 7, 'S'], ['yard', -10, -2, 20, 4], ['field', -10, -10, 6, 8], ['field', 4, -10, 6, 8],
    ['support', -10, 3, 6, 6, 'N'], ['support', 4, 3, 6, 6, 'N'],
  ] },
  { id: 'corner', slots: [
    ['main', 1, -10, 9, 8, 'S'], ['support', -10, -10, 10, 5, 'S'], ['yard', -2, -1, 12, 5], ['field', -10, -4, 7, 7],
    ['field', -10, 4, 7, 5], ['field', 3, 4, 7, 5],
  ] },
];
/** Half side 7. */
export const towerSmall: RecipeSkeleton[] = [
  { id: 'tower', slots: [
    ['main', -4, -7, 8, 8, 'S'], ['yard', -4, 2, 8, 3],
  ] },
  { id: 'left', slots: [
    ['main', -7, -7, 8, 8, 'S'], ['field', 2, -7, 5, 5], ['yard', -7, 1, 8, 4],
  ] },
  { id: 'right', slots: [
    ['main', -1, -7, 8, 8, 'S'], ['field', -7, -7, 5, 5], ['yard', -1, 2, 8, 3],
  ] },
  { id: 'centre', slots: [
    ['main', -4, -3, 8, 8, 'S'], ['field', -7, -7, 5, 4], ['field', 2, -7, 5, 4],
  ] },
];
/** Half side 10. */
export const towerMedium: RecipeSkeleton[] = [
  { id: 'base', slots: [
    ['main', -4, -10, 8, 8, 'S'], ['support', -10, -10, 6, 6, 'E'], ['support', 4, -10, 6, 6, 'W'], ['yard', -4, -1, 8, 5],
    ['field', -10, -3, 6, 6], ['field', 4, -3, 6, 6],
  ] },
  { id: 'side', slots: [
    ['main', -10, -8, 8, 8, 'E'], ['yard', -2, -8, 6, 10], ['support', 4, -10, 6, 6, 'W'], ['field', 4, -3, 6, 6],
  ] },
  { id: 'front', slots: [
    ['main', -4, -5, 8, 8, 'S'], ['support', -10, -10, 10, 5, 'S'], ['support', 0, -10, 10, 5, 'S'], ['field', -10, -4, 6, 7],
    ['field', 4, -4, 6, 7], ['yard', -4, 4, 8, 4],
  ] },
  { id: 'back', slots: [
    ['main', -4, -10, 8, 8, 'S'], ['yard', -10, -1, 20, 3], ['support', -10, 3, 6, 5, 'N'], ['support', 4, 3, 6, 5, 'N'],
    ['field', -10, -10, 6, 8], ['field', 4, -10, 6, 8],
  ] },
];
