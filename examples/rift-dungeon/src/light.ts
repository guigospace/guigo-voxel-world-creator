/** Light of the cavern: two shafts of daylight, and the rift and every torch baked into a light volume. Fog and bloom do the rest. */
import * as THREE from 'three';
import { LightVolume, type FixedLight, type Lamp } from 'guigo-voxel-world-creator/render';
import { RIFT_SIZE, type CollisionWorld } from 'guigo-voxel-world-creator';
import { RIFT, SKYLIGHT } from './world.js';

const FOG = '#22363b';

/** The light that stays where it is. It costs the same with ten torches or with a thousand. */
export function bakeCavern(lamps: readonly Lamp[], solids: CollisionWorld, onProgress: (part: number) => void): Promise<LightVolume> {
  const rift = (color: string, intensity: number, y: number, dx: number, dz: number): FixedLight => ({ position: { x: RIFT[0] + dx, y, z: RIFT[2] + dz }, color, intensity, distance: 62, decay: 1.45 });
  const torches = lamps.filter((l) => !l.color || l.color === '#ffab52' || l.color === '#ffb765').map((l): FixedLight => ({ position: { x: l.x, y: l.y + 0.35, z: l.z }, color: '#ff9a45', intensity: 30, distance: 17, decay: 1.5, flame: true }));
  return LightVolume.create({
    min: [-RIFT_SIZE.width / 2, 0, -RIFT_SIZE.depth / 2], size: [RIFT_SIZE.width, RIFT_SIZE.height, RIFT_SIZE.depth], leak: 0.35,
    lights: [rift('#9a7cff', 420, 24, -1, 3), rift('#ff9f62', 200, 15, -2, 3), rift('#3fd6dc', 260, 5, 0, 2), ...torches], blocked: (x, y, z) => solids.contains(x, y, z),
  }, onProgress);
}

/** Soft cone seen from any side: fades towards its edges and its end. */
function shaft(radiusTop: number, radiusBottom: number, height: number, color: string, strength: number): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 40, 1, true), material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uTime: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec2 vUv; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uStrength, uTime; varying vec3 vN; varying vec3 vV; varying vec2 vUv; void main() { float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.5); float rays = 0.75 + 0.25 * sin(vUv.x * 50.0 + uTime * 0.15) * sin(vUv.x * 23.0 - uTime * 0.1); gl_FragColor = vec4(uColor * uStrength * edge * rays * smoothstep(0.0, 0.7, vUv.y), 1.0); }',
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  return new THREE.Mesh(geometry, material);
}
/** Glow around the rift: a sheet that always faces the camera. */
function aura(): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      void main() {
        float y = vUv.y, x = (vUv.x - 0.5) * 2.0 + 0.05 * sin(y * 19.0 + uTime * 0.8) + 0.03 * sin(y * 43.0 - uTime * 1.3);
        float width = 0.24 + 0.42 * exp(-pow((y - 0.4) / 0.2, 2.0)), k = exp(-pow(x / width, 2.0) * 3.0) * smoothstep(0.0, 0.05, y) * smoothstep(1.0, 0.85, y);
        float a = 0.5 + 0.5 * sin(y * 11.0 + uTime * 0.5), b = 0.5 + 0.5 * sin(y * 7.0 - uTime * 0.35 + x * 3.0);
        vec3 c = mix(mix(vec3(0.5, 0.22, 1.0), vec3(0.15, 0.45, 1.0), a), mix(vec3(0.1, 0.8, 0.85), vec3(1.0, 0.5, 0.18), b), smoothstep(0.2, 0.9, abs(x) + 0.35 * b));
        gl_FragColor = vec4(c * k * 0.6, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(20, 43), material);
}

/** Dark water for the whole abyss, instead of the glass of the model. */
export function darkWater(): THREE.Mesh {
  const material = new THREE.MeshStandardMaterial({ color: '#0f2b30', roughness: 0.32, metalness: 0.1, transparent: true, opacity: 0.86 }), water = new THREE.Mesh(new THREE.CircleGeometry(52, 48), material);
  // the baked light has no shine, so the water mirrors the rift by itself: a column of light from the bottom to the top
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec3 ray = (vec4(reflect(-normalize(vViewPosition), normal), 0.0) * viewMatrix).xyz, here = ((vec4(-vViewPosition, 1.0) - viewMatrix[3]) * viewMatrix).xyz, toRift = vec3(${RIFT[0].toFixed(1)}, 1.5, ${RIFT[2].toFixed(1)}) - here;
      float away = length(toRift.xz), side = 1.0 - dot(normalize(ray.xz + 1e-5), toRift.xz / max(away, 0.01)), up = ray.y / max(length(ray.xz), 0.05) * away;
      totalEmissiveRadiance += mix(vec3(0.16, 0.5, 0.55), vec3(0.42, 0.28, 0.85), smoothstep(2.0, 16.0, up)) * exp(-side * 90.0) * smoothstep(46.0, 24.0, up) / (1.0 + away * 0.03);`);
  };
  water.rotation.x = -Math.PI / 2; water.position.y = 1.48;
  return water;
}
export class CavernLight {
  private readonly shafts: THREE.Mesh[];
  private readonly aura = aura();
  constructor(scene: THREE.Scene, private readonly volume: LightVolume) {
    scene.background = new THREE.Color(FOG).multiplyScalar(0.35);
    scene.fog = new THREE.FogExp2(FOG, 0.0125);
    scene.add(new THREE.HemisphereLight('#8fb0b4', '#3a3128', 1.45));
    // daylight through the opening over the plazas; the only light with shadows
    const sun = new THREE.SpotLight('#dfe6d8', 3000, 95, 0.62, 0.9, 1.75);
    sun.position.set(SKYLIGHT[0] - 3, 41, SKYLIGHT[2] + 4); sun.target.position.set(-6, 12, 2);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.near = 2; sun.shadow.camera.far = 60; sun.shadow.normalBias = 0.12; sun.shadow.bias = -0.0006;
    scene.add(sun, sun.target);
    // what the walls give back: no shadows, only so the towers and cliffs can be read
    const bounce = new THREE.DirectionalLight('#b9c0c6', 0.55); bounce.position.set(-4, 33, 40); scene.add(bounce);
    const day = shaft(4.5, 13, 32, '#b9c9bd', 0.1), over = shaft(5, 9, 30, '#9fb7d8', 0.09);
    day.position.set(-10, 27, -3); day.rotation.z = 0.1; over.position.set(RIFT[0], 28, RIFT[2]);
    this.shafts = [day, over];
    // the sky behind the two openings
    for (const [x, z] of [[SKYLIGHT[0], SKYLIGHT[2]], [RIFT[0], RIFT[2]]] as const) { const sky = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: '#c9d8d4', fog: false })); sky.position.set(x, 45.4, z); sky.rotation.x = Math.PI / 2; scene.add(sky); }
    this.aura.position.set(RIFT[0], 21.5, RIFT[2]);
    scene.add(day, over, this.aura);
  }
  update(time: number, camera: THREE.Camera): void {
    this.aura.rotation.y = Math.atan2(camera.position.x - RIFT[0], camera.position.z - RIFT[2]);
    for (const m of [this.aura, ...this.shafts]) (m.material as THREE.ShaderMaterial).uniforms.uTime!.value = time;
    this.volume.update(time, 0.88 + 0.07 * Math.sin(time * 1.7) + 0.04 * Math.sin(time * 5.1));
  }
}
