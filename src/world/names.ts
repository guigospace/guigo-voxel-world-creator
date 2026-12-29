import type { Rng } from '../core/rng.js';

const FIRST = ['Oak', 'Ash', 'Stone', 'River', 'Raven', 'Wolf', 'Bright', 'Amber', 'Fern', 'Iron', 'Silver', 'Elder', 'Green', 'Winter', 'Thorn', 'Fox', 'High', 'Marsh', 'Red', 'Moon'];
const LAST = ['ford', 'dale', 'wick', 'ton', 'brook', 'field', 'haven', 'bridge', 'mere', 'stead', 'gate', 'wood', 'hollow', 'crest', 'bury', 'watch'];
/** Invented place name, not repeated within `used`. */
export function placeName(rng: Rng, used: Set<string>): string {
  for (let i = 0; i < 60; i++) { const n = rng.pick(FIRST) + rng.pick(LAST); if (!used.has(n)) { used.add(n); return n; } }
  const n = `${rng.pick(FIRST)}${rng.pick(LAST)} ${used.size}`; used.add(n); return n;
}
