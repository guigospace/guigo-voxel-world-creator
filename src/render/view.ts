import type { Lamp } from './atmosphere.js';
import { Group, Vector3, type Box3, type Camera, type Mesh, type Raycaster } from 'three';
import { resolveScene, type ResolvedModel, type ResolvedScene } from '../scene/index.js';
import { applyTransform } from '../core/math.js';
import { isTerrain, type Terrain } from '../terrain/sampler.js';
import type { WorldDocument } from '../core/types.js';
import { GeometryStore } from './geometry-store.js';
import { lodFactors, modelSize, VOXEL_RATIO, type LODOptions } from './lod.js';
import { BatchLayer } from './batch-layer.js';
import { isInterior, ModelBatch, modelMesh } from './model-batch.js';
import { backdropKey, backdropSteps } from '../world/backdrop.js';
import { createBackdrop, disposeBackdrop, type BackdropOptions } from './backdrop.js';
import { Effects, effectOf, type Emitter } from './effects.js';
import { boundsOf, pick, type Pickable, type PickResult } from './picking.js';
import { setMotionTime } from './motion.js';
import { TerrainLayer } from './terrain-layer.js';

export interface WorldViewOptions extends LODOptions {
  /** From this number of copies on, a model joins the shared batches with levels of detail (default 3; 1 = everything, the fastest for games). Furniture inside buildings always does. */
  instanceFrom?: number;
  /** Metres per block for big single models (a cavern, a castle): only the blocks in sight are drawn, and the far ones simplified. Their mesh is then a parent of blocks. Default: whole models; 16 suits games with rooms and caves. */
  chunks?: number;
  /** Metres around the camera in which the blocks keep full detail. Default: until a voxel gets smaller than some 3 pixels. */
  chunkReach?: number;
  /** Default true. Lights and the renderer are yours: turn their shadows on too. */
  castShadow?: boolean;
  /** The ground also casts shadows (default false: costly and rarely visible). */
  terrainShadow?: boolean;
  /** Without a document terrain, creates a flat stage so roads and yards can be seen. */
  stage?: boolean;
  /** Sway of trees and grass in metres at 1 m of height, for instanced plants (default 0; try 0.01). */
  wind?: number;
  /** Tone variation between copies, 0.1 = 10% (default 0). */
  tint?: number;
  /** Smoke, sparks and drops at chimneys, fires and fountains (default true). */
  effects?: boolean;
  /** Scenery beyond the edge of the map, without collision. Default: what the document says; `false` never, `true` or details always. */
  backdrop?: boolean | BackdropOptions;
}
export interface BuildProgress { done: number; total: number; label: string }
export interface AsyncOptions {
  onProgress?: (p: BuildProgress) => void;
  /** Time between pauses in milliseconds (default 12). */
  budgetMs?: number;
  /** Stops the build; the promise rejects with an AbortError. What was already built stays. */
  signal?: AbortSignal;
}
interface Placed extends Pickable { batch: ModelBatch; index: number }

/**
 * Draws a WorldDocument with Three.js.
 *
 *   const view = createWorldView(doc); scene.add(view.group);
 *   // every frame:
 *   view.update(camera, seconds);
 *
 * The group can be moved, rotated and scaled; levels of detail use world distances.
 */
export class WorldView {
  readonly group = new Group();
  private readonly models = new Group();
  private readonly store = new GeometryStore();
  private readonly terrain: TerrainLayer;
  private readonly batches = new Map<string, ModelBatch>();
  private readonly layer: BatchLayer;
  private readonly failed = new Map<string, string>();
  private placed = new Map<string, Placed>();
  private readonly hidden = new Set<string>();
  private effects: Effects | null = null;
  private lamps: Lamp[] | null = null;
  private backdrop: Group | null = null;
  private backdropSpec = '';
  private scene: ResolvedScene = { models: [], terrain: null, warnings: [] };
  private textures = '[]';
  private run = 0;
  private readonly eye = new Vector3();
  private disposed = false;
  constructor(private readonly options: WorldViewOptions = {}) {
    this.group.name = 'world'; this.models.name = 'models';
    this.layer = new BatchLayer(this.models, options.wind ?? 0, options.tint ?? 0);
    this.terrain = new TerrainLayer(options.terrainShadow ?? false);
    this.group.add(this.terrain.group, this.models);
  }

  /** Shows a document (or the new state of the same one). Only what changed is rebuilt. */
  setDocument(doc: WorldDocument): void { for (const _ of this.steps(doc, ++this.run)); }
  /** Same, pausing between models so the page keeps responding. A newer call replaces an unfinished one. Resolves to false when replaced. */
  async setDocumentAsync(doc: WorldDocument, options: AsyncOptions = {}): Promise<boolean> {
    const run = ++this.run, budget = options.budgetMs ?? 12;
    let last = performance.now();
    for (const p of this.steps(doc, run)) {
      options.onProgress?.(p);
      if (performance.now() - last < budget) continue;
      await pause();
      if (options.signal?.aborted) { if (run === this.run) this.run++; throw new DOMException('World build cancelled', 'AbortError'); }
      if (run !== this.run || this.disposed) return false;
      last = performance.now();
    }
    return run === this.run;
  }

  /** Call every frame: chooses levels of detail and moves water and plants. `time` in seconds. */
  update(camera: Camera, time: number = performance.now() / 1000): void {
    this.layer.update(camera, time);
    camera.getWorldPosition(this.eye);
    for (const b of this.batches.values()) b.update(this.eye);
    this.terrain.setTime(time); setMotionTime(time); this.effects?.setTime(time); (this.backdrop?.userData.setTime as ((t: number) => void) | undefined)?.(time);
  }
  /** Multiplies the `wind` option: 0 = calm, 1 = as given, 3 = storm. See `Atmosphere.wind`. */
  setWind(strength: number): void { this.layer.setWind(strength); }
  /** First thing hit by the ray. `water: false` looks through the water. */
  pick(raycaster: Raycaster, options: { water?: boolean } = {}): PickResult | null {
    return pick(raycaster, this.group, this.placed.values(), this.terrain.group, options.water ?? true);
  }
  /** Ground height in metres (0 without terrain), in the space of the group. */
  heightAt(x: number, z: number): number { return this.scene.terrain?.height(x, z) ?? 0; }
  /** Box of a node and everything inside it, relative to the group. Null when nothing is drawn there. */
  bounds(path?: string): Box3 | null {
    const box = boundsOf(path === undefined ? this.placed.values() : this.under(path));
    return box.isEmpty() ? null : box;
  }
  /** The mesh of a model, or null when it does not exist or is drawn in the shared batches (see `extract`). */
  getObject(path: string): Mesh | null { const p = this.placed.get(path); return p ? p.batch.meshes[p.index] ?? null : null; }
  /** Hides a model and returns a separate mesh of it, placed the same way, to animate or pick up. Add it to `view.group`. The geometry belongs to the view. */
  extract(path: string): Mesh | null {
    const p = this.placed.get(path);
    if (!p) return null;
    this.setVisible(path, false);
    return modelMesh(p.geometry, p.model, this.options.castShadow ?? true);
  }
  /** Shows or hides a node and everything inside it. Kept after setDocument. */
  setVisible(path: string, visible: boolean): boolean {
    let any = false;
    for (const p of this.under(path)) {
      any = true; p.visible = visible; p.batch.setVisible(p.index, visible);
      if (visible) this.hidden.delete(p.model.path); else this.hidden.add(p.model.path);
    }
    if (any) this.renewEffects();
    return any;
  }
  /** Where the visible lamps, candles and fires are, in world metres. The list is kept until the models change. */
  lights(): readonly Lamp[] {
    if (this.lamps) return this.lamps;
    this.lamps = []; this.group.updateWorldMatrix(true, false);
    for (const p of this.placed.values()) if (p.visible) for (const a of p.geometry.anchors) if (a.kind === 'light') this.lamps.push(Object.assign(new Vector3(...applyTransform(p.model.transform, a.position)).applyMatrix4(this.group.matrixWorld), a.color ? { color: a.color } : {}));
    return this.lamps;
  }
  /** Paths of the drawn models. */
  paths(): string[] { return [...this.placed.keys()]; }
  /** Problems of the current document. */
  get warnings(): string[] { return [...this.scene.warnings, ...this.failed.values()]; }
  get stats(): { models: number; geometries: number; batches: number } { return { models: this.placed.size, geometries: this.store.size, batches: this.batches.size }; }
  dispose(): void {
    this.disposed = true; this.run++;
    for (const b of this.batches.values()) b.dispose();
    this.layer.dispose();
    this.effects?.dispose(); if (this.backdrop) disposeBackdrop(this.backdrop);
    this.batches.clear(); this.placed.clear(); this.terrain.dispose(); this.store.clear();
    this.group.removeFromParent(); this.group.clear();
  }

  private *under(path: string): Generator<Placed> {
    for (const [k, p] of this.placed) if (k === path || k.startsWith(`${path}/`)) yield p;
  }
  /** The whole build. Every step leaves the view in a drawable state. */
  private *steps(doc: WorldDocument, run: number): Generator<BuildProgress> {
    if (this.disposed) throw new Error('This WorldView was disposed');
    yield { done: 0, total: 1, label: 'layout' };
    if (run !== this.run) return;
    const scene = resolveScene(doc, { stage: this.options.stage ?? false }), textures = JSON.stringify(doc.textures ?? []);
    this.scene = scene; this.failed.clear();
    if (textures !== this.textures) {
      // model keys do not include the definition of custom textures
      this.textures = textures; this.terrain.invalidate();
      for (const b of this.batches.values()) b.dispose();
      this.batches.clear(); this.placed.clear(); this.store.clear();
    }
    const byKey = new Map<string, ResolvedModel[]>();
    for (const m of scene.models) { const l = byKey.get(m.key); if (l) l.push(m); else byKey.set(m.key, [m]); }
    const total = byKey.size + 1;
    for (const [key, b] of this.batches) if (!byKey.has(key)) this.dropBatch(key, b);
    this.store.prune(byKey);
    for (const _ of this.terrain.rebuild(scene.terrain)) yield { done: 0, total, label: 'terrain' };
    let done = 1;
    for (const [key, models] of byKey) {
      this.place(key, models);
      yield { done: ++done, total, label: models[0]!.asset ?? models[0]!.path };
    }
    this.renewEffects();
    const wanted = this.options.backdrop ?? doc.backdrop ?? false, details = typeof wanted === 'object' ? wanted : wanted ? doc.backdrop ?? {} : null, { terrain } = scene;
    const spec = details && terrain && isTerrain(terrain) ? `${textures}${backdropKey(terrain, details)}` : '';
    if (spec === this.backdropSpec) return;
    let next: Group | null = null;
    if (spec) {
      const steps = backdropSteps(terrain as Terrain, details!);
      for (let r = steps.next(); ; r = steps.next()) {
        if (r.done) { next = createBackdrop(terrain as Terrain, details!, r.value); break; }
        yield { done: total, total, label: 'backdrop' };
        if (run !== this.run || this.disposed) return;
      }
    }
    if (this.backdrop) disposeBackdrop(this.backdrop);
    this.backdrop = next; this.backdropSpec = spec;
    if (next) this.group.add(next);
  }
  private renewEffects(): void {
    this.effects?.dispose(); this.effects = null; this.lamps = null;
    if (this.options.effects === false) return;
    const emitters: Emitter[] = [];
    for (const p of this.placed.values()) if (p.visible) for (const a of p.geometry.anchors) {
      const kind = effectOf(a);
      if (!kind) continue;
      const [x, y, z] = applyTransform(p.model.transform, a.position);
      emitters.push({ kind, x, y, z, scale: p.model.transform.scale });
    }
    this.effects = new Effects(emitters);
    if (this.effects.mesh) this.group.add(this.effects.mesh);
  }
  private dropBatch(key: string, b: ModelBatch): void {
    b.dispose(); this.batches.delete(key);
    for (const m of b.models) if (this.placed.get(m.path)?.batch === b) this.placed.delete(m.path);
  }
  private place(key: string, models: ResolvedModel[]): void {
    const signature = JSON.stringify(models.map((m) => [m.path, m.transform, m.tags])), old = this.batches.get(key);
    if (old?.signature === signature) return;
    try {
      const o = this.options;
      const inside = isInterior(models[0]!), many = (o.instanceFrom ?? 3) < Infinity && (inside || models.length >= (o.instanceFrom ?? 3));
      // what may be cut into blocks gets its simplified level now: compiling a big model twice costs seconds
      let geometry = this.store.build(models[0]!, o.chunks && !many ? [1, 2] : [1]), factors: number[] | null = null;
      const batched = geometry.layered || many;
      if (batched) { factors = inside ? [1] : lodFactors(modelSize(geometry), geometry.voxelSize).filter((f) => f < 8 || !geometry.layered); geometry = this.store.build(models[0]!, factors); }
      const blocks = !batched && o.chunks && modelSize(geometry) > o.chunks * 1.5 && !geometry.levels.get(1)!.hasAttribute('motion') ? { size: Math.max(o.chunks / models[0]!.transform.scale, geometry.voxelSize * 32), reach: o.chunkReach ? o.chunkReach / models[0]!.transform.scale : geometry.voxelSize * 2 * VOXEL_RATIO * (o.detail ?? 1) } : null;
      const settings = { ...o, ...(blocks ? { blocks } : {}), castShadow: (o.castShadow ?? true) && !geometry.layered };
      if (old) this.dropBatch(key, old);
      const batch = new ModelBatch(signature, geometry, models, this.models, this.layer, factors, settings);
      this.batches.set(key, batch);
      if (batch.instanced || !blocks) this.store.release(key);
      models.forEach((model, index) => {
        const visible = !this.hidden.has(model.path);
        this.placed.set(model.path, { model, geometry, batch, index, visible });
        if (!visible) batch.setVisible(index, false);
      });
    } catch (e) {
      if (old) this.dropBatch(key, old);
      this.failed.set(key, `${models[0]!.path}: ${(e as Error).message}`);
    }
  }
}
/** Lets the browser paint and handle input. */
const pause = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, 0); });

/** Creates a view and builds the document right away. */
export function createWorldView(doc: WorldDocument, options?: WorldViewOptions): WorldView {
  const view = new WorldView(options);
  view.setDocument(doc);
  return view;
}
/** Creates a view and builds it in slices. Add `view.group` in `onStart` to watch it appear. */
export async function createWorldViewAsync(doc: WorldDocument, options: WorldViewOptions & AsyncOptions & { onStart?: (view: WorldView) => void } = {}): Promise<WorldView> {
  const view = new WorldView(options);
  options.onStart?.(view);
  try { await view.setDocumentAsync(doc, options); } catch (e) { view.dispose(); throw e; }
  return view;
}
