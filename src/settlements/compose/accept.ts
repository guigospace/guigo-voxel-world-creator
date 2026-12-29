import { getGenerator, hasGenerator, resolveGeneratorParams } from '../../core/registry.js';
import { hashString, Rng } from '../../core/rng.js';
import type { Footprint, JsonValue, ParamSpec } from '../../core/types.js';
import type { ComposeContext } from './spec.js';

/** Wanted params: a value, or several in order of preference (the first valid one is used). */
export type Wanted = Record<string, unknown>;

function valid(spec: ParamSpec, v: unknown): JsonValue | undefined {
  switch (spec.type) {
    case 'number': case 'int': {
      if (typeof v !== 'number') return undefined;
      const c = Math.min(spec.max, Math.max(spec.min, v));
      return spec.type === 'int' ? Math.round(c) : c;
    }
    case 'enum': return typeof v === 'string' && spec.options.includes(v) ? v : undefined;
    case 'boolean': return typeof v === 'boolean' ? v : undefined;
    case 'json': return v as JsonValue;
    default: return typeof v === 'string' ? v : undefined;
  }
}
/** Keeps only what the generator understands, so modules can evolve without breaking the settlements. */
export function acceptParams(asset: string, wanted: Wanted, seed = 1): Record<string, JsonValue> {
  const out: Record<string, JsonValue> = {};
  if (!hasGenerator(asset)) return { seed };
  const schema = getGenerator(asset).params as Record<string, ParamSpec>;
  for (const [key, value] of Object.entries(wanted)) {
    const spec = schema[key];
    if (!spec) continue;
    for (const option of Array.isArray(value) && spec.type !== 'json' ? value : [value]) {
      const v = valid(spec, option);
      if (v !== undefined) { out[key] = v; break; }
    }
  }
  return { ...out, seed };
}
export interface Piece { asset: string; params: Record<string, JsonValue>; size: Footprint }
/** Resolved params plus footprint, or null when the generator does not exist. */
export function pieceOf(ctx: ComposeContext, asset: string, wanted: Wanted = {}, seed = 1): Piece | null {
  const params = acceptParams(asset, wanted, seed), size = ctx.footprintOf(asset, params);
  return size && { asset, params, size };
}
/** Whether the generator can use at least one of these values for a param. */
export function supports(asset: string, key: string, values: readonly unknown[]): boolean {
  const spec = hasGenerator(asset) ? (getGenerator(asset).params as Record<string, ParamSpec>)[key] : undefined;
  return !!spec && values.some((v) => valid(spec, v) !== undefined);
}
/**
 * Finds where the front door of a building is, in metres to the side of its middle. Reads the `door` anchor,
 * so props never stand in front of it. One instance per composition: each distinct building is read once.
 */
export class DoorFinder {
  private readonly known = new Map<string, number>();
  offset(piece: Piece): number {
    const key = piece.asset + JSON.stringify(piece.params), found = this.known.get(key);
    if (found !== undefined) return found;
    const def = getGenerator(piece.asset); let x = 0;
    if (def.kind === 'model') {
      const r = resolveGeneratorParams(def, piece.params), bp = def.build(r.values, { seed: r.seed, rng: new Rng(hashString(`${def.id}:${r.seed}`)) });
      const doors = (bp.anchors ?? []).filter((a) => a.kind === 'door').sort((a, b) => b.position[2] - a.position[2]);
      if (doors[0]) x = doors[0].position[0] * bp.voxelSize;
    }
    this.known.set(key, x);
    return x;
  }
}
/** First generator of the list that exists. */
export function firstPiece(ctx: ComposeContext, options: { asset: string; params?: Wanted }[], seed = 1): Piece | null {
  for (const o of options) { const p = pieceOf(ctx, o.asset, o.params, seed); if (p) return p; }
  return null;
}
