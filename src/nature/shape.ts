import type { BlueprintBuilder } from '../core/builder.js';
import type { Rng } from '../core/rng.js';
import type { TextureRef, Vec3 } from '../core/types.js';

/** Rounds to an integer, never -0 (which would not survive JSON). */
export const int = (n: number): number => Math.round(n) + 0;
/** Rounds to one decimal, for radii and noise. */
export const dec = (n: number): number => Math.round(n * 10) / 10 + 0;
export const v3 = (x: number, y: number, z: number): Vec3 => [int(x), int(y), int(z)];
export const TAU = Math.PI * 2;

/** `count` angles around a circle with random phase and jitter (0..1 of the gap). */
export function ring(rng: Rng, count: number, jitter = 0.5): number[] {
  const phase = rng.next() * TAU;
  return Array.from({ length: count }, (_, i) => phase + ((i + (rng.next() - 0.5) * jitter) / count) * TAU);
}
/** Same texture, brighter or darker. */
export function shaded(tex: TextureRef, shade: number): TextureRef {
  const use = typeof tex === 'string' ? { id: tex } : tex;
  return { ...use, shade: Math.round((use.shade ?? 1) * shade * 100) / 100 };
}
/** Param default "" means automatic. */
export const pickTexture = (chosen: TextureRef, natural: TextureRef): TextureRef => (chosen === '' ? natural : chosen);
/** Erases what went under the ground, so the model stands exactly on y = 0. */
export function trimBelow(b: BlueprintBuilder, radius: number, depth = 12): void {
  const r = Math.ceil(radius);
  b.part('ground-cut').carve([-r, -depth, -r], [r, 0, r]);
}
/** Keeps [x, z] at most `max` from the axis. */
export function limit(x: number, z: number, max: number): [number, number] {
  const d = Math.hypot(x, z), m = Math.max(0, max);
  return d <= m || d === 0 ? [x, z] : [(x / d) * m, (z / d) * m];
}
