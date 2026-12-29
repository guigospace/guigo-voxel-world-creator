/** Renderer, sky, sun and weather shared by the main view. */
import * as THREE from 'three';
import type { WeatherSpec } from '../../src/index.js';
import { createAtmosphere } from '../../src/render/index.js';

export interface Stage {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene;
  setHour(h: number): void; setWeather(w: WeatherSpec): void; readonly wind: number;
  follow(dt: number, target: THREE.Vector3, distance: number, camera: THREE.Camera): void;
}
export function createStage(canvas: HTMLCanvasElement): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.type = THREE.PCFShadowMap;
  // seen from above there is no fog, or large maps would vanish
  const scene = new THREE.Scene(), air = createAtmosphere(scene, { renderer, fog: false, shadowMapSize: 3072 });
  let kind = 'normal', intensity = 1;
  return {
    renderer, scene,
    get wind() { return air.wind; },
    setHour: (h) => air.setHour(h),
    setWeather(w) {
      const next = w.kind ?? 'normal', strength = w.intensity ?? 1;
      if (next === kind && strength === intensity) return;
      kind = next; intensity = strength; air.setWeather(next, { intensity: strength, seconds: 1.5 });
    },
    follow(dt, target, distance, camera) {
      // shadow box around what the camera looks at
      air.setShadowReach(Math.min(220, Math.max(6, Math.round(distance * 0.95))));
      air.update(dt, camera, target);
    },
  };
}
