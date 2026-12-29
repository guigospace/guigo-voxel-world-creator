import type { BufferGeometry } from 'three';
import { compileLayers, lightBlueprint } from '../core/compile.js';
import { localAnchors, type AnchorPoint } from '../export/anchors.js';
import type { ResolvedModel } from '../scene/index.js';
import { fieldGeometry } from './field.js';
import { animatedGeometry } from './motion.js';

/** Geometries of one model key. Every level uses origin "none", so all of them share the pivot of the blueprint. */
export interface ModelGeometry {
  key: string; voxelSize: number; anchors: AnchorPoint[];
  /** Reduction factor (1, 2, 4, 8) to geometry. Factor 1 always exists. */
  levels: Map<number, BufferGeometry>;
  /** See-through panes, drawn apart at full detail. From further away they are ordinary voxels. */
  glass: BufferGeometry | null;
  /** Has details for close range only, so it is always drawn with levels of detail, even a single copy. */
  layered: boolean;
}
/** Builds geometries on demand and keeps them by model key. */
export class GeometryStore {
  private readonly entries = new Map<string, ModelGeometry>();
  get size(): number { return this.entries.size; }
  get(key: string): ModelGeometry | undefined { return this.entries.get(key); }

  /** Geometry of a model with at least the given reduction factors. Throws when the blueprint does not compile. */
  build(model: ResolvedModel, factors: readonly number[] = [1]): ModelGeometry {
    let e = this.entries.get(model.key);
    if (e && factors.every((f) => e!.levels.has(f))) return e;
    const blueprint = model.blueprint(), size = blueprint.voxelSize, layers = compileLayers(blueprint, { seed: model.seed, edits: model.edits });
    if (!e) this.entries.set(model.key, e = { key: model.key, voxelSize: size, anchors: localAnchors(blueprint), levels: new Map(), layered: blueprint.parts.some((p) => p.detail === 'near'), glass: layers.still.hasGlass ? layers.still.geometry(size, { glass: 'only' }) : null });
    // from afar only the lasting parts are drawn; they are thin, so a block counts with few voxels in it
    const far = e.layered && factors.some((f) => f > 1) ? compileLayers(lightBlueprint(blueprint), { seed: model.seed, edits: model.edits }) : layers;
    for (const f of new Set([1, ...factors])) if (!e.levels.has(f)) e.levels.set(f, e.layered ? fieldGeometry(f > 1 ? far.still.reduce(f, 0.06) : layers.still, size * f) : animatedGeometry(layers, size, f));
    return e;
  }
  /** Empties the simplified levels, once they were copied into a shared batch. They are built again if somebody asks. */
  release(key: string): void {
    const e = this.entries.get(key);
    if (e) for (const [f, g] of e.levels) if (f > 1) { for (const name of Object.keys(g.attributes)) g.deleteAttribute(name); g.setIndex(null); e.levels.delete(f); }
  }
  /** Frees the geometries whose key is not in `used`. */
  prune(used: { has(key: string): boolean }): void {
    for (const [key, e] of this.entries) if (!used.has(key)) { for (const g of e.levels.values()) g.dispose(); e.glass?.dispose(); this.entries.delete(key); }
  }
  clear(): void { this.prune(new Set()); }
}
