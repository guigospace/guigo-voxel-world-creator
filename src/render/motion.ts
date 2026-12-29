/** Movement of flames, cloth, sails, wheels and boats, done in the vertex shader: nothing is rebuilt while it plays. */
import { BufferGeometry, Float32BufferAttribute, MeshDepthMaterial, Uint16BufferAttribute, Uint32BufferAttribute, type Material } from 'three';
import type { ModelLayers, MovingLayer } from '../core/compile.js';
import type { VoxelGrid } from '../core/grid.js';
import { copyMaterial, surfaceMaterials } from './surface.js';

const clock = { value: 0 };
/** Moves the time of every animated model. `WorldView.update` calls it; call it yourself only when you draw objects without a view. */
export function setMotionTime(seconds: number): void { clock.value = seconds; }

type Code = [kind: number, a: number, b: number, c: number];
const RAD = Math.PI / 180;

/** One geometry per piece that moves on its own, with the numbers its movement needs. Metres. */
function pieces({ motion, grid }: MovingLayer, still: VoxelGrid, size: number, reduce: number): { grid: VoxelGrid; code: Code; split: boolean }[] {
  const small = (g: VoxelGrid): VoxelGrid => (reduce > 1 ? g.reduce(reduce) : g);
  if (motion.kind === 'spin') return [{ grid: small(grid), split: false, code: motion.axis === 'z' ? [4, motion.center[0] * size, motion.center[1] * size, motion.speed * RAD] : [5, motion.center[1] * size, motion.center[2] * size, motion.speed * RAD] }];
  if (motion.kind === 'float') return [{ grid: small(grid), split: false, code: [6, 0, 0, 0] }];
  return grid.components().map((g, i) => {
    const { min, max } = g.bounds(), split = reduce === 1;
    if (motion.kind === 'flame') return { grid: small(g), split, code: [1, min[1] * size, Math.max(1, max[1] - min[1]) * size, (i * 2.4) % 6.28] };
    const alongX = max[0] - min[0] >= max[2] - min[2], axis = alongX ? 0 : 1;
    if (motion.kind === 'hang') return { grid: small(g), split, code: [2 + axis * 0.25, max[1] * size, Math.max(1, max[1] - min[1]) * size, i * 1.7] };
    // the pole is on the side that touches more still voxels
    const c = alongX ? 0 : 2, touch = [0, 0];
    g.each((x, y, z) => { const p = alongX ? x : z; if (p === min[c]) touch[0]! += Number(still.has(x - (alongX ? 1 : 0), y, z - (alongX ? 0 : 1))); if (p === max[c]! - 1) touch[1]! += Number(still.has(x + (alongX ? 1 : 0), y, z + (alongX ? 0 : 1))); });
    const far = touch[1]! > touch[0]!, length = (max[c]! - min[c]!) * size;
    return { grid: small(g), split, code: [3 + axis * 0.25, (far ? max[c]! : min[c]!) * size, far ? -length : length, i * 1.7] };
  });
}

/** Geometry of a model with its moving pieces. Without movement it is a plain engine geometry; glass is left out at full detail. */
export function animatedGeometry(layers: ModelLayers, size: number, reduce = 1): BufferGeometry {
  const grid = reduce > 1 ? layers.still.reduce(reduce) : layers.still, body = grid.geometry(size * reduce, reduce > 1 ? {} : { glass: 'skip' });
  if (!layers.moving.length) return body;
  const parts: { g: BufferGeometry; code: Code }[] = [{ g: body, code: [0, 0, 0, 0] }];
  for (const l of layers.moving) for (const p of pieces(l, layers.still, size, reduce)) parts.push({ g: p.grid.geometry(size * reduce, { split: p.split }), code: p.code });
  const pos: number[] = [], nor: number[] = [], col: number[] = [], motion: number[] = [], lit: number[] = [], glow: number[] = [];
  for (const { g, code } of parts) {
    const base = pos.length / 3, p = g.getAttribute('position'), index = g.getIndex();
    if (!p || !index) continue;
    for (const [list, name] of [[pos, 'position'], [nor, 'normal'], [col, 'color']] as const) { const a = g.getAttribute(name).array; for (let i = 0; i < a.length; i++) list.push(a[i]!); }
    for (let i = 0; i < p.count; i++) motion.push(...code);
    for (const { start, count, materialIndex } of g.groups) { const out = materialIndex === 1 ? glow : lit; for (let i = start; i < start + count; i++) out.push(index.array[i]! + base); }
    g.dispose();
  }
  const geo = new BufferGeometry(), index = lit.concat(glow);
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.setAttribute('motion', new Float32BufferAttribute(motion, 4));
  geo.setIndex(pos.length / 3 > 65535 ? new Uint32BufferAttribute(index, 1) : new Uint16BufferAttribute(index, 1));
  geo.addGroup(0, lit.length, 0);
  if (glow.length) geo.addGroup(lit.length, glow.length, 1);
  if (pos.length) {
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    // room for sails and flags, so culling never cuts them
    if (layers.moving.some((l) => l.motion.kind === 'spin')) geo.boundingSphere!.radius *= 1.15;
  }
  geo.userData.size = size * reduce;
  geo.userData.moves = [...new Set(layers.moving.map((l) => l.motion.kind))];
  return geo;
}

const GLSL = /* glsl */ `
attribute vec4 motion;
uniform float uMotionTime;
float motionPhase() {
#if defined(USE_BATCHING)
  // set by the layer that draws the copies
  return dot(copyAt.xz, vec2(0.73, 1.31));
#elif defined(USE_INSTANCING)
  return dot(instanceMatrix[3].xz, vec2(0.73, 1.31));
#else
  return dot(modelMatrix[3].xz, vec2(0.73, 1.31));
#endif
}
vec3 motionPoint(vec3 p) {
  float t = uMotionTime, s = motionPhase() + motion.w;
  if (motion.x < 0.5) return p;
  if (motion.x < 1.5) {
    float h = clamp((p.y - motion.y) / motion.z, 0.0, 1.0), lift = 0.5 * sin(t * 9.0 + s) + 0.3 * sin(t * 14.3 + s * 1.7) + 0.2 * sin(t * 23.0 + s * 2.3);
    p.y = motion.y + (p.y - motion.y) * (1.02 + 0.24 * lift);
    p.x += h * h * motion.z * 0.2 * sin(t * 7.0 + s - h * 3.0); p.z += h * h * motion.z * 0.17 * cos(t * 6.1 + s * 1.3 - h * 3.0);
    return p;
  }
  if (motion.x < 2.6) {
    float h = clamp((motion.y - p.y) / motion.z, 0.0, 1.0), side = motion.x < 2.1 ? p.x : p.z;
    float d = h * motion.z * (0.05 * sin(t * 1.7 + s) + 0.05 * sin(t * 2.9 + s + h * 4.0 + side * 2.0));
    if (motion.x < 2.1) p.z += abs(d); else p.x += d;
    return p;
  }
  if (motion.x < 3.6) {
    float along = motion.x < 3.1 ? p.x : p.z, k = clamp((along - motion.y) / motion.z, 0.0, 1.0), l = abs(motion.z);
    float d = k * l * 0.2 * sin(t * 6.0 + s - k * 5.0);
    if (motion.x < 3.1) p.z += d; else p.x += d;
    p.y += k * l * (0.05 * sin(t * 4.3 + s - k * 4.0) - 0.05);
    return p;
  }
  if (motion.x < 4.5) { float a = t * motion.w + motionPhase(), c = cos(a), n = sin(a); vec2 q = p.xy - motion.yz; p.xy = motion.yz + vec2(c * q.x - n * q.y, n * q.x + c * q.y); return p; }
  if (motion.x < 5.5) { float a = t * motion.w + motionPhase(), c = cos(a), n = sin(a); vec2 q = p.yz - motion.yz; p.yz = motion.yz + vec2(c * q.x - n * q.y, n * q.x + c * q.y); return p; }
  float roll = 0.035 * sin(t * 1.1 + s), pitch = 0.02 * sin(t * 0.8 + s * 1.4);
  p.x -= roll * p.y; p.y += 0.04 * (sin(t * 0.9 + s) - 1.0) + roll * p.x + pitch * p.z; p.z -= pitch * p.y;
  return p;
}
vec3 motionNormal(vec3 v) {
  if (motion.x < 3.9 || motion.x > 5.5) return v;
  float a = uMotionTime * motion.w + motionPhase(), c = cos(a), n = sin(a);
  if (motion.x < 4.5) v.xy = vec2(c * v.x - n * v.y, n * v.x + c * v.y); else v.yz = vec2(c * v.y - n * v.z, n * v.y + c * v.z);
  return v;
}`;

/** Adds the movement to a material, on top of what it already does. The material must not be shared with still geometry. */
export function withMotion<M extends Material>(material: M): M {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.uMotionTime = clock;
    // before whatever else changes the point (levels of detail, wind)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = motionNormal(objectNormal);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = motionPoint(transformed);');
  };
  material.customProgramCacheKey = () => `${key}|motion`;
  return material;
}
const shared = new Map<number, Material[]>();
/** Engine materials for plain meshes, moving when the geometry has something that moves. */
export function modelMaterials(geometry: BufferGeometry, voxelSize: number): Material[] {
  if (!geometry.hasAttribute('motion')) return surfaceMaterials(voxelSize);
  let m = shared.get(voxelSize);
  if (!m) shared.set(voxelSize, m = surfaceMaterials(voxelSize).map((source) => withMotion(copyMaterial(source))));
  return m;
}
let depth: Material | null = null;
/** Shadow of turning sails and wheels; undefined when the ordinary one will do. */
export const motionDepthMaterial = (geometry: BufferGeometry): Material | undefined =>
  ((geometry.userData.moves as string[] | undefined)?.some((k) => k === 'spin' || k === 'flag') ? (depth ??= withMotion(new MeshDepthMaterial())) : undefined);
