/** Rain, snow and sand around the camera: small blocks that repeat in a box and stop at roofs. */
import { BoxGeometry, Color, InstancedBufferAttribute, InstancedMesh, ShaderMaterial, Vector3 } from 'three';
import { Rng } from '../core/rng.js';
import { COVER_GLSL, surface } from './surface.js';

export type FallKind = 'rain' | 'snow' | 'sand';
/** Size of one block (y = along the fall), speed in m/s per unit of wind and downwards, opacity. */
const KINDS: Record<FallKind, { size: [number, number, number]; drift: number; fall: number; sway: number; color: string; opacity: number }> = {
  rain: { size: [0.016, 0.6, 0.016], drift: 1.1, fall: 15, sway: 0, color: '#c6d8e8', opacity: 0.55 },
  snow: { size: [0.045, 0.045, 0.045], drift: 0.7, fall: 1.5, sway: 0.35, color: '#ffffff', opacity: 0.95 },
  sand: { size: [0.03, 0.3, 0.03], drift: 4, fall: 0.8, sway: 0.25, color: '#d9ab62', opacity: 0.7 },
};
const BOX = new Vector3(28, 18, 28);

export class Falling {
  readonly mesh: InstancedMesh;
  private kind: FallKind = 'rain';
  private amount = 0;
  private readonly velocity = new Vector3(0, -1, 0);
  private readonly uniforms = {
    ...surface, uEye: { value: new Vector3() }, uShift: { value: new Vector3() }, uSize: { value: new Vector3() }, uDir: { value: new Vector3(0, 1, 0) }, uTint: { value: new Color() },
    uAmount: { value: 0 }, uSway: { value: 0 }, uTime: { value: 0 }, uOpacity: { value: 1 },
  };
  constructor(readonly count = 4200) {
    const box = new BoxGeometry(1, 1, 1), rng = new Rng(11), seed = new Float32Array(count * 4).map(() => rng.range(0, 1));
    // the least random number comes first, so fewer blocks also means fewer instances
    for (let i = 0; i < count; i++) seed[i * 4 + 3] = i / count;
    box.setAttribute('seed', new InstancedBufferAttribute(seed, 4));
    const material = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        attribute vec4 seed; uniform vec3 uEye, uShift, uSize, uDir; uniform float uSway, uTime; varying float vShade;
        ${COVER_GLSL}
        void main() {
          const vec3 room = vec3(${BOX.x.toFixed(1)}, ${BOX.y.toFixed(1)}, ${BOX.z.toFixed(1)});
          // two speeds; the slow one is 3/4 so both repeat with uShift
          float slow = fract(seed.w * 977.0) < 0.5 ? 1.0 : 0.75;
          vec3 p = seed.xyz * room + uShift * slow;
          p.xz += uSway * vec2(sin(uTime * 1.1 + seed.x * 40.0), cos(uTime * 0.9 + seed.z * 40.0));
          p = uEye + mod(p - uEye, room) - room * 0.5;
          float shown = step(coverHeight(p), p.y) * step(0.8, distance(p, uEye));
          vec3 side = normalize(cross(uDir, vec3(0.31, 0.2, 0.93))), front = cross(side, uDir), q = position * uSize * shown * (0.7 + 0.6 * seed.y);
          vShade = 0.86 + 0.14 * normal.y;
          gl_Position = projectionMatrix * viewMatrix * vec4(p + side * q.x + uDir * q.y + front * q.z, 1.0);
        }`,
      fragmentShader: 'uniform vec3 uTint; uniform float uOpacity; varying float vShade; void main() { gl_FragColor = vec4(uTint * vShade, uOpacity);\n#include <colorspace_fragment>\n}',
    });
    this.mesh = new InstancedMesh(box, material, count);
    this.mesh.name = 'falling'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3; this.mesh.raycast = () => {};
  }
  /** `wanted` = amount of each kind; when the kind changes, the old one ends first. `light` = brightness of the day. */
  update(dt: number, eye: Vector3, wanted: Record<FallKind, number>, wind: number, light: number): void {
    const next = (Object.keys(KINDS) as FallKind[]).reduce((a, b) => (wanted[b] > wanted[a] ? b : a));
    if (next !== this.kind && this.amount < 0.02) this.kind = next;
    const goal = next === this.kind ? wanted[next] : 0;
    this.amount += Math.sign(goal - this.amount) * Math.min(Math.abs(goal - this.amount), dt * 0.7);
    this.mesh.count = Math.round(this.count * Math.min(1, this.amount)); this.mesh.visible = this.mesh.count > 0;
    if (!this.mesh.visible) return;
    const k = KINDS[this.kind], u = this.uniforms, v = this.velocity.set(0.85 * wind * k.drift, -k.fall, 0.5 * wind * k.drift), s = u.uShift.value;
    s.addScaledVector(v, dt); s.set(s.x % (BOX.x * 4), s.y % (BOX.y * 4), s.z % (BOX.z * 4));
    u.uDir.value.copy(v).normalize(); u.uEye.value.copy(eye); u.uSize.value.set(...k.size); u.uSway.value = k.sway; u.uTime.value = (u.uTime.value + dt) % 1000; u.uOpacity.value = k.opacity;
    u.uTint.value.set(k.color).multiplyScalar(light);
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as ShaderMaterial).dispose(); this.mesh.dispose(); }
}
