import type { RecipeSkeleton } from '../../recipe.js';

/** Hand-designed layouts, ported from the author's legacy generator. Slots: [kind, x, z, width, depth, facing, chance]. */
/** Half side 11. */
export const farmSmall: RecipeSkeleton[] = [
  { id: 'row', slots: [
    ['main', -5, -11, 10, 8, 'S'], ['support', -11, -11, 6, 8, 'E'], ['support', 5, -11, 6, 8, 'W'], ['yard', -3, -2, 6, 6],
    ['field', -11, -2, 8, 8], ['field', 3, -2, 8, 8],
  ] },
  { id: 'pen', slots: [
    ['main', -11, -11, 10, 8, 'S'], ['pen', 1, -11, 10, 10, 'W'], ['yard', -11, -2, 8, 6], ['field', -11, 4, 8, 6],
    ['field', 3, 1, 8, 9],
  ] },
  { id: 'wide-field', slots: [
    ['field', -11, -11, 22, 8], ['main', -5, -3, 10, 8, 'S'], ['support', -11, -3, 6, 8, 'E'], ['support', 5, -3, 6, 8, 'W'],
    ['yard', -3, 5, 6, 4],
  ] },
  { id: 'side-pen', slots: [
    ['field', -11, -11, 14, 8], ['pen', 3, -11, 8, 8, 'W'], ['main', -11, -2, 10, 8, 'E'], ['yard', -1, -2, 6, 6],
    ['support', 5, -2, 6, 6, 'W'], ['field', 3, 4, 8, 6],
  ] },
];
/** Half side 17. */
export const farmMedium: RecipeSkeleton[] = [
  { id: 'row', slots: [
    ['field', -16, -16, 10, 10], ['field', -5, -16, 10, 10], ['field', 6, -16, 10, 10], ['support', -16, -4, 10, 9, 'E'],
    ['support', 6, -4, 10, 9, 'W'], ['yard', -5, -4, 10, 9], ['main', -5, 5, 10, 8, 'S'],
  ] },
  { id: 'closed-yard', slots: [
    ['main', -5, -16, 10, 8, 'S'], ['support', -16, -6, 10, 10, 'E'], ['support', 6, -6, 10, 10, 'W'], ['yard', -5, -6, 10, 10],
    ['field', -16, 6, 12, 9], ['field', 4, 6, 12, 9],
  ] },
  { id: 'big-pen', slots: [
    ['support', -16, -16, 12, 9, 'S'], ['main', 4, -16, 11, 8, 'S'], ['yard', 4, -8, 11, 3], ['pen', -16, -5, 16, 12, 'E'],
    ['field', 2, -4, 14, 10], ['field', -16, 8, 12, 7], ['support', 4, 7, 12, 8, 'S'],
  ] },
  { id: 'l-shape', slots: [
    ['field', -16, -16, 32, 8], ['field', -16, -7, 10, 12], ['main', -3, -3, 10, 8, 'S'], ['support', 9, -7, 7, 10, 'W'],
    ['yard', -2, 5, 4, 3], ['pen', -16, 7, 14, 8, 'E'], ['support', 2, 8, 14, 7, 'N'],
  ] },
  { id: 'orchard', slots: [
    ['field', -16, -16, 14, 11], ['field', 0, -16, 16, 8], ['main', -16, -3, 10, 8, 'E'], ['yard', -5, -4, 9, 9],
    ['pen', 4, -6, 12, 10, 'W'], ['support', -16, 7, 12, 8, 'E'], ['support', 4, 7, 12, 8, 'N', 0.7],
  ] },
];
/** Half side 9. */
export const mineSmall: RecipeSkeleton[] = [
  { id: 'mouth', slots: [
    ['main', -4, -9, 8, 7, 'S'], ['support', -9, -9, 5, 7, 'E'], ['support', 4, -9, 5, 7, 'W'], ['yard', -4, -2, 8, 5],
    ['field', -9, 0, 5, 8], ['field', 4, 0, 5, 8],
  ] },
  { id: 'side', slots: [
    ['main', -9, -4, 8, 7, 'E'], ['support', -9, -9, 8, 5, 'S'], ['yard', -1, -4, 5, 7], ['field', 4, -9, 5, 8],
    ['field', 4, 1, 5, 7],
  ] },
  { id: 'back', slots: [
    ['main', -9, -9, 8, 7, 'S'], ['support', 0, -9, 9, 8, 'S'], ['yard', -9, -2, 8, 5], ['field', -9, 3, 6, 5],
    ['field', 3, 0, 6, 8],
  ] },
  { id: 'wide-yard', slots: [
    ['main', -4, -9, 8, 7, 'S'], ['field', -9, -9, 5, 7], ['support', 4, -9, 5, 7, 'W'], ['yard', -9, -2, 18, 4],
    ['field', -9, 3, 6, 5], ['field', 3, 3, 6, 5],
  ] },
];
/** Half side 14. */
export const mineMedium: RecipeSkeleton[] = [
  { id: 'mouth-back', slots: [
    ['main', -5, -14, 10, 8, 'S'], ['yard', -5, -6, 10, 6], ['support', -14, -8, 8, 9, 'E'], ['support', 6, -8, 8, 9, 'W'],
    ['field', -14, 3, 9, 9], ['field', 5, 3, 9, 9],
  ] },
  { id: 'mouth-side', slots: [
    ['main', -14, -4, 9, 8, 'E'], ['yard', -5, -5, 10, 10], ['support', -14, -14, 10, 9, 'S'], ['field', 5, -14, 9, 13],
    ['support', -14, 6, 10, 7, 'E'], ['field', 5, 4, 9, 9],
  ] },
  { id: 'gallery', slots: [
    ['main', -6, -14, 12, 8, 'S'], ['support', -14, -14, 8, 8, 'E'], ['support', 7, -14, 7, 8, 'W'], ['yard', -14, -5, 28, 5],
    ['field', -14, 1, 11, 12], ['field', 3, 1, 11, 12],
  ] },
  { id: 'open-ground', slots: [
    ['main', -4, -4, 10, 8, 'S'], ['support', -14, -14, 9, 9, 'S'], ['field', -4, -14, 10, 9], ['support', 6, -14, 8, 9, 'W'],
    ['yard', -14, -4, 10, 8], ['yard', 6, -4, 8, 8], ['field', -14, 5, 11, 8], ['field', 3, 5, 11, 8],
  ] },
];
/** Half side 9. */
export const sawmillSmall: RecipeSkeleton[] = [
  { id: 'line', slots: [
    ['main', -4, -9, 9, 6, 'S'], ['field', -9, -9, 5, 6], ['yard', -4, -3, 8, 5], ['field', -9, -3, 5, 11],
    ['field', 4, 0, 5, 8],
  ] },
  { id: 'canal', slots: [
    ['field', -9, -9, 18, 5], ['main', -9, -4, 9, 6, 'E'], ['yard', 0, -4, 9, 6], ['field', -9, 2, 6, 6],
    ['field', 3, 3, 6, 5],
  ] },
  { id: 'middle', slots: [
    ['field', -9, -9, 18, 5], ['main', -4, -4, 9, 6, 'S'], ['support', -9, -4, 5, 7, 'E'], ['yard', -4, 2, 8, 4],
    ['field', 4, 3, 5, 5], ['field', -9, 3, 5, 5],
  ] },
  { id: 'folded', slots: [
    ['main', -4, -9, 9, 6, 'S'], ['support', -9, -9, 5, 7, 'E'], ['yard', -4, -3, 8, 5], ['field', -9, -2, 5, 10],
    ['field', 4, 0, 5, 8],
  ] },
];
/** Half side 13. */
export const sawmillMedium: RecipeSkeleton[] = [
  { id: 'line', slots: [
    ['main', -5, -13, 11, 7, 'S'], ['yard', -5, -6, 11, 6], ['support', -13, -13, 8, 12, 'E'], ['support', 7, -13, 6, 12, 'W'],
    ['field', -13, 1, 10, 11], ['field', 3, 1, 10, 11],
  ] },
  { id: 'side-canal', slots: [
    ['field', -13, -13, 26, 7], ['main', -3, -4, 11, 7, 'S'], ['support', -13, -4, 9, 8, 'E'], ['yard', 8, -4, 5, 8],
    ['field', -13, 5, 10, 7], ['field', 3, 5, 10, 7],
  ] },
  { id: 'log-yard', slots: [
    ['main', -13, -13, 11, 7, 'S'], ['support', -1, -13, 7, 8, 'S'], ['field', 7, -13, 6, 9], ['yard', -13, -5, 12, 8],
    ['support', 1, -4, 12, 8, 'S'], ['field', -13, 4, 10, 8], ['field', 3, 4, 10, 8],
  ] },
  { id: 'depot', slots: [
    ['main', -6, -3, 12, 7, 'S'], ['field', -13, -13, 13, 9], ['field', 1, -13, 12, 9], ['support', -13, -3, 7, 8, 'E'],
    ['support', 6, -3, 7, 8, 'W'], ['field', -13, 6, 10, 6], ['field', 3, 6, 10, 6],
  ] },
];
/** Half side 11. */
export const plantationSmall: RecipeSkeleton[] = [
  { id: 'strips', slots: [
    ['main', -5, -11, 10, 8, 'S'], ['yard', -5, -2, 10, 8], ['field', -11, -11, 6, 8], ['field', 5, -11, 6, 8],
    ['field', -11, -2, 6, 12], ['field', 5, -2, 6, 12],
  ] },
  { id: 'big', slots: [
    ['main', -5, -3, 10, 8, 'S'], ['field', -11, -11, 22, 7], ['field', -11, -3, 6, 12], ['field', 5, -3, 6, 12],
    ['yard', -5, 6, 10, 3],
  ] },
  { id: 'row', slots: [
    ['main', -11, -11, 10, 8, 'S'], ['support', 0, -11, 11, 7, 'S'], ['yard', -11, -2, 22, 4], ['field', -11, 3, 10, 6],
    ['field', 3, 3, 8, 6],
  ] },
  { id: 'supports', slots: [
    ['main', -5, -11, 10, 8, 'S'], ['support', -11, -11, 6, 8, 'E'], ['support', 5, -11, 6, 8, 'W'], ['yard', -5, -2, 10, 6],
    ['field', -11, -2, 6, 12], ['field', 5, -2, 6, 12],
  ] },
];
/** Half side 17. */
export const plantationMedium: RecipeSkeleton[] = [
  { id: 'strips', slots: [
    ['main', -5, -17, 10, 8, 'S'], ['yard', -5, -8, 10, 20], ['field', -17, -17, 12, 10], ['field', 5, -17, 12, 10],
    ['support', -17, -6, 12, 8, 'E'], ['support', 5, -6, 12, 8, 'W'], ['field', -17, 3, 12, 13], ['field', 5, 3, 12, 13],
  ] },
  { id: 'big-field', slots: [
    ['main', -5, -3, 10, 8, 'S'], ['field', -17, -17, 34, 8], ['support', -17, -8, 12, 10, 'E'], ['support', 5, -8, 12, 10, 'W'],
    ['yard', -5, -8, 10, 5], ['field', -17, 3, 12, 13], ['field', 5, 3, 12, 13], ['yard', -5, 6, 10, 6],
  ] },
  { id: 'rows', slots: [
    ['main', -17, -17, 10, 8, 'S'], ['yard', -17, -8, 34, 5], ['support', -6, -17, 10, 8, 'S'], ['support', 6, -17, 11, 8, 'S'],
    ['field', -17, -2, 12, 9], ['field', 5, -2, 12, 9], ['field', -17, 8, 12, 8], ['field', 5, 8, 12, 8],
  ] },
  { id: 'blocks', slots: [
    ['main', -5, -17, 10, 8, 'S'], ['yard', -5, -8, 10, 6], ['field', -17, -17, 12, 9], ['field', 5, -17, 12, 9],
    ['support', -17, -7, 10, 9, 'E'], ['support', 7, -7, 10, 9, 'W'], ['field', -17, 3, 13, 13], ['field', 4, 3, 13, 13],
    ['yard', -4, -1, 8, 5],
  ] },
];
/** Half side 11. */
export const fisherySmall: RecipeSkeleton[] = [
  { id: 'dock', slots: [
    ['main', -4, -11, 8, 7, 'S'], ['yard', 0, -3, 6, 8], ['water', -11, -3, 11, 8], ['support', 5, -11, 6, 6, 'S'],
  ] },
  { id: 'back', slots: [
    ['main', -11, -11, 8, 7, 'S'], ['support', -2, -11, 9, 6, 'S'], ['water', -11, -3, 10, 8], ['field', 2, -3, 8, 8],
  ] },
  { id: 'lake-north', slots: [
    ['main', 3, -11, 8, 7, 'S'], ['water', -11, -11, 11, 8], ['support', -11, -2, 9, 6, 'E'], ['yard', 0, -2, 5, 8],
  ] },
  { id: 'right', slots: [
    ['main', -4, -11, 8, 7, 'S'], ['water', 1, -3, 10, 8], ['support', -11, -3, 8, 6, 'E'], ['yard', -3, -3, 4, 8],
  ] },
];
/** Half side 13. */
export const fisheryMedium: RecipeSkeleton[] = [
  { id: 'left-dock', slots: [
    ['main', -4, -13, 8, 7, 'S'], ['yard', -3, -5, 7, 5], ['water', -13, -4, 10, 10], ['support', -13, -13, 9, 7, 'E'],
    ['support', 4, -13, 9, 7, 'W'], ['field', 5, -4, 8, 9], ['support', 5, 6, 8, 6, 'N'],
  ] },
  { id: 'lake-back', slots: [
    ['main', -4, -4, 8, 7, 'S'], ['water', -13, -13, 13, 8], ['support', 1, -13, 12, 8, 'S'], ['field', -13, -4, 9, 9],
    ['field', 4, -4, 9, 9], ['yard', -4, 4, 8, 5],
  ] },
  { id: 'lake-side', slots: [
    ['main', -13, -6, 8, 7, 'E'], ['yard', -5, -6, 6, 12], ['water', 1, -13, 12, 10], ['support', -13, -13, 12, 6, 'S'],
    ['field', 2, -2, 11, 8], ['support', -13, 2, 8, 6, 'N'],
  ] },
  { id: 'right-dock', slots: [
    ['main', -4, -13, 8, 7, 'S'], ['yard', -4, -5, 7, 6], ['support', -13, -13, 9, 7, 'E'], ['support', 4, -13, 9, 7, 'W'],
    ['field', -13, -5, 9, 8], ['water', 3, -4, 10, 9], ['field', -13, 4, 9, 8],
  ] },
];
