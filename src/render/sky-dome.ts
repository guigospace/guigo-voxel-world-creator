/** Sky with blocky clouds, a square sun and moon, and stars. Everything is worked out per pixel: one draw call. */
import { BackSide, BoxGeometry, Color, DataTexture, Mesh, NearestFilter, RedFormat, RepeatWrapping, ShaderMaterial, Vector2, Vector3 } from 'three';
import { Rng } from '../core/rng.js';

const N = 128;
/** Smooth noise that repeats, spread evenly between 0 and 1: `clouds = 0.3` really covers 30% of the sky. */
function cloudNoise(seed: number): DataTexture {
  const rng = new Rng(seed), value = new Float32Array(N * N);
  for (const [cells, weight] of [[8, 1], [16, 0.55], [32, 0.3], [64, 0.12]] as const) {
    const grid = Array.from({ length: cells * cells }, () => rng.range(0, 1)), at = (i: number, j: number): number => grid[(j % cells) * cells + (i % cells)]!, ease = (t: number): number => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x / N) * cells, v = (y / N) * cells, i = Math.floor(u), j = Math.floor(v), a = ease(u - i), b = ease(v - j);
      value[y * N + x]! += weight * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
    }
  }
  const order = Array.from(value.keys()).sort((a, b) => value[a]! - value[b]!), data = new Uint8Array(N * N);
  order.forEach((k, rank) => { data[k] = Math.floor((rank / order.length) * 256); });
  const t = new DataTexture(data, N, N, RedFormat);
  t.minFilter = t.magFilter = NearestFilter; t.wrapS = t.wrapT = RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
const FRAGMENT = /* glsl */ `
varying vec3 vDir;
uniform vec3 uTop, uLow, uSunDir, uSunColor, uCloudLit, uCloudDark;
uniform float uNight, uClouds, uVeil;
uniform vec2 uShift;
uniform sampler2D uNoise;
const float CELL = 15.0, BASE = 95.0, STEP = 8.0;
float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
/** Square cells on the sides of a cube around the viewer. */
vec3 cellOf(vec3 d, float n) { vec3 a = abs(d); float m = max(a.x, max(a.y, a.z)); vec3 q = d / m; return floor(q * n + 0.5) * (1.0 - step(0.9999, abs(q))) + sign(d) * step(0.9999, abs(q)) * 999.0; }
/** 1 inside a square of the sky around a direction. */
float block(vec3 d, vec3 to, float size) {
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.001), to)), up = cross(to, side);
  return dot(d, to) > 0.0 && max(abs(dot(d, side)), abs(dot(d, up))) < size ? 1.0 : 0.0;
}
vec4 clouds(vec3 d) {
  if (d.y < 0.05 || uClouds < 0.005) return vec4(0.0);
  float t = BASE / d.y, along = length(d.xz) + 1e-5, limit = 1.0 - uClouds;
  vec2 p = (uShift + d.xz * t) / CELL, dir = d.xz / along, cell = floor(p), stepTo = sign(dir), delta = 1.0 / max(abs(dir), vec2(1e-5));
  vec2 next = vec2(dir.x > 0.0 ? cell.x + 1.0 - p.x : p.x - cell.x, dir.y > 0.0 ? cell.y + 1.0 - p.y : p.y - cell.y) * delta;
  float run = 0.0; int face = 0;
  for (int i = 0; i < 26; i++) {
    float y = BASE + run * CELL / along * d.y;
    if (y > BASE + STEP * 4.0) break;
    float n = texture2D(uNoise, (cell + 0.5) / ${N}.0).r;
    if (n > limit) {
      float thick = STEP * (1.0 + floor(min(0.999, (n - limit) / max(0.18, uClouds * 0.6)) * 3.0));
      if (y < BASE + thick) {
        float far = t * along + run * CELL, light = face == 0 ? 0.35 : face == 1 ? 0.62 + 0.3 * step(0.0, -dir.x * uSunDir.x) : 0.62 + 0.3 * step(0.0, -dir.y * uSunDir.z);
        // thicker clouds are darker underneath
        if (face == 0) light -= 0.09 * (thick / STEP - 1.0);
        light += 0.05 * (hash(vec3(cell, 1.0)) - 0.5);
        return vec4(mix(uCloudDark, uCloudLit, clamp(light, 0.0, 1.0)), 0.93 * (1.0 - smoothstep(450.0, 1500.0, far)));
      }
    }
    if (next.x < next.y) { run = next.x; next.x += delta.x; cell.x += stepTo.x; face = 1; }
    else { run = next.y; next.y += delta.y; cell.y += stepTo.y; face = 2; }
  }
  return vec4(0.0);
}
void main() {
  vec3 d = normalize(vDir), c = mix(uLow, uTop, pow(clamp(d.y * 1.2, 0.0, 1.0), 0.6));
  float open = 1.0 - uVeil, glow = max(dot(d, uSunDir), 0.0);
  if (d.y > 0.0) c += vec3(step(0.9975, hash(cellOf(d, 170.0))) * (0.4 + 0.6 * hash(cellOf(d, 170.0) + 7.0)) * uNight * open * smoothstep(0.0, 0.25, d.y));
  c += uSunColor * open * (0.16 * pow(glow, 10.0) + 0.22 * pow(glow, 60.0)) * (1.0 - uNight);
  c = mix(c, uSunColor * vec3(1.25, 1.2, 1.05), block(d, uSunDir, 0.042) * open);
  vec3 moon = normalize(vec3(-uSunDir.x, max(-uSunDir.y, -0.2), -uSunDir.z));
  float craters = 0.86 + 0.14 * step(0.35, hash(floor(d * 60.0) + 3.0));
  c = mix(c, vec3(0.86, 0.9, 1.0) * craters, block(d, moon, 0.034) * open * uNight);
  vec4 cloud = clouds(d);
  c = mix(c, cloud.rgb, cloud.a);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

export class SkyDome {
  readonly uniforms = {
    uTop: { value: new Color() }, uLow: { value: new Color() }, uSunDir: { value: new Vector3(0, 1, 0) }, uSunColor: { value: new Color() }, uCloudLit: { value: new Color() }, uCloudDark: { value: new Color() },
    uNight: { value: 0 }, uClouds: { value: 0.3 }, uVeil: { value: 0 }, uShift: { value: new Vector2() }, uNoise: { value: cloudNoise(5) },
  };
  readonly mesh: Mesh;
  constructor() {
    const material = new ShaderMaterial({
      side: BackSide, depthWrite: false, uniforms: this.uniforms, fragmentShader: FRAGMENT,
      // at the far plane, and after everything solid: hidden pixels cost nothing
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; gl_Position.z *= 0.999999; }',
    });
    this.mesh = new Mesh(new BoxGeometry(2, 2, 2), material);
    this.mesh.name = 'sky'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.raycast = () => {};
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as ShaderMaterial).dispose(); this.uniforms.uNoise.value.dispose(); }
}
