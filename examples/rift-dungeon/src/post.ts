/** Glow and smooth edges with few and small passes: the picture is halved a few times, blurred on the way, and added back at the end. */
import * as THREE from 'three';

const LEVELS = 5, VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, more: THREE.ShaderMaterialParameters = {}): THREE.ShaderMaterial => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: `varying vec2 vUv;\n${fragmentShader}`, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...more });
const target = (samples = 0): THREE.WebGLRenderTarget => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples, depthBuffer: samples > 0, resolveDepthBuffer: false });

export class Post {
  private readonly picture = target(4);
  private readonly levels = Array.from({ length: LEVELS }, () => target());
  private readonly quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly stage = new THREE.Scene();
  private readonly eye = new THREE.Camera();
  private readonly down = pass(`uniform sampler2D uFrom; uniform vec2 uTexel; uniform float uThreshold;
    vec3 take(vec2 d) { vec3 c = min(texture2D(uFrom, vUv + d * uTexel).rgb, vec3(24.0)); return c * smoothstep(uThreshold, uThreshold + 0.01, dot(c, vec3(0.2126, 0.7152, 0.0722)) + step(uThreshold, 0.0)); }
    void main() { gl_FragColor = vec4((take(vec2(0.0)) * 4.0 + take(vec2(1.0)) + take(vec2(-1.0)) + take(vec2(1.0, -1.0)) + take(vec2(-1.0, 1.0))) / 8.0, 1.0); }`, { uFrom: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0 } });
  private readonly up = pass(`uniform sampler2D uFrom; uniform vec2 uTexel;
    vec3 take(float x, float y) { return texture2D(uFrom, vUv + vec2(x, y) * uTexel).rgb; }
    void main() { gl_FragColor = vec4((take(-1.0, 0.0) + take(1.0, 0.0) + take(0.0, -1.0) + take(0.0, 1.0) + 2.0 * (take(-0.5, 0.5) + take(0.5, 0.5) + take(0.5, -0.5) + take(-0.5, -0.5))) / 12.0, 1.0); }`, { uFrom: { value: null }, uTexel: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
  private readonly last = pass(`uniform sampler2D uPicture, uGlow; uniform float uStrength;
    void main() { gl_FragColor = vec4(texture2D(uPicture, vUv).rgb + texture2D(uGlow, vUv).rgb * uStrength, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, { uPicture: { value: this.picture.texture }, uGlow: { value: this.levels[0]!.texture }, uStrength: { value: 0.16 } }, { toneMapped: true });
  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly threshold = 1.15) {
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.last); this.quad.frustumCulled = false; this.stage.add(this.quad);
  }
  /** Pixels of the canvas. */
  setSize(width: number, height: number): void {
    this.picture.setSize(width, height);
    this.levels.forEach((l, i) => l.setSize(Math.max(1, Math.round(width / (4 << i))), Math.max(1, Math.round(height / (4 << i)))));
  }
  render(scene: THREE.Scene, camera: THREE.Camera): void {
    const r = this.renderer, clear = r.autoClear;
    r.setRenderTarget(this.picture); r.render(scene, camera);
    r.autoClear = false;
    for (let i = 0; i < LEVELS; i++) this.draw(this.down, i ? this.levels[i - 1]! : this.picture, this.levels[i]!, i ? 0 : this.threshold);
    for (let i = LEVELS - 1; i > 0; i--) this.draw(this.up, this.levels[i]!, this.levels[i - 1]!);
    this.quad.material = this.last; r.setRenderTarget(null); r.render(this.stage, this.eye);
    r.autoClear = clear;
  }
  private draw(material: THREE.ShaderMaterial, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, threshold?: number): void {
    const u = material.uniforms;
    u.uFrom!.value = from.texture; u.uTexel!.value.set(1 / from.width, 1 / from.height); if (threshold !== undefined) u.uThreshold!.value = threshold;
    this.quad.material = material; this.renderer.setRenderTarget(to); this.renderer.render(this.stage, this.eye);
  }
}
