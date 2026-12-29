/** Catalog thumbnails, rendered one at a time when they become visible. */
import * as THREE from 'three';
import { createWorld, type GeneratorDefinition } from '../../src/index.js';
import { WorldView, withDrySurfaces } from '../../src/render/index.js';

const SIZE = 132, HEAVY = new Set(['city', 'world', 'worldmap', 'fortress', 'cave']);
const done = new Map<string, string>();
const queue: { g: GeneratorDefinition; el: HTMLElement }[] = [];
let renderer: THREE.WebGLRenderer | null = null, scene: THREE.Scene, camera: THREE.OrthographicCamera, busy = false;

function setup(): THREE.WebGLRenderer {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  scene = new THREE.Scene(); camera = new THREE.OrthographicCamera();
  const sun = new THREE.DirectionalLight(0xfff2dd, 2.6); sun.position.set(-1, 2.2, 1.6);
  scene.add(sun, new THREE.HemisphereLight(0xdfeeff, 0x8a7a62, 1.5));
  return renderer;
}
async function render(g: GeneratorDefinition): Promise<string | null> {
  const r = renderer ?? setup(), view = new WorldView({ castShadow: false, instanceFrom: Infinity }), doc = createWorld();
  doc.nodes.push({ id: 'x', asset: g.id, params: g.id === 'dungeon' ? { seed: 1, open: true } : { seed: 1 }, position: [0, 0, 0] });
  try {
    await view.setDocumentAsync(doc, { budgetMs: 8 });
    const box = view.bounds();
    if (!box) return null;
    const c = box.getCenter(new THREE.Vector3()), radius = box.getSize(new THREE.Vector3()).length() / 2, dir = new THREE.Vector3(0.62, 0.55, 0.85).normalize();
    camera.position.copy(c).addScaledVector(dir, radius * 3); camera.lookAt(c); camera.updateMatrixWorld();
    // tight frame: projection of the box corners
    let half = 0.05;
    const inverse = camera.matrixWorld.clone().invert(), p = new THREE.Vector3(); let ox = 0, oy = 0; const xs: number[] = [], ys: number[] = [];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) { p.set(x, y, z).applyMatrix4(inverse); xs.push(p.x); ys.push(p.y); }
    ox = (Math.min(...xs) + Math.max(...xs)) / 2; oy = (Math.min(...ys) + Math.max(...ys)) / 2;
    half = Math.max(half, (Math.max(...xs) - Math.min(...xs)) / 2, (Math.max(...ys) - Math.min(...ys)) / 2) * 1.08;
    Object.assign(camera, { left: ox - half, right: ox + half, top: oy + half, bottom: oy - half, near: 0.01, far: radius * 6 }); camera.updateProjectionMatrix();
    scene.add(view.group); withDrySurfaces(() => r.render(scene, camera));
    return r.domElement.toDataURL('image/webp', 0.85);
  } finally { view.dispose(); }
}
async function work(): Promise<void> {
  if (busy) return;
  busy = true;
  for (let job = queue.shift(); job; job = queue.shift()) {
    if (!job.el.isConnected) continue;
    let url = done.get(job.g.id);
    if (url === undefined) { try { url = (await render(job.g)) ?? ''; } catch { url = ''; } done.set(job.g.id, url); }
    if (url) show(job.el, url);
    await new Promise((r) => setTimeout(r, 4));
  }
  busy = false;
}
const show = (el: HTMLElement, url: string): void => { const img = new Image(); img.src = url; img.alt = ''; el.replaceChildren(img); };
const jobs = new WeakMap<Element, GeneratorDefinition>();
const observer = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { observer.unobserve(e.target); const g = jobs.get(e.target); if (g) queue.push({ g, el: e.target as HTMLElement }); }
  void work();
}, { rootMargin: '120px' });
/** Fills the element with a picture of the generator; heavy ones keep the emoji already in it. */
export function thumbnail(g: GeneratorDefinition, el: HTMLElement): void {
  const url = done.get(g.id);
  if (url) { show(el, url); return; }
  if (url === '' || HEAVY.has(g.category)) return;
  jobs.set(el, g); observer.observe(el);
}
