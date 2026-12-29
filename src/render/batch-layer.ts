/**
 * All the repeated and detailed models of a view in a handful of draw calls. Geometries of every shape share one buffer per
 * kind (still, moving, glowing, grass, glass), and each copy chooses its level of detail by itself.
 */
import { materials } from 'guigo-voxel-engine';
import { BatchedMesh, BufferAttribute, BufferGeometry, Color, Matrix4, MeshDepthMaterial, ShaderChunk, Vector3, Vector4, type Camera, type Group, type Material } from 'three';
import { glassMaterial } from './glass.js';
import { withMotion } from './motion.js';
import { copyMaterial, weathered } from './surface.js';

type Kind = 'still' | 'moving' | 'glow' | 'glow-moving' | 'field' | 'glass';
export interface LayerLevel { geometry: BufferGeometry; voxelSize: number; end: number; shadow: boolean }
export interface CopyOptions { matrix: Matrix4; scale: number; windy: boolean; castShadow: boolean; /** Grass: levels change at once, measured from the edge of the piece. */ field: boolean; glass: BufferGeometry | null }
/** One drawn piece: a level of a copy, in one of the meshes. */
interface Piece { batch: Batch; id: number; from: number; end: number; on: boolean }
export interface Copy { center: Vector3; slack: number; visible: boolean; pieces: Piece[]; geometries: [Batch, BufferGeometry][] }

/** Part of the distance of a switch in which two levels mix, dot by dot. */
const MIX = 0.15, NEVER = 1e8;
/** Metres the camera moves before the levels are chosen again. */
const SLACK = 0.25;

const VERTEX = /* glsl */ `
vec4 copyInfo; vec3 copyAt;
uniform vec3 uEye;
varying vec2 vMix;
varying float vVoxel;
varying float vTone;
varying float vPlant;
uniform float uLayerTime;
uniform vec3 uLayerWind;`;
const PLACE = /* glsl */ `#include <batching_vertex>
#ifdef USE_BATCHING
  copyInfo = getBatchingColor(getIndirectIndex(gl_DrawID)); copyAt = batchingMatrix[3].xyz;
  float copyFar = distance((modelMatrix * vec4(copyAt, 1.0)).xyz, uEye);
  vMix.x = copyInfo.y <= 0.0 ? 1.0 : clamp((copyFar / copyInfo.y - ${1 - MIX}) / ${MIX}, 0.0, 1.0);
  vMix.y = clamp((copyFar / copyInfo.z - ${1 - MIX}) / ${MIX}, 0.0, 1.0);
  vPlant = step(1.5, copyInfo.w); vVoxel = copyInfo.x; vTone = fract(sin(dot(copyAt.xz, vec2(12.9898, 78.233))) * 43758.5453) * 2.0 - 1.0;
#endif`;
const TREE_WIND = /* glsl */ `
  if (copyInfo.w > 1.5 && uLayerWind.x > 0.0) {
    mat3 turn = mat3(batchingMatrix); float gust = uLayerTime * 1.6 + copyAt.x * 0.22 + copyAt.z * 0.17;
    vec3 sway = vec3(sin(gust) + 0.4 * sin(gust * 2.7), 0.0, 0.6 * cos(gust * 0.8)) * position.y * position.y * uLayerWind.x;
    transformed += sway * turn / sqrt(dot(turn[0], turn[0]));
  }`;
const GRASS_WIND = /* glsl */ `
  { // gusts cross the whole meadow
    vec2 at = (modelMatrix * batchingMatrix * vec4(position, 1.0)).xz;
    float gust = sin(uLayerTime * 1.3 - at.x * 0.22 - at.y * 0.13) * 0.6 + sin(uLayerTime * 2.7 + at.x * 0.5 - at.y * 0.4) * 0.25 + 0.35;
    transformed.xz += vec2(0.8, 0.5) * gust * sway * sway * uLayerWind.y;
  }`;
const DITHER = 'float layerDither() { return fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); }';

/** One BatchedMesh that grows when needed. */
class Batch {
  readonly mesh: BatchedMesh;
  private readonly known = new Map<BufferGeometry, { id: number; uses: number; vertices: number; indices: number }>();
  private vertices = 0; private indices = 0; private roomV = 70_000; private roomI = 105_000; private instances = 0; private roomN = 64;
  private wasted = 0;
  constructor(kind: Kind, readonly part: 0 | 1, material: Material, depth: Material | null, group: Group) {
    const m = this.mesh = new BatchedMesh(this.roomN, this.roomV, this.roomI, material);
    m.name = `models (${kind})`; m.sortObjects = false; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = depth !== null; m.userData.batched = true;
    if (depth) m.customDepthMaterial = depth;
    // `WorldView.pick` tests the models themselves
    m.raycast = () => {};
    group.add(m);
  }
  /** Returns -1 when the geometry has nothing for this mesh. */
  add(source: BufferGeometry, matrix: Matrix4, info: Vector4): number {
    let g = this.known.get(source);
    if (!g) {
      const packed = pack(source, this.part);
      if (!packed) return -1;
      const vertices = packed.getAttribute('position').count, indices = packed.getIndex()!.count;
      if (this.wasted > 200_000 && this.wasted > this.vertices * 0.5) this.compact();
      if (this.vertices + vertices > this.roomV || this.indices + indices > this.roomI) {
        this.roomV = Math.max(this.roomV, Math.ceil((this.vertices + vertices) * 1.25)); this.roomI = Math.max(this.roomI, Math.ceil((this.indices + indices) * 1.25));
        this.mesh.setGeometrySize(this.roomV, this.roomI);
      }
      g = { id: this.mesh.addGeometry(packed), uses: 0, vertices, indices };
      this.vertices += vertices; this.indices += indices; this.known.set(source, g);
    }
    g.uses++;
    if (++this.instances > this.roomN) this.mesh.setInstanceCount(this.roomN = Math.ceil(this.instances * 1.5));
    const id = this.mesh.addInstance(g.id);
    this.mesh.setMatrixAt(id, matrix); this.mesh.setColorAt(id, info as unknown as Color); this.mesh.setVisibleAt(id, false);
    return id;
  }
  remove(source: BufferGeometry, id: number): void {
    this.mesh.deleteInstance(id); this.instances--;
    const g = this.known.get(source)!;
    if (--g.uses) return;
    this.mesh.deleteGeometry(g.id); this.known.delete(source); this.wasted += g.vertices;
  }
  private compact(): void {
    this.mesh.optimize(); this.wasted = 0; this.vertices = 0; this.indices = 0;
    for (const g of this.known.values()) { this.vertices += g.vertices; this.indices += g.indices; }
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.dispose(); }
}

/** The faces of one material (0 = lit, 1 = glowing) with small number types: a third less memory. */
function pack(g: BufferGeometry, part: 0 | 1): BufferGeometry | null {
  const index = g.getIndex(), position = g.getAttribute('position'), groups = g.groups.filter((s) => (s.materialIndex ?? 0) === part);
  if (!index || !position) return null;
  const ranges = g.groups.length ? groups : part === 0 ? [{ start: 0, count: index.count }] : [], total = ranges.reduce((n, r) => n + r.count, 0);
  if (!total) return null;
  const map = new Int32Array(position.count).fill(-1), order: number[] = [], out = new Uint32Array(total);
  let k = 0;
  for (const r of ranges) for (let i = r.start; i < r.start + r.count; i++) { const v = index.getX(i); if (map[v] === -1) { map[v] = order.length; order.push(v); } out[k++] = map[v]!; }
  const packed = new BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'motion', 'sway']) {
    const a = g.getAttribute(name) as BufferAttribute | undefined;
    if (!a) continue;
    const n = a.itemSize, src = a.array, size = name === 'normal' ? 4 : n, scale = name === 'normal' ? 127 : name === 'color' ? 65535 : 1;
    const data = name === 'normal' ? new Int8Array(order.length * 4) : name === 'color' ? new Uint16Array(order.length * n) : new Float32Array(order.length * n);
    for (let i = 0; i < order.length; i++) for (let c = 0; c < n; c++) data[i * size + c] = scale === 1 ? src[order[i]! * n + c]! : Math.round(Math.min(1, src[order[i]! * n + c]!) * scale);
    packed.setAttribute(name, new BufferAttribute(data, size, scale !== 1));
  }
  packed.setIndex(new BufferAttribute(out, 1));
  packed.computeBoundingBox(); packed.boundingSphere = g.boundingSphere?.clone() ?? null;
  if (!packed.boundingSphere) packed.computeBoundingSphere();
  // room for what sways and turns
  packed.boundingSphere!.radius *= 1.05;
  return packed;
}

export class BatchLayer {
  private readonly batches = new Map<Kind, Batch>();
  private readonly copies = new Set<Copy>();
  private readonly uniforms = { uEye: { value: new Vector3(0, 0, 0) }, uLayerTime: { value: 0 }, uLayerWind: { value: new Vector3() }, uLayerTint: { value: 0 } };
  private readonly last = new Vector3(Infinity, 0, 0);
  private depth: Material[] = [];
  private dirty = true;
  constructor(private readonly group: Group, private readonly wind: number, tint: number) { this.uniforms.uLayerTint.value = tint; this.setWind(1); }

  /** Strength of the wind, 1 = the one of the options. */
  setWind(strength: number): void { this.uniforms.uLayerWind.value.set(this.wind * strength, this.wind * 6 * strength, 0); }

  add(levels: readonly LayerLevel[], o: CopyOptions): Copy {
    const sphere = levels[0]!.geometry.boundingSphere, center = new Vector3().setFromMatrixPosition(o.matrix), slack = o.field ? (sphere?.radius ?? 0) * o.scale * 0.7 : 0;
    if (o.field && sphere) center.copy(sphere.center).applyMatrix4(o.matrix);
    const copy: Copy = { center, slack, visible: true, pieces: [], geometries: [] };
    levels.forEach((l, i) => {
      const from = i ? levels[i - 1]!.end : 0, end = Number.isFinite(l.end) ? l.end : NEVER, moving = l.geometry.hasAttribute('motion');
      const info = new Vector4(l.voxelSize, o.field ? 0 : from, o.field ? NEVER : end, (o.castShadow && l.shadow ? 1 : 0) + (o.windy ? 2 : 0));
      const put = (kind: Kind, geometry: BufferGeometry): void => {
        const batch = this.batch(kind), id = batch.add(geometry, o.matrix, info);
        if (id < 0) return;
        // full detail until the first update, for single pictures
        if (i === 0) batch.mesh.setVisibleAt(id, true);
        copy.pieces.push({ batch, id, from, end, on: i === 0 }); copy.geometries.push([batch, geometry]);
      };
      if (o.field) { put('field', l.geometry); return; }
      put(moving ? 'moving' : 'still', l.geometry);
      if (l.geometry.groups.some((g) => g.materialIndex === 1 && g.count)) put(moving ? 'glow-moving' : 'glow', l.geometry);
      if (i === 0 && o.glass) put('glass', o.glass);
    });
    this.copies.add(copy); this.dirty = true;
    return copy;
  }
  remove(copy: Copy): void {
    if (!this.copies.delete(copy)) return;
    copy.pieces.forEach((p, i) => p.batch.remove(copy.geometries[i]![1], p.id));
  }
  setVisible(copy: Copy, visible: boolean): void {
    copy.visible = visible; this.dirty = true;
    if (!visible) for (const p of copy.pieces) if (p.on) { p.on = false; p.batch.mesh.setVisibleAt(p.id, false); }
  }

  update(camera: Camera, time?: number): void {
    this.uniforms.uLayerTime.value = time ?? performance.now() / 1000;
    camera.getWorldPosition(this.uniforms.uEye.value);
    this.group.updateWorldMatrix(true, false);
    const eye = this.group.worldToLocal(EYE.copy(this.uniforms.uEye.value)), scale = this.group.matrixWorld.getMaxScaleOnAxis();
    if (!this.dirty && eye.distanceTo(this.last) < SLACK) return;
    this.last.copy(eye); this.dirty = false;
    for (const c of this.copies) {
      if (!c.visible) continue;
      const d = Math.max(0, eye.distanceTo(c.center) - c.slack) * scale;
      for (const p of c.pieces) {
        // a little early, so nothing is missing until the next choice
        const on = c.slack ? d >= p.from && d < p.end : d > p.from * (1 - MIX) - 1 && d < p.end + 1;
        if (on !== p.on) { p.on = on; p.batch.mesh.setVisibleAt(p.id, on); }
      }
    }
  }
  /** Draw calls per pass. */
  get size(): number { return this.batches.size; }
  dispose(): void { for (const b of this.batches.values()) { b.dispose(); (b.mesh.material as Material).dispose(); } for (const d of this.depth) d.dispose(); this.batches.clear(); this.copies.clear(); this.depth = []; }

  private batch(kind: Kind): Batch {
    let b = this.batches.get(kind);
    if (!b) this.batches.set(kind, b = new Batch(kind, kind.startsWith('glow') ? 1 : 0, this.material(kind), kind === 'still' || kind === 'moving' ? this.shadow(kind === 'moving') : null, this.group));
    return b;
  }
  private material(kind: Kind): Material {
    const glow = kind.startsWith('glow'), glass = kind === 'glass', m = copyMaterial(glass ? glassMaterial() : materials(0.1)[glow ? 1 : 0]!);
    if (kind.endsWith('moving')) withMotion(m);
    this.adapt(m, kind, `|layer-${kind === 'field' ? 'field' : glass ? 'glass' : 'model'}`, (shader) => {
      // the size of the voxels comes with each copy
      shader.fragmentShader = shader.fragmentShader.replace('uniform float uTamVoxel;', '#define uTamVoxel vVoxel')
        .replace('#include <common>', `#include <common>\nvarying vec2 vMix;\nvarying float vVoxel;\nvarying float vTone;\nvarying float vPlant;\nuniform float uLayerTint;\n${DITHER}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          ${kind === 'field' ? '' : 'float dots = layerDither(); if (dots >= vMix.x || dots < vMix.y) discard;'}
          ${glass ? '' : 'diffuseColor.rgb *= 1.0 + vTone * uLayerTint;'}`);
    });
    return glow || glass ? m : weathered(m, kind === 'field' ? '0.6' : 'vPlant');
  }
  private shadow(moving: boolean): Material {
    const m = new MeshDepthMaterial();
    if (moving) withMotion(m);
    this.adapt(m, 'still', '|layer-depth', null);
    this.depth.push(m);
    return m;
  }
  private adapt(m: Material, kind: Kind, suffix: string, more: ((shader: { vertexShader: string; fragmentShader: string }) => void) | null): void {
    const before = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (shader, renderer) => {
      before.call(m, shader, renderer);
      Object.assign(shader.uniforms, this.uniforms);
      // only the level that prevails casts a shadow
      const hidden = more ? 'vMix.x <= 0.0 || vMix.y >= 1.0' : 'mod(copyInfo.w, 2.0) < 0.5 || vMix.x < 0.5 || vMix.y >= 0.5';
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${VERTEX}${kind === 'field' ? '\nattribute float sway;' : ''}`)
        // the "colour" of a copy holds its numbers
        .replace('#include <color_vertex>', ShaderChunk.color_vertex.replace(/#ifdef USE_BATCHING_COLOR[\s\S]*?#endif/, ''))
        .replace('#include <batching_vertex>', PLACE)
        .replace('#include <project_vertex>', `#ifdef USE_BATCHING\n${kind === 'field' ? GRASS_WIND : more ? TREE_WIND : ''}\nif (${hidden}) transformed = vec3(0.0);\n#endif\n#include <project_vertex>`);
      more?.(shader);
    };
    m.customProgramCacheKey = () => `${key}${suffix}`;
  }
}
const EYE = new Vector3();
