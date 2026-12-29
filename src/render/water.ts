import { DoubleSide, MeshStandardMaterial } from 'three';

export interface WaterMaterial { material: MeshStandardMaterial; /** Seconds. */ setTime(t: number): void }
/**
 * Transparent water that keeps the voxel look: every column twinkles and the whole surface bobs a little.
 * The bobbing is the same everywhere: the surface is made of merged rectangles, and moving their corners apart would open cracks.
 */
export function createWaterMaterial(voxelSize: number, options: { opacity?: number; waves?: number } = {}): WaterMaterial {
  const time = { value: 0 }, waves = { value: options.waves ?? 0.05 };
  const material = new MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: options.opacity ?? 0.78, roughness: 0.22, metalness: 0.05, side: DoubleSide, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: time, uWaves: waves, uCell: { value: voxelSize } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWaterPos;\nuniform float uTime;\nuniform float uWaves;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWaterPos = position;\ntransformed.y += (sin(uTime * 0.9) - 1.0) * uWaves;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWaterPos;\nuniform float uTime;\nuniform float uCell;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 waterCell = floor(vWaterPos.xz / uCell + 0.001);
        float waterHash = fract(sin(dot(waterCell, vec2(12.9898, 78.233))) * 43758.5453);
        float ripple = sin(uTime * 1.3 + waterCell.x * 0.45 + waterCell.y * 0.8 + waterHash * 1.5);
        diffuseColor.rgb *= 1.0 + 0.07 * ripple + 0.35 * smoothstep(0.985, 1.0, sin(uTime * 0.8 + waterHash * 6.2831)) * step(0.8, waterHash);`);
  };
  material.customProgramCacheKey = () => 'voxel-water';
  return { material, setTime: (t) => { time.value = t; } };
}
