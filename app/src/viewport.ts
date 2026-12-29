/** Main 3D view: camera, picking, selection box and gizmo. Knows nothing about panels. */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { WorldView, type BuildProgress, type PickResult } from '../../src/render/index.js';
import type { WeatherSpec, WorldDocument } from '../../src/index.js';
import { createStage, type Stage } from './stage.js';

export interface GizmoTarget { path: string; position: [number, number, number]; rotation: number }
export interface GizmoResult { position: THREE.Vector3; rotation: number }
export interface PointerHooks {
  /** Click without dragging. */
  click(hit: PickResult | null, e: PointerEvent): void;
  /** Return true to take over the left button (brush). */
  strokeStart(hit: PickResult | null): boolean;
  strokeMove(hit: PickResult | null, drawing: boolean): void;
  strokeEnd(): void;
}
const LIFT_LIMIT = 150;

export class Viewport {
  readonly canvas = document.createElement('canvas');
  readonly camera = new THREE.PerspectiveCamera(45, 1, 0.05, 4000);
  readonly orbit: OrbitControls;
  readonly overlay = new THREE.Group();
  view: WorldView;
  onProgress: (p: BuildProgress | null) => void = () => {};
  onGizmo: (path: string, r: GizmoResult) => void = () => {};
  hooks: PointerHooks | null = null;
  private readonly stage: Stage;
  private readonly gizmo: TransformControls;
  private readonly proxy = new THREE.Object3D();
  private readonly box = new THREE.Box3Helper(new THREE.Box3(), 0x9cf070);
  private readonly cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6);
  private target: GizmoTarget | null = null;
  private lifted: { path: string; mesh: THREE.Mesh }[] = [];
  private readonly clock = new THREE.Timer();
  constructor(host: HTMLElement) {
    this.canvas.tabIndex = 0; this.canvas.setAttribute('aria-label', 'Vista 3D'); host.prepend(this.canvas);
    this.stage = createStage(this.canvas); this.setHour(10);
    this.view = this.newView(false);
    this.orbit = new OrbitControls(this.camera, this.canvas);
    Object.assign(this.orbit, { enableDamping: true, dampingFactor: 0.12, maxPolarAngle: Math.PI * 0.495, minDistance: 0.6, maxDistance: 1500, zoomToCursor: true });
    this.camera.position.set(18, 14, 24);
    this.gizmo = new TransformControls(this.camera, this.canvas);
    this.gizmo.setTranslationSnap(0.25); this.gizmo.setRotationSnap(Math.PI / 12); this.gizmo.setSize(0.85);
    this.proxy.rotation.order = 'YXZ';
    this.gizmo.addEventListener('dragging-changed', (e) => { this.orbit.enabled = !e.value; if (e.value) this.lift(); else this.drop(); });
    (this.box.material as THREE.LineBasicMaterial).depthTest = false; this.box.renderOrder = 5; this.box.visible = false;
    this.stage.scene.add(this.proxy, this.gizmo.getHelper(), this.box, this.overlay);
    this.setGizmoMode('translate');
    this.bindPointer();
    new ResizeObserver(() => this.resize(host)).observe(host); this.resize(host);
    this.stage.renderer.setAnimationLoop(() => this.frame());
  }
  get renderInfo(): THREE.WebGLInfo['render'] { return this.stage.renderer.info.render; }

  /** Shows a document; `fresh` starts from an empty view (another document, not an edit). */
  async show(doc: WorldDocument, o: { stage?: boolean; fresh?: boolean } = {}): Promise<boolean> {
    if (o.fresh) { this.setTarget(null); this.view.dispose(); this.view = this.newView(o.stage ?? false); }
    const view = this.view;
    const finished = await view.setDocumentAsync(doc, { onProgress: (p) => { if (view === this.view) this.onProgress(p); } });
    if (finished && view === this.view) { this.onProgress(null); this.refreshBox(); }
    return finished && view === this.view;
  }
  private newView(stage: boolean): WorldView { const v = new WorldView({ stage, wind: 0.008, tint: 0.05 }); this.stage.scene.add(v.group); return v; }

  setTarget(t: GizmoTarget | null): void {
    this.target = t;
    if (!t) { this.gizmo.detach(); this.box.visible = false; return; }
    this.proxy.position.set(...t.position); this.proxy.rotation.set(0, (t.rotation * Math.PI) / 180, 0);
    this.gizmo.attach(this.proxy); this.refreshBox();
  }
  setGizmoMode(mode: 'translate' | 'rotate'): void { this.gizmo.setMode(mode); this.gizmo.showX = this.gizmo.showZ = mode === 'translate'; }
  private refreshBox(): void {
    const b = this.target ? this.view.bounds(this.target.path) : null;
    this.box.visible = !!b; if (b) this.box.box.copy(b.expandByScalar(0.04));
  }
  /** While dragging, the selected models follow the gizmo as separate meshes. */
  private lift(): void {
    if (!this.target) return;
    const root = this.target.path, paths = this.view.paths().filter((p) => p === root || p.startsWith(`${root}/`));
    this.proxy.updateMatrixWorld();
    if (paths.length <= LIFT_LIMIT) for (const path of paths) { const mesh = this.view.extract(path); if (mesh) { this.view.group.add(mesh); this.proxy.attach(mesh); this.lifted.push({ path, mesh }); } }
    this.box.visible = paths.length > LIFT_LIMIT;
  }
  private drop(): void {
    for (const { path, mesh } of this.lifted) { mesh.removeFromParent(); this.view.setVisible(path, true); }
    this.lifted = [];
    if (this.target) this.onGizmo(this.target.path, { position: this.proxy.position.clone(), rotation: (this.proxy.rotation.y * 180) / Math.PI });
  }

  frameBox(b: THREE.Box3 | null, keepAngle = true): void {
    if (!b || b.isEmpty()) return;
    const c = b.getCenter(new THREE.Vector3()), r = Math.max(0.4, b.getSize(new THREE.Vector3()).length() / 2), dir = keepAngle ? this.camera.position.clone().sub(this.orbit.target).normalize() : new THREE.Vector3(0.55, 0.5, 0.75).normalize();
    this.orbit.target.copy(c); this.camera.position.copy(c).addScaledVector(dir, (r / Math.sin((this.camera.fov * Math.PI) / 360)) * 1.02 / Math.min(1, this.camera.aspect));
  }
  /** New empty box, so other files do not import three. */
  overlayBox(): THREE.Box3 { return new THREE.Box3(); }
  setHour(h: number): void { this.stage.setHour(h); }
  setWeather(w: WeatherSpec): void { this.stage.setWeather(w); }
  /** Hides everything above this height (null = nothing). */
  setCut(y: number | null): void { this.cut.constant = y ?? 1e6; this.stage.renderer.clippingPlanes = y === null ? [] : [this.cut]; }
  screenshot(): Promise<Blob | null> {
    const helper = this.gizmo.getHelper(), was = [this.box.visible, helper.visible, this.overlay.visible];
    this.box.visible = helper.visible = this.overlay.visible = false;
    this.stage.renderer.render(this.stage.scene, this.camera);
    const p = new Promise<Blob | null>((resolve) => this.canvas.toBlob(resolve, 'image/png'));
    [this.box.visible, helper.visible, this.overlay.visible] = was as [boolean, boolean, boolean];
    return p;
  }

  private ray(e: PointerEvent): THREE.Raycaster {
    const r = this.canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
    // nothing above the cut can be clicked
    const { origin, direction } = ray.ray, y = this.cut.constant;
    if (origin.y > y && direction.y < 0) origin.addScaledVector(direction, (y - origin.y) / direction.y);
    return ray;
  }
  pickAt(e: PointerEvent, water = true): PickResult | null { return this.view.pick(this.ray(e), { water }); }
  private bindPointer(): void {
    let down: { x: number; y: number } | null = null, drawing = false;
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      c.focus();
      if (e.button !== 0 || this.gizmo.dragging || this.gizmo.axis) return;
      down = { x: e.clientX, y: e.clientY };
      if (this.hooks?.strokeStart(this.pickAt(e, false))) { drawing = true; this.orbit.enabled = false; c.setPointerCapture(e.pointerId); }
    }, { capture: true });
    c.addEventListener('pointermove', (e) => { if (this.hooks && (drawing || !e.buttons)) this.hooks.strokeMove(drawing || this.overlay.children.length ? this.pickAt(e, false) : null, drawing); });
    c.addEventListener('pointerup', (e) => {
      if (drawing) { drawing = false; down = null; this.orbit.enabled = true; this.hooks?.strokeEnd(); return; }
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) this.hooks?.click(this.pickAt(e), e);
      down = null;
    });
    c.addEventListener('pointercancel', () => { if (drawing) this.hooks?.strokeEnd(); drawing = false; down = null; this.orbit.enabled = true; });
  }
  private resize(host: HTMLElement): void {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    this.stage.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  private frame(): void {
    this.clock.update();
    this.orbit.update();
    const d = this.camera.position.distanceTo(this.orbit.target);
    const near = Math.min(0.5, Math.max(0.02, d * 0.01));
    if (Math.abs(near - this.camera.near) > near * 0.2) { this.camera.near = near; this.camera.updateProjectionMatrix(); }
    this.stage.follow(Math.min(0.1, this.clock.getDelta()), this.orbit.target, d, this.camera); this.view.setWind(this.stage.wind);
    this.view.update(this.camera, this.clock.getElapsed());
    this.stage.renderer.render(this.stage.scene, this.camera);
  }
}
