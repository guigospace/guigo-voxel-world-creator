import type { Rng } from '../../core/rng.js';
import { cutRectangle, edgeLength, offsetOutline, polygon, rectangle, starOutline, type Outline } from './geometry.js';

export const LAYOUTS = ['rectangular', 'polygon', 'round', 'concentric', 'star', 'irregular', 'hill'] as const;
export type FortressLayout = (typeof LAYOUTS)[number];

/** Outline of the wall axis for a layout inside `width` x `depth`. `front` = shortest usable front edge. */
export function layoutOutline(layout: FortressLayout, width: number, depth: number, front: number, rng: Rng): Outline {
  const fitting = (most: number): number => { for (let n = most; n > 4; n--) if (edgeLength(polygon(n, width, depth)[0]!, polygon(n, width, depth)[1]!) >= front) return n; return 0; };
  switch (layout) {
    case 'polygon': { const n = fitting(6); return n ? polygon(n, width, depth) : rectangle(width, depth); }
    case 'round': case 'hill': { const n = fitting(10); return n ? polygon(n, width, depth) : rectangle(width, depth); }
    case 'irregular': {
      const n = fitting(7);
      if (!n) return rectangle(width, depth);
      return polygon(n, width, depth, Array.from({ length: n }, (_, i) => (i < 2 ? 1 : rng.range(0.8, 1))));
    }
    case 'star': {
      const reach = 6, shoulder = 10, side = Math.min(width, depth) - 2 * reach * Math.SQRT1_2;
      return side - 2 * shoulder >= front ? starOutline(rectangle(width - 2 * reach * Math.SQRT1_2, depth - 2 * reach * Math.SQRT1_2), shoulder, reach) : rectangle(width, depth);
    }
    default: return rectangle(width, depth);
  }
}
/** Line of a moat `distance` metres outside the walls, with soft corners. */
export function moatLine(outline: Outline, star: boolean, distance: number): Outline {
  const xs = outline.map((p) => Math.abs(p[0])), zs = outline.map((p) => Math.abs(p[1])), w = 2 * (Math.max(...xs) + distance), d = 2 * (Math.max(...zs) + distance);
  return star || outline.length === 4 ? cutRectangle(w, d, distance + 1, 3) : offsetOutline(outline, distance);
}
