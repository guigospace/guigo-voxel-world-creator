import type { RecipeSkeleton } from '../../recipe.js';

/** Hand-designed layouts, ported from the author's legacy generator. Slots: [kind, x, z, width, depth, facing, chance]. */
/** Half side 10. */
export const innSmall: RecipeSkeleton[] = [
  { id: 'back', slots: [
    ['main', -6, -10, 12, 8, 'S'], ['yard', -6, -1, 12, 5], ['field', -10, -10, 4, 8], ['field', 6, -10, 4, 8],
    ['field', -10, -1, 4, 7], ['field', 6, -1, 4, 7],
  ] },
  { id: 'centre', slots: [
    ['main', -6, -3, 12, 8, 'S'], ['support', -10, -10, 10, 5, 'S'], ['support', 0, -10, 10, 5, 'S'], ['field', -10, -4, 4, 8],
    ['field', 6, -4, 4, 8],
  ] },
  { id: 'side', slots: [
    ['main', -10, -6, 12, 8, 'E'], ['yard', 2, -6, 6, 10], ['field', -10, 3, 8, 5], ['field', 3, 5, 6, 4],
  ] },
  { id: 'front', slots: [
    ['main', -6, -10, 12, 8, 'S'], ['field', -10, -10, 4, 8], ['field', 6, -10, 4, 8], ['support', -10, -1, 8, 6, 'N'],
    ['support', 2, -1, 8, 6, 'N'],
  ] },
];
/** Half side 13. */
export const innMedium: RecipeSkeleton[] = [
  { id: 'house-back', slots: [
    ['main', -6, -13, 12, 8, 'S'], ['yard', -6, -4, 12, 6], ['support', -13, -13, 7, 8, 'E'], ['support', 6, -13, 7, 8, 'W'],
    ['field', -13, -4, 7, 8], ['field', 6, -4, 7, 8], ['support', -13, 5, 10, 7, 'E'],
  ] },
  { id: 'house-centre', slots: [
    ['main', -6, -4, 12, 8, 'S'], ['support', -13, -13, 12, 7, 'S'], ['support', 1, -13, 12, 7, 'S'], ['field', -13, -5, 7, 9],
    ['field', 6, -5, 7, 9], ['yard', -6, 5, 12, 5],
  ] },
  { id: 'house-side', slots: [
    ['main', -13, -6, 12, 8, 'E'], ['yard', -1, -6, 8, 10], ['support', -13, -13, 8, 7, 'S'], ['support', -3, -13, 10, 7, 'S'],
    ['field', 8, -6, 5, 10], ['field', -13, 3, 9, 8],
  ] },
  { id: 'hostel', slots: [
    ['main', -6, -13, 12, 8, 'S'], ['yard', -6, -4, 12, 5], ['support', -13, -13, 7, 8, 'E'], ['support', 6, -13, 7, 8, 'W'],
    ['field', -13, -4, 7, 8], ['field', 6, -4, 7, 8], ['field', -13, 5, 10, 6], ['field', 3, 5, 10, 6],
  ] },
];
/** Half side 11. */
export const postSmall: RecipeSkeleton[] = [
  { id: 'back', slots: [
    ['main', -6, -11, 12, 7, 'S'], ['yard', -6, -3, 12, 4], ['support', -11, -11, 5, 7, 'E'], ['support', 6, -11, 5, 7, 'W'],
    ['field', -11, -3, 5, 7], ['field', 6, -3, 5, 7], ['support', -11, 5, 8, 5, 'N'], ['support', 3, 5, 8, 5, 'N'],
  ] },
  { id: 'centre', slots: [
    ['main', -6, -3, 12, 7, 'S'], ['support', -11, -11, 11, 6, 'S'], ['support', 0, -11, 11, 6, 'S'], ['field', -11, -4, 5, 7],
    ['field', 6, -4, 5, 7], ['yard', -6, 5, 12, 4],
  ] },
  { id: 'wide', slots: [
    ['main', -11, -11, 12, 7, 'S'], ['support', 2, -11, 9, 7, 'S'], ['yard', -11, -3, 22, 5], ['support', -11, 3, 8, 6, 'N'],
    ['support', 3, 3, 8, 6, 'N'],
  ] },
  { id: 'fair', slots: [
    ['main', -6, -11, 12, 7, 'S'], ['yard', -11, -3, 22, 4], ['support', -11, 2, 9, 6, 'N'], ['support', 2, 2, 9, 6, 'N'],
    ['field', -11, -11, 5, 7], ['field', 6, -11, 5, 7],
  ] },
];
/** Half side 15. */
export const postMedium: RecipeSkeleton[] = [
  { id: 'market-back', slots: [
    ['main', -9, -15, 18, 10, 'S'], ['yard', -6, -4, 12, 5], ['support', -15, -15, 6, 10, 'E'], ['support', 9, -15, 6, 10, 'W'],
    ['field', -15, -3, 9, 8], ['field', 6, -3, 9, 8], ['support', -15, 6, 9, 6, 'N'], ['support', 6, 6, 9, 6, 'N'],
  ] },
  { id: 'market-centre', slots: [
    ['main', -9, -5, 18, 10, 'S'], ['yard', -9, 6, 18, 5], ['support', -15, -15, 10, 8, 'S'], ['support', -5, -15, 10, 8, 'S'],
    ['support', 5, -15, 10, 8, 'S'], ['field', -15, -6, 6, 10], ['field', 9, -6, 6, 10],
  ] },
  { id: 'wide-square', slots: [
    ['main', -9, -15, 18, 10, 'S'], ['yard', -15, -4, 30, 6], ['support', -15, -15, 6, 10, 'E'], ['support', 9, -15, 6, 10, 'W'],
    ['field', -15, 3, 10, 8], ['field', 5, 3, 10, 8],
  ] },
  { id: 'fair', slots: [
    ['main', -9, -15, 18, 10, 'S'], ['field', -15, -4, 7, 10], ['field', 8, -4, 7, 10], ['yard', -8, -4, 16, 8],
    ['support', -15, -15, 6, 10, 'E'], ['support', 9, -15, 6, 10, 'W'], ['field', -15, 7, 10, 7], ['field', 5, 7, 10, 7],
  ] },
];
/** Half side 9. */
export const huntersSmall: RecipeSkeleton[] = [
  { id: 'circle', slots: [
    ['main', -4, -5, 8, 8, 'S'], ['support', -9, -5, 5, 5, 'E'], ['support', 4, -5, 5, 5, 'W'], ['support', -9, 3, 7, 4, 'S'],
    ['support', 5, 3, 4, 4, 'W'], ['yard', -2, 4, 4, 3],
  ] },
  { id: 'line', slots: [
    ['main', -4, -9, 8, 8, 'S'], ['support', -9, -9, 5, 6, 'E'], ['support', 4, -9, 5, 6, 'W'], ['yard', -9, 0, 18, 4],
    ['support', -9, 4, 6, 3, 'S'], ['support', 3, 4, 6, 3, 'S'],
  ] },
  { id: 'beside', slots: [
    ['main', -9, -4, 8, 8, 'E'], ['yard', -1, -4, 5, 9], ['support', -9, -9, 6, 5, 'S'], ['support', -1, -9, 8, 5, 'S'],
    ['support', 5, -3, 4, 6, 'W'],
  ] },
  { id: 'traps', slots: [
    ['main', -4, -9, 8, 8, 'S'], ['support', -9, -9, 5, 6, 'E'], ['support', 4, -9, 5, 6, 'W'], ['field', -9, 0, 6, 6],
    ['field', 3, 0, 6, 6], ['yard', -3, 0, 6, 6],
  ] },
];
/** Half side 12. */
export const huntersMedium: RecipeSkeleton[] = [
  { id: 'circle', slots: [
    ['main', -4, -5, 8, 8, 'S'], ['support', -12, -9, 8, 6, 'E'], ['support', 4, -9, 8, 6, 'W'], ['support', -12, 3, 10, 4, 'S'],
    ['support', 6, 3, 6, 6, 'W'], ['yard', -2, 4, 4, 6],
  ] },
  { id: 'line', slots: [
    ['main', -4, 0, 8, 8, 'S'], ['support', -12, -12, 8, 6, 'S'], ['support', -4, -12, 8, 6, 'S'], ['support', 4, -12, 8, 6, 'S'],
    ['yard', -12, -6, 24, 6], ['field', -12, 1, 7, 8], ['field', 5, 1, 7, 8],
  ] },
  { id: 'clearing', slots: [
    ['main', -11, -4, 8, 8, 'E'], ['yard', -3, -5, 8, 10], ['support', -11, -12, 8, 6, 'S'], ['support', -3, -12, 8, 6, 'S'],
    ['support', 6, -6, 6, 6, 'W'], ['support', 6, 2, 6, 6, 'W'], ['field', -11, 5, 8, 6],
  ] },
  { id: 'double', slots: [
    ['main', -4, -12, 8, 8, 'S'], ['yard', -4, -3, 8, 7], ['support', -12, -12, 8, 6, 'E'], ['support', 4, -12, 8, 6, 'W'],
    ['field', -12, -3, 8, 7], ['field', 4, -3, 8, 7], ['support', -12, 5, 8, 6, 'N'], ['support', 4, 5, 8, 6, 'N'],
  ] },
];
/** Half side 15. */
export const workersSmall: RecipeSkeleton[] = [
  { id: 'street', slots: [
    ['main', -5, -15, 10, 8, 'S'], ['yard', -5, -6, 10, 14], ['support', -13, -6, 8, 6, 'E'], ['support', -13, 1, 8, 6, 'E'],
    ['support', 5, -6, 8, 6, 'W'], ['support', 5, 1, 8, 6, 'W'], ['field', -15, -15, 10, 8], ['field', 5, -15, 10, 8],
    ['field', -13, 8, 10, 6], ['field', 3, 8, 10, 6],
  ] },
  { id: 'square', slots: [
    ['main', -5, -15, 10, 8, 'S'], ['yard', -6, -6, 12, 12], ['support', -14, -6, 8, 6, 'E'], ['support', 6, -6, 8, 6, 'W'],
    ['support', -14, 1, 8, 6, 'E'], ['support', 6, 1, 8, 6, 'W'], ['field', -14, 8, 11, 6], ['field', 3, 8, 11, 6],
  ] },
  { id: 'rows', slots: [
    ['main', -5, -15, 10, 8, 'S'], ['yard', -15, -6, 30, 4], ['yard', -3, -1, 6, 14], ['support', -12, -1, 9, 6, 'N'],
    ['support', 3, -1, 9, 6, 'N'], ['support', -12, 6, 9, 6, 'S'], ['support', 3, 6, 9, 6, 'S'], ['field', -15, -15, 10, 8],
    ['field', 5, -15, 10, 8],
  ] },
  { id: 'u-shape', slots: [
    ['main', -5, -15, 10, 8, 'S'], ['support', -15, -15, 10, 7, 'S'], ['support', 5, -15, 10, 7, 'S'], ['yard', -15, -7, 30, 5],
    ['field', -15, -1, 12, 12], ['field', 3, -1, 12, 12], ['yard', -3, -1, 6, 12],
  ] },
];
/** Half side 22. */
export const workersMedium: RecipeSkeleton[] = [
  { id: 'main-street', slots: [
    ['main', -6, -22, 12, 8, 'S'], ['yard', -6, -13, 12, 26], ['support', -14, -12, 8, 6, 'E'], ['support', -14, -4, 8, 6, 'E'],
    ['support', -14, 4, 8, 6, 'E'], ['support', 6, -12, 8, 6, 'W'], ['support', 6, -4, 8, 6, 'W'], ['support', 6, 4, 8, 6, 'W'],
    ['field', -22, -12, 8, 20], ['field', 14, -12, 8, 20], ['support', -14, 12, 8, 8, 'E'], ['support', 6, 12, 8, 8, 'W'],
  ] },
  { id: 'square', slots: [
    ['main', -5, -20, 10, 8, 'S'], ['yard', -8, -11, 16, 18], ['support', -16, -11, 8, 6, 'E'], ['support', -16, -3, 8, 6, 'E'],
    ['support', -16, 5, 8, 6, 'E'], ['support', 8, -11, 8, 6, 'W'], ['support', 8, -3, 8, 6, 'W'], ['support', 8, 5, 8, 6, 'W'],
    ['field', -22, 12, 16, 9], ['field', 6, 12, 16, 9],
  ] },
  { id: 'two-streets', slots: [
    ['main', -5, -22, 10, 8, 'S'], ['yard', -22, -13, 44, 6], ['support', -22, -6, 8, 6, 'N'], ['support', -13, -6, 8, 6, 'N'],
    ['support', 5, -6, 8, 6, 'N'], ['support', 14, -6, 8, 6, 'N'], ['yard', -4, -6, 8, 16], ['support', -22, 3, 8, 6, 'S'],
    ['support', -13, 3, 8, 6, 'S'], ['support', 5, 3, 8, 6, 'S'], ['support', 14, 3, 8, 6, 'S'], ['yard', -22, 10, 44, 4],
    ['field', -22, 15, 12, 6], ['field', 10, 15, 12, 6],
  ] },
  { id: 'l-streets', slots: [
    ['main', -16, -22, 11, 8, 'S'], ['support', -3, -22, 9, 8, 'S'], ['support', 8, -22, 8, 8, 'S'], ['yard', -22, -13, 44, 5],
    ['support', -22, -7, 8, 6, 'N'], ['support', -13, -7, 8, 6, 'N'], ['yard', -4, -7, 8, 20], ['support', 5, -7, 8, 6, 'N'],
    ['support', 14, -7, 8, 6, 'N'], ['field', -22, 0, 17, 12], ['field', 5, 0, 17, 12], ['field', -22, 13, 12, 8],
    ['field', 10, 13, 12, 8],
  ] },
];
/** Half side 11. */
export const lodgeSmall: RecipeSkeleton[] = [
  { id: 'hall', slots: [
    ['main', -6, -11, 11, 8, 'S'], ['yard', -6, -2, 9, 7], ['kitchen', 3, -2, 8, 7], ['support', -11, -11, 5, 6, 'E'],
    ['support', 5, -11, 6, 6, 'W'], ['field', -11, -2, 5, 7],
  ] },
  { id: 'kitchen-back', slots: [
    ['main', -11, -11, 11, 8, 'S'], ['kitchen', 3, -8, 8, 7], ['yard', -11, -2, 14, 8], ['support', 3, 0, 6, 5, 'W'],
    ['field', -11, 6, 8, 4],
  ] },
  { id: 'kitchen-left', slots: [
    ['main', -5, -11, 11, 8, 'S'], ['kitchen', -11, -3, 8, 7], ['support', -11, -11, 6, 6, 'E'], ['support', 6, -11, 5, 6, 'W'],
    ['yard', -3, -2, 7, 8], ['support', 4, -2, 7, 7, 'W'], ['field', -11, 5, 8, 5],
  ] },
  { id: 'tents', slots: [
    ['main', -6, -11, 11, 8, 'S'], ['kitchen', -11, -2, 8, 7], ['yard', -3, -2, 10, 7], ['field', 7, -2, 4, 7],
    ['support', -11, -11, 5, 6, 'E'], ['support', 5, -11, 6, 6, 'W'], ['field', -11, 6, 6, 4], ['field', 5, 6, 6, 4],
  ] },
];
/** Half side 13. */
export const lodgeMedium: RecipeSkeleton[] = [
  { id: 'hall-back', slots: [
    ['main', -6, -13, 12, 8, 'S'], ['yard', -4, -4, 9, 5], ['kitchen', -13, -4, 9, 8], ['support', -13, -13, 7, 7, 'E'],
    ['support', 6, -13, 7, 8, 'W'], ['field', 5, -4, 8, 8],
  ] },
  { id: 'hall-centre', slots: [
    ['main', -6, -4, 11, 8, 'S'], ['kitchen', 5, -4, 8, 8], ['field', -13, -5, 7, 9], ['support', -13, -13, 12, 7, 'S'],
    ['support', 1, -13, 12, 7, 'S'], ['yard', -6, 5, 12, 5],
  ] },
  { id: 'hall-side', slots: [
    ['main', -13, -6, 11, 8, 'E'], ['yard', -2, -6, 7, 10], ['kitchen', 5, -5, 8, 8], ['support', -13, -13, 8, 6, 'S'],
    ['support', -3, -13, 10, 6, 'S'], ['field', -13, 3, 9, 8], ['field', 6, 5, 7, 6],
  ] },
  { id: 'kitchen-side', slots: [
    ['main', -6, -13, 11, 8, 'S'], ['kitchen', 5, -13, 8, 8], ['support', -13, -13, 7, 8, 'E'], ['yard', -6, -4, 12, 6],
    ['field', -13, -4, 7, 8], ['field', 6, -4, 7, 8], ['field', -13, 5, 10, 6], ['field', 3, 5, 10, 6],
  ] },
];
