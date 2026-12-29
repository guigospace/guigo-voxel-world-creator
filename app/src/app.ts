/** Editor state: the open document, the selection and what the view shows. Panels talk only to this class. */
import { combineTransform, createWorld, defineTexture, footprintOf, getGenerator, hasGenerator, IDENTITY, loadWorld, rotate2, saveWorld, WorldEditor, type JsonValue, type SceneNode, type Transform, type WorldDocument } from '../../src/index.js';
import { attempt, randomSeed, toast } from './dom.js';
import { assetName } from './labels.js';
import type { Values } from './param-form.js';
import type { GizmoResult, Viewport } from './viewport.js';

export type Mode = 'world' | 'asset';
export interface Preview { asset: string; params: Values }
type Topic = 'doc' | 'selection' | 'mode' | 'textures' | 'tool';
const STORAGE = 'guigo-voxel-editor';

export class App {
  editor = new WorldEditor(createWorld());
  mode: Mode = 'world';
  selection: string | null = null;
  preview: Preview | null = null;
  /** Asset placed on every click of the ground. */
  stamp: Preview | null = null;
  readonly hidden = new Set<string>();
  private readonly listeners = new Map<Topic, Set<() => void>>();
  private shown = '';
  private peeked: { doc: WorldDocument; editor: WorldEditor } | null = null;
  constructor(readonly viewport: Viewport) { viewport.onGizmo = (path, r) => this.applyGizmo(path, r); }

  on(topic: Topic, fn: () => void): void { let s = this.listeners.get(topic); if (!s) this.listeners.set(topic, s = new Set()); s.add(fn); }
  emit(topic: Topic): void { this.listeners.get(topic)?.forEach((f) => f()); }
  get doc(): WorldDocument { return this.editor.doc; }

  // ---- document
  open(doc: WorldDocument, frame = true): void {
    this.editor = new WorldEditor(doc); this.selection = null; this.preview = null; this.stamp = null; this.mode = 'world'; this.shown = ''; this.hidden.clear();
    this.emit('mode'); this.emit('selection'); this.emit('textures'); this.changed(frame);
  }
  /** Runs an edit, shows errors and refreshes everything. */
  edit<T>(fn: (e: WorldEditor) => T): T | undefined {
    let ok = false;
    const r = attempt(() => { const v = fn(this.editor); ok = true; return v; });
    if (ok) this.changed();
    return r;
  }
  undo(): void { if (this.editor.undo()) this.restored(); else toast('Nada para desfazer'); }
  redo(): void { if (this.editor.redo()) this.restored(); else toast('Nada para refazer'); }
  private restored(): void {
    for (const t of this.doc.textures ?? []) attempt(() => defineTexture(t, { replace: true }));
    if (this.selection && !this.node(this.selection)) this.selection = null;
    this.changed(); this.emit('selection');
  }
  private changed(frame = false): void {
    this.peeked = null; this.emit('doc'); this.emit('selection');
    if (this.mode === 'world') void this.render(frame);
    this.autosave();
  }
  private autosave(): void { try { const s = saveWorld(this.doc); if (s.length < 3_000_000) localStorage.setItem(STORAGE, s); } catch { /* storage is optional */ } }
  static recover(): WorldDocument | null { try { const s = localStorage.getItem(STORAGE), d = s ? loadWorld(s) : null; return d && (d.nodes.length || d.terrain) ? d : null; } catch { return null; } }

  // ---- what the view shows
  async render(frame = false): Promise<void> {
    const asset = this.mode === 'asset' ? this.preview : null, id = asset ? `asset:${asset.asset}` : 'world', fresh = id !== this.shown;
    this.shown = id;
    const doc = asset ? previewDocument(asset) : this.doc;
    if (!(await this.viewport.show(doc, { fresh, stage: !!asset }))) return;
    if (!asset) for (const p of this.hidden) this.viewport.view.setVisible(p, false);
    if (frame || fresh) this.viewport.frameBox(this.viewport.view.bounds() ?? groundBox(this.doc, this.viewport), false);
    this.syncGizmo();
    const w = this.viewport.view.warnings;
    if (w.length) console.warn(w.join('\n'));
  }
  showAsset(asset: string, params: Values = {}): void {
    const same = this.preview?.asset === asset && this.mode === 'asset';
    this.preview = { asset, params: { seed: 1, ...params } }; this.mode = 'asset'; this.stamp = null; this.selection = null;
    this.emit('mode'); this.emit('selection'); void this.render(!same);
  }
  setPreviewParams(params: Values): void { if (!this.preview) return; this.preview = { ...this.preview, params }; void this.render(); }
  showWorld(frame = false): void { if (this.mode === 'world') return; this.mode = 'world'; this.preview = null; this.emit('mode'); this.emit('selection'); void this.render(frame); }

  // ---- placing
  /** Adds the previewed asset in front of the camera and selects it. */
  place(p: Preview, at?: { x: number; z: number }): string | undefined {
    const target = this.viewport.orbit.target, inWorld = this.mode === 'world';
    let x = at?.x ?? (inWorld ? target.x : 0), z = at?.z ?? (inWorld ? target.z : 0);
    if (!at) [x, z] = this.freeSpot(p, x, z);
    this.mode = 'world'; this.preview = null; this.emit('mode');
    const path = this.edit((e) => e.add({ asset: p.asset, params: p.params, position: [Math.round(x * 4) / 4, 0, Math.round(z * 4) / 4] }));
    if (path && !at) this.select(path);
    return path;
  }
  /** Moves away from pieces already there, in growing rings. */
  private freeSpot(p: Preview, x: number, z: number): [number, number] {
    const size = (asset?: string, params?: Record<string, JsonValue>): number => { const f = asset && hasGenerator(asset) ? footprintOf(asset, params) : null; return f ? Math.hypot(f.width, f.depth) / 2.4 : 2; };
    const r = size(p.asset, p.params), others = this.doc.nodes.filter((n) => n.asset !== 'wilderness').map((n) => ({ x: n.position[0], z: n.position[2], r: size(n.asset, n.params) * (n.scale ?? 1) }));
    for (let ring = 0; ring < 14; ring++) for (let k = 0; k < Math.max(1, ring * 6); k++) {
      const a = (k / Math.max(1, ring * 6)) * Math.PI * 2, px = x + Math.sin(a) * ring * r * 0.7, pz = z + Math.cos(a) * ring * r * 0.7;
      if (others.every((o) => Math.hypot(o.x - px, o.z - pz) >= o.r + r)) return [px, pz];
    }
    return [x, z];
  }
  setStamp(p: Preview | null): void { this.stamp = p; if (p) { this.showWorld(); this.select(null); toast('Clique no chão para colocar cópias. Esc para terminar.'); } this.emit('tool'); }
  stampAt(x: number, z: number): void {
    if (!this.stamp) return;
    const s = this.stamp;
    this.edit((e) => e.add({ asset: s.asset, params: { ...s.params, seed: 1 + (randomSeed() % 4) }, rotation: Math.floor(Math.random() * 8) * 45, position: [Math.round(x * 4) / 4, 0, Math.round(z * 4) / 4] }));
  }

  // ---- selection
  /** Node at a path, also inside composers that are not expanded in the document (read only). */
  node(path: string): SceneNode | null { try { return this.peek().get(path); } catch { return null; } }
  private peek(): WorldEditor {
    if (this.peeked?.doc !== this.doc) this.peeked = { doc: this.doc, editor: new WorldEditor(structuredClone(this.doc)) };
    return this.peeked!.editor;
  }
  select(path: string | null): void { this.selection = path; this.emit('selection'); this.syncGizmo(); }
  /** First click selects the outermost group; clicking again goes one level deeper. */
  clickPath(path: string, direct: boolean): void {
    const parts = path.split('/'), now = this.selection;
    if (direct) { this.select(path); return; }
    const depth = now && (path === now || path.startsWith(`${now}/`)) ? Math.min(parts.length, now.split('/').length + 1) : 1;
    this.select(parts.slice(0, depth).join('/'));
  }
  /** World transform of a node, terrain included. */
  worldTransform(path: string): { world: Transform; parent: Transform } | null {
    const parts = path.split('/');
    let parent = IDENTITY, world = IDENTITY;
    for (let i = 1; i <= parts.length; i++) {
      const n = this.node(parts.slice(0, i).join('/'));
      if (!n) return null;
      parent = world; world = combineTransform(parent, { position: n.position, rotation: n.rotation ?? 0, scale: n.scale ?? 1 });
      if (n.snap && this.doc.terrain) world = { ...world, position: [world.position[0], this.viewport.view.heightAt(world.position[0], world.position[2]) + n.position[1] * parent.scale, world.position[2]] };
    }
    return { world, parent };
  }
  private syncGizmo(): void {
    const t = this.mode === 'world' && this.selection ? this.worldTransform(this.selection) : null;
    this.viewport.setTarget(t ? { path: this.selection!, position: t.world.position, rotation: t.world.rotation } : null);
  }
  private applyGizmo(path: string, r: GizmoResult): void {
    const t = this.worldTransform(path), n = this.node(path);
    if (!t || !n) return;
    const s = t.parent.scale, [dx, dz] = rotate2(r.position.x - t.world.position[0], r.position.z - t.world.position[2], -t.parent.rotation), fix = (v: number): number => Math.round(v * 1000) / 1000;
    const position: [number, number, number] = [fix(n.position[0] + dx / s), fix(n.position[1] + (r.position.y - t.world.position[1]) / s), fix(n.position[2] + dz / s)];
    const turn = (((r.rotation - t.world.rotation) % 360) + 540) % 360 - 180, rotation = (((Math.round((n.rotation ?? 0) + turn)) % 360) + 360) % 360;
    if (position.every((v, i) => Math.abs(v - n.position[i]!) < 1e-3) && Math.abs(turn) < 0.5) { this.syncGizmo(); return; }
    this.edit((e) => e.update(path, { position, ...(Math.abs(turn) >= 0.5 ? { rotation } : {}) }));
  }
  duplicate(): void { const s = this.selection; if (!s) return; const f = this.node(s)?.asset, w = f && hasGenerator(f) ? (footprintOf(f, this.node(s)!.params)?.width ?? 4) : 4, p = this.edit((e) => e.duplicate(s, [Math.max(1, Math.ceil(w)), 0, 0])); if (p) this.select(p); }
  remove(): void { const s = this.selection; if (!s) return; this.selection = null; this.edit((e) => e.remove(s)); this.select(null); }
  frameSelection(): void { const v = this.viewport; v.frameBox(v.view.bounds(this.mode === 'world' ? this.selection ?? undefined : undefined) ?? groundBox(this.doc, v)); }
  toggleHidden(path: string): void { const hide = !this.hidden.has(path); if (hide) this.hidden.add(path); else this.hidden.delete(path); this.viewport.view.setVisible(path, !hide); this.emit('doc'); }
}
function previewDocument(p: Preview): WorldDocument {
  const doc = createWorld({ name: p.asset }), g = getGenerator(p.asset);
  doc.nodes.push({ id: p.asset, asset: p.asset, params: p.params, position: [0, 0, 0], snap: true });
  // vegetation reads the ground, so it needs a real one
  if (g.kind === 'composer' && g.category === 'world') { const f = footprintOf(p.asset, p.params)!; doc.terrain = { preset: 'flat', seed: 1, size: [Math.min(400, f.width + 8), Math.min(400, f.depth + 8)] }; }
  return doc;
}
/** What to frame when nothing is drawn: the terrain. */
function groundBox(doc: WorldDocument, v: Viewport): ReturnType<Viewport['overlayBox']> {
  const [w, d] = doc.terrain?.size ?? [24, 24], box = v.overlayBox();
  box.min.set(-w / 2, 0, -d / 2); box.max.set(w / 2, 4, d / 2);
  return box;
}
export const describe = (n: SceneNode): string => (n.asset ? (hasGenerator(n.asset) ? assetName(getGenerator(n.asset)) : n.asset) : n.blueprint ? 'modelo editável' : 'grupo');
