/**
 * Historic centre of Florianópolis by the sea, with the Hercílio Luz bridge in the background. The buttons show places and hours;
 * "Explorar a pé" walks. `?seed=3` in the address changes houses, trees and people. Movement, camera and input come from the walking-girl example.
 */
import { CollisionWorld, createTerrain, resolveScene } from 'guigo-voxel-world-creator';
import { createAtmosphere, createWorldViewAsync } from 'guigo-voxel-world-creator/render';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { FollowCamera } from '../../walking-girl/src/follow-camera.js';
import { createGirl } from '../../walking-girl/src/girl.js';
import { createInput } from '../../walking-girl/src/input.js';
import { Player } from '../../walking-girl/src/player.js';
import { createCity, HOURS, START, VIEWS, type View } from './world.js';

const element = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = element<HTMLCanvasElement>('view'), loading = element('loading'), bar = element('bar'), walkButton = element('walk'), help = element('help');
const breathe = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, 0); });
const HELP = { look: 'Arraste para girar, roda para aproximar, botão direito para mover', walk: 'W A S D anda · Shift corre · Espaço pula · Mouse olha · R volta à praça' };
/** Metres around her with shadows while walking, and how far anything can be seen. */
const NEAR_SHADOWS = 48, FAR = 2600;

async function start(): Promise<void> {
  const progress = (part: number): void => { bar.style.width = `${Math.round(part * 100)}%`; };
  await breathe();
  const doc = createCity(Number(new URLSearchParams(location.search).get('seed')) || 7), scene = new THREE.Scene(), resolved = resolveScene(doc);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false;
  const view = await createWorldViewAsync(doc, { chunks: 16, chunkReach: 620, instanceFrom: 2, detail: 0.55, wind: 0.01, onProgress: (p) => progress((p.done / p.total) * 0.75) });
  scene.add(view.group);
  const solids = new CollisionWorld(), town = resolved.models.filter((m) => m.path.startsWith('centro'));
  for (const part of solids.add(town)) { progress(0.75 + part * 0.25); await breathe(); }

  const terrain = createTerrain(resolved.terrain!.spec), girl = createGirl(), player = new Player(terrain, solids, girl.height);
  girl.group.visible = false; scene.add(girl.group);
  const air = createAtmosphere(scene, { kind: 'sunny', hour: HOURS[0]!.hour, sight: 5, sunset: -1, shadowReach: NEAR_SHADOWS, shadowMapSize: 4096, lamps: () => view.lights(), lampCount: 4 });
  const toStart = (): void => { player.placeAt(START.x, START.z, START.heading); follower.yaw = START.heading; };

  const camera = new THREE.PerspectiveCamera(55, 1, 0.5, FAR), orbit = new OrbitControls(camera, canvas);
  orbit.enableDamping = true; orbit.maxDistance = 420; orbit.minDistance = 3; orbit.maxPolarAngle = Math.PI * 0.56;
  const follower = new FollowCamera((x, y, z) => terrain.isSolid(x, y - 0.15, z) || solids.contains(x, y, z));
  follower.camera.far = FAR; follower.camera.near = 0.2;
  let walking = false, reach = 100, glide: { from: THREE.Vector3; target: THREE.Vector3; fov: number; view: View; t: number } | null = null;
  const group = (id: string, names: string[], click: (i: number) => void): ((on: number) => void) => {
    const buttons = names.map((name, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.onclick = () => { click(i); b.blur(); }; return b; });
    element(id).append(...buttons);
    return (on) => buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === on)));
  };
  const show = (i: number, jump = false): void => {
    setWalking(false); pressView(i);
    const v = VIEWS[i]!; reach = v.reach;
    glide = { from: camera.position.clone(), target: orbit.target.clone(), fov: camera.fov, view: v, t: jump || matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0 };
  };
  const setHour = (i: number, jump = false): void => { pressHour(i); air.setHour(HOURS[i]!.hour, !jump); document.body.classList.toggle('dark', i === 2); };
  const pressView = group('views', VIEWS.map((v) => v.name), (i) => show(i)), pressHour = group('hours', HOURS.map((h) => h.name), (i) => setHour(i));
  const setWalking = (on: boolean): void => {
    if (on && !walking) pressView(-1);
    walking = on; orbit.enabled = !on; girl.group.visible = on; if (on) glide = null;
    if (!on && document.pointerLockElement) document.exitPointerLock();
    walkButton.setAttribute('aria-pressed', String(on)); help.textContent = on ? HELP.walk : HELP.look;
  };
  const input = createInput(canvas, (code) => {
    if (code === 'KeyP') setWalking(!walking);
    if (!walking) return;
    if (code === 'KeyR') toStart(); if (code === 'KeyE') girl.wave();
  });
  // the mouse is captured only while walking
  canvas.addEventListener('pointerdown', () => { if (!walking) setTimeout(() => { if (!walking && document.pointerLockElement) document.exitPointerLock(); }, 60); });
  walkButton.onclick = () => { setWalking(!walking); walkButton.blur(); };
  const resize = (): void => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); follower.resize(innerWidth, innerHeight); };
  addEventListener('resize', resize); resize(); toStart(); show(0, true); setHour(0, true);

  const a = new THREE.Vector3(), b = new THREE.Vector3(), lit = new THREE.Vector3(Infinity, 0, 0);
  let eye: THREE.PerspectiveCamera = camera, shade = '', count = 0;
  const frame = (dt: number, time: number): void => {
    const look = input.takeLook(dt), jump = input.takeJump();
    if (walking) {
      follower.look(look.dx, look.dy, look.zoom);
      const sin = Math.sin(follower.yaw), cos = Math.cos(follower.yaw);
      player.update(dt, { x: sin * input.forward - cos * input.right, z: cos * input.forward + sin * input.right, run: input.run, jump });
      girl.group.position.set(player.x, player.smoothY, player.z); girl.group.rotation.y = player.heading; girl.setMotion(player.motion, player.speed); girl.update(dt);
      follower.update(dt, player.x, player.smoothY + player.tall * 0.8, player.z, player.heading, player.speed > 0.3 && !input.mouseLook);
      girl.group.visible = !follower.close; eye = follower.camera;
    } else {
      if (glide) {
        glide.t = Math.min(1, glide.t + dt / 2.4);
        const k = glide.t * glide.t * (3 - 2 * glide.t);
        camera.position.lerpVectors(glide.from, a.set(...glide.view.from), k); orbit.target.lerpVectors(glide.target, b.set(...glide.view.to), k);
        // narrow screens need a wider angle to show the same
        const wide = camera.aspect < 1.75 ? Math.min(88, glide.view.fov * (1.75 / camera.aspect) ** 0.6) : glide.view.fov;
        camera.fov = glide.fov + (wide - glide.fov) * k; camera.updateProjectionMatrix();
        if (glide.t === 1) glide = null;
      }
      orbit.update(); eye = camera;
    }
    // while nothing moves the shadows are drawn once; walking, they follow her
    const want = walking ? girl.group.position : orbit.target, around = walking ? NEAR_SHADOWS : reach;
    if (lit.distanceTo(want) > (walking ? 0 : around * 0.2)) lit.copy(want);
    air.setShadowReach(around); air.update(dt, eye, lit); view.setWind(air.wind);
    const key = `${around}/${air.hour.toFixed(2)}/${lit.x.toFixed(1)}/${lit.z.toFixed(1)}`;
    if (walking ? count++ % 2 === 0 : key !== shade) { renderer.shadowMap.needsUpdate = true; shade = key; }
    view.update(eye, time);
    renderer.render(scene, eye);
  };
  let last = performance.now(), slow = 0, frames = 0, ratio = renderer.getPixelRatio();
  // slower computers get fewer pixels
  const adapt = (ms: number): void => {
    if (ms > 250) return;
    slow += ms;
    if (++frames < 45) return;
    const mean = slow / frames; slow = frames = 0;
    if (mean > 21 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.84); renderer.setPixelRatio(ratio); resize(); }
  };
  renderer.setAnimationLoop((now) => { adapt(now - last); frame(Math.min(0.05, Math.max(0, now - last) / 1000), now / 1000); last = now; });
  loading.remove();
  // handle for tests and curious people
  Object.assign(window, { floripa: { player, view, renderer, scene, camera, orbit, follower, solids, terrain, air, frame, show, setHour, setWalking } });
}
start().catch((error: unknown) => {
  console.error(error);
  loading.textContent = `A cidade não abriu: ${(error as Error).message}. Verifique se o navegador tem WebGL 2 ativo.`;
});
