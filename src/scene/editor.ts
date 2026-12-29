import { hashString } from '../core/rng.js';
import { compileBlueprint } from '../core/compile.js';
import { applyTransform, combineTransform, IDENTITY, type Transform } from '../core/math.js';
import { getGenerator, resolveGeneratorParams } from '../core/registry.js';
import { createTerrain } from '../terrain/index.js';
import { defineTexture } from '../textures/index.js';
import { composeNode, resolveScene } from './resolve.js';
import type { BackdropSpec, WeatherSpec, Blueprint, BlueprintPart, JsonValue, SceneNode, TerrainEdit, TerrainSpec, TextureDefinition, Vec3, WorldDocument } from '../core/types.js';
import { normalizeWeather } from '../world/weather.js';

export interface CreateWorldOptions { name?: string; seed?: number; terrain?: Partial<TerrainSpec> | null }
export function createWorld(options: CreateWorldOptions = {}): WorldDocument {
  const seed = options.seed ?? 1;
  return {
    format: 'guigo-voxel-world', version: 1, name: options.name ?? 'World', seed, nodes: [],
    ...(options.terrain ? { terrain: { preset: 'flat', seed, size: [128, 128] as [number, number], ...options.terrain } } : {}),
  };
}
/** Parses and checks a saved document, registering its custom textures. */
export function loadWorld(json: string | unknown): WorldDocument {
  const doc = (typeof json === 'string' ? JSON.parse(json) : structuredClone(json)) as WorldDocument;
  if (doc?.format !== 'guigo-voxel-world') throw new Error('Not a guigo-voxel-world document');
  if (doc.version !== 1) throw new Error(`Unsupported document version ${String(doc.version)}`);
  if (!Array.isArray(doc.nodes)) throw new Error('Document without "nodes"');
  for (const t of doc.textures ?? []) defineTexture(t, { replace: true });
  return doc;
}
export const saveWorld = (doc: WorldDocument): string => JSON.stringify(doc, null, 1);

export type NewNode = Omit<SceneNode, 'id' | 'position'> & { id?: string; position?: Vec3 };
export type NodePatch = Partial<Omit<SceneNode, 'params'>> & { params?: Record<string, JsonValue | undefined> };
export interface FindFilter { asset?: string; tag?: string; text?: string; near?: { x: number; z: number; radius: number }; depth?: number }
export interface FoundNode { path: string; node: SceneNode; world: Vec3 }

/**
 * Editing operations over a world document, with undo. Nodes are addressed by path ("village/house-3").
 * Editing something inside a composer materialises its children first, so nothing else changes.
 */
export class WorldEditor {
  private past: string[] = [];
  private future: string[] = [];
  constructor(public doc: WorldDocument) {}

  private change<T>(fn: () => T): T {
    const before = JSON.stringify(this.doc);
    try {
      const r = fn();
      this.past.push(before); if (this.past.length > 50) this.past.shift();
      this.future = [];
      return r;
    } catch (e) { this.doc = JSON.parse(before) as WorldDocument; throw e; }
  }
  /** Groups several edits into a single undo step; all or nothing. */
  transaction<T>(fn: (editor: WorldEditor) => T): T { const mark = this.past.length; return this.change(() => { const r = fn(this); this.past.length = Math.min(this.past.length, mark); return r; }); }
  undo(): boolean { const s = this.past.pop(); if (!s) return false; this.future.push(JSON.stringify(this.doc)); this.doc = JSON.parse(s) as WorldDocument; return true; }
  redo(): boolean { const s = this.future.pop(); if (!s) return false; this.past.push(JSON.stringify(this.doc)); this.doc = JSON.parse(s) as WorldDocument; return true; }

  /** Finds a node, materialising composers on the way when needed. */
  private locate(path: string): { siblings: SceneNode[]; index: number; node: SceneNode; parent: Transform } {
    const parts = path.split('/').filter(Boolean);
    let siblings = this.doc.nodes, parent = IDENTITY;
    for (let i = 0; ; i++) {
      const index = siblings.findIndex((n) => n.id === parts[i]);
      if (index < 0) throw new Error(`Node "${path}" not found. ${parts.slice(0, i).join('/') || 'root'} has: ${siblings.slice(0, 30).map((n) => n.id).join(', ') || '(empty)'}`);
      const node = siblings[index]!;
      if (i === parts.length - 1) return { siblings, index, node, parent };
      const t = this.transformOf(node, parent);
      this.materialise(node, t);
      siblings = node.children ??= []; parent = t;
    }
  }
  private transformOf(n: SceneNode, parent: Transform): Transform {
    const t = combineTransform(parent, { position: n.position, rotation: n.rotation ?? 0, scale: n.scale ?? 1 });
    if (n.snap && this.doc.terrain) t.position[1] = createTerrain(this.doc.terrain).height(t.position[0], t.position[2]) + n.position[1] * parent.scale;
    return t;
  }
  private materialise(node: SceneNode, world: Transform): void {
    if (node.children || !node.asset || getGenerator(node.asset).kind !== 'composer') return;
    const c = composeNode(node, world, this.doc.terrain ? createTerrain(this.doc.terrain) : null);
    node.children = c.nodes;
    if (c.terrain?.length) node.terrain = [...c.terrain, ...(node.terrain ?? [])];
  }
  /** Node at a path (a composer on the way is materialised). */
  get(path: string): SceneNode { return this.locate(path).node; }

  /** Copy of a node with its generated children, without changing the document. */
  peek(path: string): SceneNode {
    const copy = new WorldEditor(structuredClone(this.doc)), { node, parent } = copy.locate(path);
    copy.materialise(node, copy.transformOf(node, parent));
    return node;
  }

  /** Adds a node (optionally inside a group) and returns its path. A missing seed is derived from the world seed. */
  add(input: NewNode, parentPath?: string): string {
    return this.change(() => {
      if (!input.asset && !input.blueprint && !input.children) throw new Error('A node needs "asset", "blueprint" or "children"');
      if (input.asset) getGenerator(input.asset);
      if (input.blueprint && !this.doc.blueprints?.[input.blueprint]) throw new Error(`Blueprint "${input.blueprint}" does not exist in the document`);
      let siblings = this.doc.nodes;
      if (parentPath) {
        const found = this.locate(parentPath);
        this.materialise(found.node, this.transformOf(found.node, found.parent));
        if (!found.node.children && (found.node.asset || found.node.blueprint)) throw new Error(`"${parentPath}" is a model and cannot have children`);
        siblings = found.node.children ??= [];
      }
      const base = input.id ?? input.asset ?? input.blueprint ?? 'group';
      if (base.includes('/')) throw new Error('Node id cannot contain "/"');
      let id = base;
      for (let i = 2; siblings.some((n) => n.id === id); i++) {
        if (input.id) throw new Error(`Node "${id}" already exists there`);
        id = `${base}-${i}`;
      }
      const params = input.asset && input.params?.seed === undefined
        ? { ...input.params, seed: (hashString(`${this.doc.seed}:${parentPath ?? ''}:${id}`) % 999_983) + 1 } : input.params;
      const node: SceneNode = { ...input, id, position: input.position ?? [0, 0, 0], ...(params ? { params } : {}), snap: input.snap ?? !parentPath };
      siblings.push(node);
      return parentPath ? `${parentPath}/${id}` : id;
    });
  }
  /** Merges changes; `params` are merged key by key. Changing params, asset or preset of a composer regenerates its children. */
  update(path: string, patch: NodePatch): SceneNode {
    return this.change(() => {
      const { node, siblings } = this.locate(path), { params, id, ...rest } = patch;
      if (id !== undefined && id !== node.id) {
        if (!id || id.includes('/') || siblings.some((n) => n.id === id)) throw new Error(`Invalid or duplicate id "${id}"`);
        node.id = id;
      }
      if (rest.asset) getGenerator(rest.asset);
      const regenerate = (params || rest.asset) && node.children && !rest.children && node.asset;
      Object.assign(node, structuredClone(rest));
      if (params) node.params = Object.fromEntries(Object.entries({ ...node.params, ...params }).filter(([, v]) => v !== undefined)) as Record<string, JsonValue>;
      if (regenerate) { delete node.children; delete node.terrain; }
      return node;
    });
  }
  remove(path: string): void { this.change(() => { const { siblings, index } = this.locate(path); siblings.splice(index, 1); }); }
  duplicate(path: string, offset: Vec3 = [4, 0, 0]): string {
    return this.change(() => {
      const { siblings, node } = this.locate(path), copy = structuredClone(node), base = node.id.replace(/-\d+$/, '');
      let i = 2; while (siblings.some((n) => n.id === `${base}-${i}`)) i++;
      copy.id = `${base}-${i}`; copy.position = [node.position[0] + offset[0], node.position[1] + offset[1], node.position[2] + offset[2]];
      siblings.push(copy);
      return [...path.split('/').slice(0, -1), copy.id].join('/');
    });
  }
  /** Writes the children of a composer into the document so they can be edited one by one. */
  expand(path: string): SceneNode[] {
    return this.change(() => { const { node, parent } = this.locate(path); this.materialise(node, this.transformOf(node, parent)); return node.children ?? []; });
  }
  /** Discards manual changes of a composer and generates it again (optionally with another seed). */
  regenerate(path: string, seed?: number): SceneNode {
    return this.change(() => { const { node } = this.locate(path); if (node.asset) { delete node.children; delete node.terrain; } if (seed !== undefined) node.params = { ...node.params, seed }; return node; });
  }
  /** Lists nodes already present in the document. */
  find(filter: FindFilter = {}): FoundNode[] {
    const out: FoundNode[] = [];
    const walk = (nodes: SceneNode[], prefix: string, parent: Transform, depth: number): void => {
      for (const node of nodes) {
        const path = prefix + node.id, t = combineTransform(parent, { position: node.position, rotation: node.rotation ?? 0, scale: node.scale ?? 1 });
        const text = `${path} ${node.name ?? ''} ${node.asset ?? ''} ${(node.tags ?? []).join(' ')}`.toLowerCase(), n = filter.near;
        if ((!filter.asset || node.asset === filter.asset) && (!filter.tag || node.tags?.includes(filter.tag)) && (!filter.text || text.includes(filter.text.toLowerCase()))
          && (!n || Math.hypot(t.position[0] - n.x, t.position[2] - n.z) <= n.radius)) out.push({ path, node, world: applyTransform(t, [0, 0, 0]) });
        if (node.children && depth < (filter.depth ?? 99)) walk(node.children, `${path}/`, t, depth + 1);
      }
    };
    walk(this.doc.nodes, '', IDENTITY, 1);
    return out;
  }

  setTerrain(terrain: Partial<TerrainSpec> | null): void {
    this.change(() => {
      if (!terrain) { delete this.doc.terrain; return; }
      this.doc.terrain = { preset: 'flat', seed: this.doc.seed, size: [128, 128], ...this.doc.terrain, ...terrain };
      createTerrain(this.doc.terrain);
    });
  }
  /** Country around the map. Merged into what is there; null = the map ends at its edge. */
  setBackdrop(backdrop: BackdropSpec | null): void {
    this.change(() => { if (backdrop) this.doc.backdrop = { ...this.doc.backdrop, ...backdrop }; else delete this.doc.backdrop; });
  }
  /** Weather and hour in which the world opens. Merged into what is there; null = a normal morning. */
  setWeather(weather: WeatherSpec | null): void {
    this.change(() => { if (weather) { const next = { ...this.doc.weather, ...weather }; normalizeWeather(next); this.doc.weather = next; } else delete this.doc.weather; });
  }
  editTerrain(...edits: TerrainEdit[]): void {
    this.change(() => {
      if (!this.doc.terrain) throw new Error('The document has no terrain; call setTerrain first');
      (this.doc.terrain.edits ??= []).push(...structuredClone(edits));
      createTerrain(this.doc.terrain).height(0, 0);
    });
  }
  removeTerrainEdit(index: number): void {
    this.change(() => { const e = this.doc.terrain?.edits; if (!e || index < 0 || index >= e.length) throw new Error(`Terrain edit ${index} does not exist`); e.splice(index, 1); });
  }

  /** Creates or replaces a custom model, after checking that it compiles. */
  setBlueprint(id: string, blueprint: Blueprint): void {
    this.change(() => {
      if (!id || id.includes('/')) throw new Error(`Invalid blueprint id "${id}"`);
      if (!(blueprint.voxelSize > 0)) throw new Error('Blueprint needs voxelSize > 0 (metres), e.g. 0.05 for furniture, 0.1 for buildings');
      if (!Array.isArray(blueprint.parts)) throw new Error('Blueprint needs "parts": [{ name, ops: [...] }]');
      if (!compileBlueprint(blueprint).cells.size) throw new Error('Blueprint has no voxels');
      (this.doc.blueprints ??= {})[id] = structuredClone(blueprint);
    });
  }
  /** Replaces, adds or (with null) removes one part of a custom model. */
  setBlueprintPart(id: string, name: string, part: BlueprintPart['ops'] | null): void {
    const current = this.doc.blueprints?.[id];
    if (!current) throw new Error(`Blueprint "${id}" does not exist in the document`);
    const next = structuredClone(current), i = next.parts.findIndex((p) => p.name === name);
    if (part === null) { if (i < 0) throw new Error(`Part "${name}" not found (parts: ${next.parts.map((p) => p.name).join(', ')})`); next.parts.splice(i, 1); }
    else if (i < 0) next.parts.push({ name, ops: part }); else next.parts[i]!.ops = part;
    this.setBlueprint(id, next);
  }
  /** Turns a generated model node into an editable blueprint owned by the document. Returns the blueprint id. */
  detach(path: string, blueprintId?: string): string {
    return this.change(() => {
      const { node } = this.locate(path);
      if (!node.asset || getGenerator(node.asset).kind !== 'model') throw new Error(`"${path}" is not a generated model`);
      const model = resolveScene({ ...this.doc, nodes: [{ ...node, position: [0, 0, 0] }] }).models[0]!, bp = structuredClone(model.blueprint());
      if (node.edits?.length) bp.parts.push({ name: 'edits', ops: node.edits });
      const base = blueprintId ?? path.replace(/\//g, '-'), all = (this.doc.blueprints ??= {});
      let id = base; for (let i = 2; all[id]; i++) id = `${base}-${i}`;
      all[id] = bp;
      node.blueprint = id; node.params = { seed: model.seed }; delete node.asset; delete node.edits;
      return id;
    });
  }
  setTexture(def: TextureDefinition): void {
    this.change(() => {
      defineTexture(def, { replace: true });
      const list = (this.doc.textures ??= []), i = list.findIndex((t) => t.id === def.id);
      if (i < 0) list.push(structuredClone(def)); else list[i] = structuredClone(def);
    });
  }

  /** Problems found when resolving the document (unknown ids, params out of range, models that do not compile). */
  validate(): string[] {
    const scene = resolveScene(this.doc), problems = [...scene.warnings], seen = new Set<string>();
    for (const m of scene.models) {
      if (seen.has(m.key)) continue;
      seen.add(m.key);
      try { compileBlueprint(m.blueprint(), { seed: m.seed, edits: m.edits }); } catch (e) { problems.push(`${m.path}: ${(e as Error).message}`); }
    }
    return problems;
  }
}
export const describeParams = (asset: string, params?: Record<string, JsonValue>) => resolveGeneratorParams(getGenerator(asset), params);
