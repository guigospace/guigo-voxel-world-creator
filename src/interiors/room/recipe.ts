import type { RoomLayout } from './layout.js';
import type { Theme } from './theme.js';

/** Furnishes a room. Order matters: focal piece first, then work and storage pieces, decoration last. */
export type Recipe = (layout: RoomLayout, theme: Theme) => void;
