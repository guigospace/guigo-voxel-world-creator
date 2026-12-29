/** Small moving cubes at the anchors of the models: smoke over chimneys, sparks over fires and drops around fountains. */
import { BoxGeometry, InstancedBufferAttribute, InstancedMesh, MeshStandardMaterial, Sphere, Vector3 } from 'three';

export type EffectKind = 'smoke' | 'sparks' | 'spray';
export interface Emitter { kind: EffectKind; x: number; y: number; z: number; scale: number }
const KINDS: Record<EffectKind, { code: number; count: number }> = { smoke: { code: 0, count: 12 }, sparks: { code: 1, count: 7 }, spray: { code: 2, count: 26 } };
/** Which anchors give off something. */
export function effectOf(anchor: { name: string; kind: string }): EffectKind | null {
  if (anchor.kind === 'smoke') return 'smoke';
  if (anchor.kind === 'spray') return 'spray';
  return anchor.kind === 'light' && /^(fire|forge-light)$/.test(anchor.name) ? 'sparks' : null;
}
const GLSL = /* glsl */ `
attribute vec4 emitter;
attribute vec3 effect;
uniform float uEffectTime;
varying vec4 vEffect;
vec3 effectPoint(vec3 p) {
  float seed = effect.y, kind = effect.x, h1 = fract(seed * 17.13), h2 = fract(seed * 41.7), h3 = fract(seed * 97.3), s = emitter.w;
  float life = kind < 0.5 ? 5.5 : kind < 1.5 ? 1.3 : 0.9, k = fract(uEffectTime / (life * (0.85 + 0.3 * h3)) + seed), size; vec3 at;
  if (kind < 0.5) {
    size = 0.09 + 0.22 * k; at = vec3(k * k * 2.2 + sin(k * 7.0 + seed * 40.0) * 0.22 * k, k * 4.2, k * k * 0.9 + (h1 - 0.5) * 0.7 * k);
    size *= smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.6, 1.0, k));
    vEffect = vec4(mix(vec3(0.42), vec3(0.8), k), 0.0);
  } else if (kind < 1.5) {
    size = 0.035 * (1.0 - k); at = vec3((h1 - 0.5) * 0.45 + sin(k * 9.0 + seed * 30.0) * 0.07, k * (0.7 + 0.7 * h2), (h2 - 0.5) * 0.45);
    vEffect = vec4(mix(vec3(1.0, 0.62, 0.12), vec3(0.85, 0.12, 0.02), k), 1.0);
  } else {
    float a = h1 * 6.2832, r = effect.z * (0.35 + 0.5 * h2);
    size = 0.05; at = vec3(cos(a) * r * k, k * 1.5 - k * k * (1.5 + emitter.y * 0.0 + effect.z * 1.1), sin(a) * r * k);
    vEffect = vec4(0.72, 0.88, 0.96, 0.0);
  }
  // too far to be seen
  size *= 1.0 - smoothstep(kind < 0.5 ? 130.0 : 45.0, kind < 0.5 ? 170.0 : 60.0, distance((modelMatrix * vec4(emitter.xyz, 1.0)).xyz, cameraPosition));
  return emitter.xyz + (at + p * size) * s;
}`;

export class Effects {
  readonly mesh: InstancedMesh | null = null;
  private readonly time = { value: 0 };
  constructor(emitters: readonly Emitter[]) {
    const total = emitters.reduce((n, e) => n + KINDS[e.kind].count, 0);
    if (!total) return;
    const at = new Float32Array(total * 4), effect = new Float32Array(total * 3), box = new BoxGeometry(1, 1, 1);
    let i = 0;
    emitters.forEach((e, n) => {
      const { code, count } = KINDS[e.kind];
      for (let k = 0; k < count; k++, i++) { at.set([e.x, e.y, e.z, e.scale], i * 4); effect.set([code, (k + ((n * 0.37) % 1)) / count, 1], i * 3); }
    });
    box.setAttribute('emitter', new InstancedBufferAttribute(at, 4)); box.setAttribute('effect', new InstancedBufferAttribute(effect, 3));
    box.boundingSphere = new Sphere(new Vector3(), Infinity);
    const material = new MeshStandardMaterial({ roughness: 1 });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uEffectTime = this.time;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}`).replace('#include <begin_vertex>', 'vec3 transformed = effectPoint(position);')
        // the places are in `emitter`; the instance matrices are not used
        .replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);\ngl_Position = projectionMatrix * mvPosition;')
        .replace('#include <worldpos_vertex>', '').replace('#include <shadowmap_vertex>', '').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * objectNormal;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vEffect;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vEffect.rgb;').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vEffect.rgb, vEffect.a);\n#include <opaque_fragment>');
    };
    material.customProgramCacheKey = () => 'voxel-effects';
    this.mesh = new InstancedMesh(box, material, total);
    this.mesh.name = 'effects'; this.mesh.frustumCulled = false; this.mesh.raycast = () => {};
  }
  setTime(t: number): void { this.time.value = t; }
  dispose(): void { if (!this.mesh) return; this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardMaterial).dispose(); this.mesh.dispose(); }
}
