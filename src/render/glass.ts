import { MeshStandardMaterial, Mesh, type BufferGeometry } from 'three';

let pane: MeshStandardMaterial | null = null;
/** See-through panes with the colour of the voxel: pale glass is clear, strong colours (stained glass) let less through. */
export function glassMaterial(): MeshStandardMaterial {
  if (pane) return pane;
  pane = new MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 0.08, metalness: 0, depthWrite: false });
  pane.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float glassHigh = max(max(vColor.r, vColor.g), vColor.b), glassLow = min(min(vColor.r, vColor.g), vColor.b);
      diffuseColor.a = mix(0.2, 0.72, smoothstep(0.45, 0.95, (glassHigh - glassLow) / max(glassHigh, 0.001)));`)
      // seen at a grazing angle it reflects the sky
      .replace('#include <opaque_fragment>', `float glassEdge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
      outgoingLight = mix(outgoingLight, vec3(0.75, 0.86, 0.95), glassEdge * 0.6); diffuseColor.a = mix(diffuseColor.a, 0.75, glassEdge);
      #include <opaque_fragment>`);
  };
  pane.customProgramCacheKey = () => 'voxel-glass';
  return pane;
}
/** Panes of one model. They cast no shadow, so the sun comes in. */
export function glassMesh(geometry: BufferGeometry): Mesh {
  const mesh = new Mesh(geometry, glassMaterial());
  mesh.name = 'glass'; mesh.receiveShadow = true; mesh.userData.glass = true;
  // picking tests the model itself
  mesh.raycast = () => {};
  return mesh;
}
