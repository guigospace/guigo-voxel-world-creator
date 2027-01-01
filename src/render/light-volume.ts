/**
 * Light that never moves, calculated once: lamps and glowing things are written into a 3D texture that every material reads
 * with two lookups, no matter how many lamps there are. Real lights stay for what moves (a torch in the hand, a spell).
 */
import { Color, Data3DTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, UnsignedByteType, Vector3, type ColorRepresentation, type Material, type Object3D } from 'three';
import { copyMaterial } from './surface.js';

/** Same meaning as the numbers of a Three.js PointLight. */
export interface FixedLight {
  position: { x: number; y: number; z: number }; color: ColorRepresentation; intensity: number;
  /** Reach in metres. */
  distance: number; decay?: number;
  /** Trembles like a flame. The others follow `LightVolume.pulse`. */
  flame?: boolean;
}
export interface LightVolumeOptions {
  /** Lowest corner and size in world metres. */
  min: readonly [number, number, number]; size: readonly [number, number, number];
  /** Metres per cell (default 1). Half of it costs eight times the memory and the time. */
  cell?: number;
  lights: readonly FixedLight[];
  /** Is there something solid here? With it, walls hold the light back. */
  blocked?: (x: number, y: number, z: number) => boolean;
  /** Part of the light that still arrives behind walls, as if it bounced (default 0.2). */
  leak?: number;
}
export interface LightGrid { cells: readonly [number, number, number]; /** Half floats: colour and, in the fourth number, the part that comes from flames. */ color: Uint16Array; /** Where the light comes from, 0..255 = -1..1; shorter when it comes from several sides. */ direction: Uint8Array }

/** What a PointLight gives at a distance. */
function falloff(d: number, reach: number, decay: number): number {
  const edge = Math.max(0, 1 - (d / reach) ** 4);
  return (edge * edge) / Math.max(0.5, d) ** decay;
}
/** Calculates the grid in slices; yields the part done, from 0 to 1. */
export function* bakeLights(o: LightVolumeOptions): Generator<number, LightGrid> {
  const cell = o.cell ?? 1, [nx, ny, nz] = o.size.map((s) => Math.max(1, Math.ceil(s / cell))) as [number, number, number], total = nx * ny * nz;
  const at = (i: number, j: number, k: number): number => i + nx * (j + ny * k), solid = new Uint8Array(total), leak = o.leak ?? 0.2;
  if (o.blocked) for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (o.blocked(o.min[0] + (i + 0.5) * cell, o.min[1] + (j + 0.5) * cell, o.min[2] + (k + 0.5) * cell)) solid[at(i, j, k)] = 1;
    yield (0.3 * (k + 1)) / nz;
  }
  // red, green, blue, flames, and the direction weighted by brightness
  const sum = new Float32Array(total * 7), rgb = new Color();
  for (let n = 0; n < o.lights.length; n++) {
    const l = o.lights[n]!, reach = l.distance / cell, decay = l.decay ?? 2, lx = (l.position.x - o.min[0]) / cell - 0.5, ly = (l.position.y - o.min[1]) / cell - 0.5, lz = (l.position.z - o.min[2]) / cell - 0.5;
    rgb.set(l.color);
    const luma = 0.3 * rgb.r + 0.5 * rgb.g + 0.2 * rgb.b, from = (c: number): number => Math.max(0, Math.ceil(c - reach)), to = (c: number, size: number): number => Math.min(size - 1, Math.floor(c + reach));
    for (let k = from(lz), last = to(lz, nz); k <= last; k++) {
      for (let j = from(ly); j <= to(ly, ny); j++) for (let i = from(lx); i <= to(lx, nx); i++) {
        const dx = lx - i, dy = ly - j, dz = lz - k, d = Math.hypot(dx, dy, dz);
        if (d >= reach) continue;
        let through = 1;
        // the cells next to the surface and next to the lamp are half wall, so they do not count
        if (o.blocked) for (let s = 1.6; s < d - 1.2 && through > leak; s++) if (solid[at(Math.round(i + (dx * s) / d), Math.round(j + (dy * s) / d), Math.round(k + (dz * s) / d))]) through *= 0.5;
        const e = l.intensity * falloff(d * cell, l.distance, decay) * Math.max(leak, through), c = at(i, j, k) * 7, w = (e * luma) / (d || 1);
        sum[c]! += e * rgb.r; sum[c + 1]! += e * rgb.g; sum[c + 2]! += e * rgb.b; if (l.flame) sum[c + 3]! += e * luma;
        sum[c + 4]! += dx * w; sum[c + 5]! += dy * w; sum[c + 6]! += dz * w;
      }
      if (reach > 30) yield 0.3 + (0.65 * (n + (k - from(lz)) / (last - from(lz) + 1))) / o.lights.length;
    }
    yield 0.3 + (0.65 * (n + 1)) / o.lights.length;
  }
  const color = new Uint16Array(total * 4), direction = new Uint8Array(total * 4);
  for (let c = 0; c < total; c++) {
    const s = c * 7, t = c * 4, luma = 0.3 * sum[s]! + 0.5 * sum[s + 1]! + 0.2 * sum[s + 2]!;
    for (let i = 0; i < 3; i++) { color[t + i] = DataUtils.toHalfFloat(Math.min(60000, sum[s + i]!)); direction[t + i] = Math.round(127.5 + 127.5 * (luma > 0 ? sum[s + 4 + i]! / luma : 0)); }
    color[t + 3] = DataUtils.toHalfFloat(luma > 0 ? sum[s + 3]! / luma : 0); direction[t + 3] = 255;
  }
  return { cells: [nx, ny, nz], color, direction };
}

const VERTEX = /* glsl */ `#include <project_vertex>
  vec4 volumePoint = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    volumePoint = batchingMatrix * volumePoint;
  #endif
  #ifdef USE_INSTANCING
    volumePoint = instanceMatrix * volumePoint;
  #endif
  vVolumeAt = (modelMatrix * volumePoint).xyz;`;
const FRAGMENT = /* glsl */ `#include <common>
varying vec3 vVolumeAt;
uniform sampler3D uVolumeColor, uVolumeDirection;
uniform vec3 uVolumeMin, uVolumeSize, uVolumeState;
vec3 volumeLight(vec3 n) {
  vec3 at = (vVolumeAt + n * uVolumeState.z * 0.6 - uVolumeMin) / uVolumeSize;
  vec4 light = texture(uVolumeColor, at);
  vec3 to = texture(uVolumeDirection, at).xyz * 2.0 - 1.0;
  // light from several sides leaves a short direction: that part reaches every face
  float facing = max(0.0, dot(n, to)) + 0.25 * (1.0 - min(1.0, length(to)));
  float t = uVolumeState.x, flame = 0.94 + 0.08 * sin(t * 9.0 + vVolumeAt.x * 0.35 + vVolumeAt.z * 0.27) + 0.05 * sin(t * 15.7 + vVolumeAt.z * 0.4);
  return light.rgb * facing * mix(uVolumeState.y, flame, light.a);
}`;

export class LightVolume {
  private readonly color: Data3DTexture;
  private readonly direction: Data3DTexture;
  private readonly uniforms;
  private readonly copies = new Map<Material, Material>();
  private readonly mine = new Set<Material>();
  constructor(grid: LightGrid, o: Pick<LightVolumeOptions, 'min' | 'cell'>) {
    const cell = o.cell ?? 1, [x, y, z] = grid.cells;
    this.color = new Data3DTexture(grid.color, x, y, z); this.color.type = HalfFloatType;
    this.direction = new Data3DTexture(grid.direction, x, y, z); this.direction.type = UnsignedByteType;
    for (const t of [this.color, this.direction]) { t.format = RGBAFormat; t.minFilter = t.magFilter = LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; }
    this.uniforms = {
      uVolumeColor: { value: this.color }, uVolumeDirection: { value: this.direction }, uVolumeMin: { value: new Vector3(...o.min) },
      uVolumeSize: { value: new Vector3(x, y, z).multiplyScalar(cell) }, /** Time, pulse, cell. */ uVolumeState: { value: new Vector3(0, 1, cell) },
    };
  }
  /** Bakes without stopping the page. Resolves when everything is ready. */
  static async create(o: LightVolumeOptions, onProgress?: (part: number) => void): Promise<LightVolume> {
    const steps = bakeLights(o);
    for (let last = performance.now(), r = steps.next(); ; r = steps.next()) {
      if (r.done) return new LightVolume(r.value, o);
      if (performance.now() - last < 16) continue;
      onProgress?.(r.value); await new Promise((resolve) => { setTimeout(resolve, 0); }); last = performance.now();
    }
  }
  /** Lights everything inside `root`. Call it again for what is created later: enemies, chests, or a view whose document changed. */
  apply(root: Object3D): void {
    root.traverse((o) => {
      const mesh = o as Object3D & { material?: Material | Material[] };
      if (mesh.material) mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => this.lit(m)) : this.lit(mesh.material);
    });
  }
  /** Every frame. `pulse` multiplies all the light that is not a flame. */
  update(time: number, pulse = 1): void { this.uniforms.uVolumeState.value.x = time; this.uniforms.uVolumeState.value.y = pulse; }
  dispose(): void { this.color.dispose(); this.direction.dispose(); for (const m of this.mine) m.dispose(); this.mine.clear(); this.copies.clear(); }

  /** A copy of the material that reads the volume; materials that no light changes stay the same. */
  private lit(source: Material): Material {
    if (this.mine.has(source) || !('isMeshStandardMaterial' in source || 'isMeshLambertMaterial' in source || 'isMeshPhongMaterial' in source)) return source;
    let m = this.copies.get(source);
    if (m) return m;
    m = copyMaterial(source);
    const before = source.onBeforeCompile, key = source.customProgramCacheKey();
    m.onBeforeCompile = (shader, renderer) => {
      before.call(m!, shader, renderer);
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vVolumeAt;').replace('#include <project_vertex>', VERTEX);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', FRAGMENT)
        .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nirradiance += volumeLight(normalize((vec4(normal, 0.0) * viewMatrix).xyz));');
    };
    m.customProgramCacheKey = () => `${key}|volume`;
    this.copies.set(source, m); this.mine.add(m);
    return m;
  }
}
