/** Materials of everything the package draws: the engine's voxel look plus what the weather leaves on it (snow, rain, sand). */
import { materials } from 'guigo-voxel-engine';
import { DataTexture, FloatType, NearestFilter, RedFormat, RepeatWrapping, Vector3, type Material } from 'three';

/** Cells per side of the map of roofs, and metres per cell. */
export const COVER_CELLS = 48, COVER_CELL = 0.75;
const heights = new Float32Array(COVER_CELLS * COVER_CELLS).fill(-1e4);
const cover = new DataTexture(heights, COVER_CELLS, COVER_CELLS, RedFormat, FloatType);
cover.minFilter = cover.magFilter = NearestFilter; cover.wrapS = cover.wrapT = RepeatWrapping; cover.needsUpdate = true;

/** Shared by every material and by the falling rain. `state` = snow, wetness, sand. */
export const surface = { uWeather: { value: new Vector3() }, uCover: { value: cover }, uCoverAt: { value: new Vector3(0, 0, 0) }, /** Nothing below this height gets wet or white: rooms under the ground. */ uDryBelow: { value: -1e4 } };

/** Height of the highest thing over a point; the map repeats, so it is only valid near `uCoverAt`. */
export const COVER_GLSL = /* glsl */ `
uniform sampler2D uCover;
uniform vec3 uCoverAt;
float coverHeight(vec3 p) {
  vec2 d = abs(p.xz - uCoverAt.xz);
  if (max(d.x, d.y) > ${(COVER_CELLS * COVER_CELL * 0.5 - COVER_CELL).toFixed(2)} || uCoverAt.y < 0.5) return -10000.0;
  return texture2D(uCover, (p.xz / ${COVER_CELL.toFixed(2)}) / ${COVER_CELLS.toFixed(1)}).r;
}`;

/**
 * Snow, puddles and sand on whatever looks up at the open sky. Costs one comparison when the weather is dry.
 * `foliage` = GLSL number from 0 to 1: leaves also hold snow on their sides, or trees would stay green seen from below.
 */
export function weathered<M extends Material>(material: M, foliage = '0.0'): M {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, surface);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vOpen;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 openPoint = vec4(transformed, 1.0);
        #ifdef USE_BATCHING
          openPoint = batchingMatrix * openPoint;
        #endif
        #ifdef USE_INSTANCING
          openPoint = instanceMatrix * openPoint;
        #endif
        vOpen = vec4((modelMatrix * openPoint).xyz, inverseTransformDirection(transformedNormal, viewMatrix).y);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vOpen;\nuniform vec3 uWeather;\nuniform float uDryBelow;\n${COVER_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wetness = 0.0;
        if (uWeather.x + uWeather.y + uWeather.z > 0.001 && vOpen.y > uDryBelow && vOpen.y > coverHeight(vOpen.xyz) - 1.9) {
          vec3 cell = floor(vOpen.xyz * 4.0 + 0.01);
          float patchy = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453), up = smoothstep(0.3, 0.8, vOpen.w);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.6, 0.36), up * step(patchy, uWeather.z) * 0.6);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.97) * (0.96 + 0.04 * patchy), min(0.96, up * 0.94 + 0.1 + ${foliage} * 0.75 * step(fract(patchy * 57.0), 0.42)) * step(patchy, uWeather.x * 1.02 - 0.02));
          wetness = uWeather.y * (0.45 + 0.55 * up);
          diffuseColor.rgb *= 1.0 - 0.34 * wetness;
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.38, wetness);');
  };
  material.customProgramCacheKey = () => `${key}|weather${foliage}`;
  return material;
}

/** Copy of an engine material that keeps its voxel tones. */
export function copyMaterial(source: Material): Material {
  const c = source.clone();
  c.onBeforeCompile = source.onBeforeCompile; c.customProgramCacheKey = source.customProgramCacheKey;
  return c;
}
const shared = new Map<string, Material[]>();
/** [lit, glowing] materials for a voxel size, shared by the whole package. */
export function surfaceMaterials(size: number, foliage = false): Material[] {
  const key = `${size}${foliage}`;
  let m = shared.get(key);
  if (!m) { const [lit, glow] = materials(size).map(copyMaterial); shared.set(key, m = [weathered(lit!, foliage ? '1.0' : '0.0'), glow!]); }
  return m;
}
/** Draws something (a catalog picture, an inventory icon) as if the weather were dry. */
export function withDrySurfaces<T>(draw: () => T): T {
  const was = surface.uWeather.value.clone();
  surface.uWeather.value.setScalar(0);
  try { return draw(); } finally { surface.uWeather.value.copy(was); }
}

/** Roof heights around a point, renewed a few cells at a time. It needs no clearing: every cell remembers which place it holds. */
export class CoverMap {
  private readonly held = new Int32Array(COVER_CELLS * COVER_CELLS * 2).fill(0x7fffffff);
  private cursor = 0;
  constructor(private readonly top: (x: number, z: number) => number) {}
  /** `budget` = samples per call. */
  update(x: number, z: number, budget = 48): void {
    const n = COVER_CELLS, ci = Math.floor(x / COVER_CELL) - n / 2, cj = Math.floor(z / COVER_CELL) - n / 2, wrap = (v: number): number => ((v % n) + n) % n;
    surface.uCoverAt.value.set((ci + n / 2) * COVER_CELL, 1, (cj + n / 2) * COVER_CELL);
    let changed = false;
    for (let k = 0; k < n * n && budget > 0; k++) {
      const c = this.cursor = (this.cursor + 1) % (n * n), i = ci + (c % n), j = cj + Math.floor(c / n), at = wrap(j) * n + wrap(i);
      if (this.held[at * 2] === i && this.held[at * 2 + 1] === j) continue;
      this.held[at * 2] = i; this.held[at * 2 + 1] = j; budget--; changed = true;
      heights[at] = this.top((i + 0.5) * COVER_CELL, (j + 0.5) * COVER_CELL);
    }
    if (changed) cover.needsUpdate = true;
  }
  dispose(): void { surface.uCoverAt.value.set(0, 0, 0); heights.fill(-1e4); cover.needsUpdate = true; }
}
