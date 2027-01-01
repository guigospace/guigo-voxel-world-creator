/**
 * The rift dungeon, lit like its concept art. Opens on the view of the painting; the buttons show other places and "Explorar a pé" walks.
 * `?seed=3` in the address changes the details. Movement, camera and input come from the walking-girl example.
 */
import { CollisionWorld, resolveScene } from 'guigo-voxel-world-creator';
import { createWorldViewAsync } from 'guigo-voxel-world-creator/render';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { FollowCamera } from '../../walking-girl/src/follow-camera.js';
import { createGirl } from '../../walking-girl/src/girl.js';
import { createInput } from '../../walking-girl/src/input.js';
import { Player } from '../../walking-girl/src/player.js';
import { bakeCavern, CavernLight, darkWater } from './light.js';
import { Post } from './post.js';
import { createDungeon, ground, START, VIEWS, type View } from './world.js';

const element = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = element<HTMLCanvasElement>('view'), loading = element('loading'), bar = element('bar'), walkButton = element('walk'), help = element('help');
const breathe = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, 0); });
const HELP = { look: 'Arraste para girar, roda para aproximar, botão direito para mover', walk: 'W A S D anda · Shift corre · Espaço pula · C agacha · Mouse olha · R volta ao mirante' };
const EXPLORER = { name: 'Exploradora', height: 'tall', hair: 'ponytail', hairColor: '5A3A22', eyeColor: '7A5230', expression: 'neutral', blush: false, outfit: 'hunter', top: 'mantle', topColor1: '5E5138', topColor2: '6B4A2E', bottom: 'pants', bottomColor1: '4A3B33', bottomColor2: '4A3B33', shoes: 'boots', shoeColor: '4A2E1A', gloves: 'bracers', headwear: 'none', accessories: ['schoolBackpack'], accessoryColor: '7A5230' };

async function start(): Promise<void> {
  const progress = (part: number): void => { bar.style.width = `${Math.round(part * 100)}%`; };
  await breathe();
  const doc = createDungeon(Number(new URLSearchParams(location.search).get('seed')) || 7), scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.45;
  const view = await createWorldViewAsync(doc, { chunks: 16, chunkReach: 75, onProgress: (p) => progress((p.done / p.total) * 0.65) });
  scene.add(view.group);
  for (const c of view.getObject('masmorra/cavern')?.children ?? []) if (c.userData.glass) c.visible = false;
  scene.add(darkWater());
  const solids = new CollisionWorld();
  for (const part of solids.add(resolveScene(doc).models)) { progress(0.65 + part * 0.15); await breathe(); }
  // nothing that casts a shadow moves, except the explorer, who is small
  renderer.shadowMap.needsUpdate = true;
  const volume = await bakeCavern(view.lights(), solids, (part) => progress(0.8 + part * 0.2)), light = new CavernLight(scene, volume);

  const girl = createGirl(EXPLORER), player = new Player(ground, solids, girl.height);
  const torch = new THREE.PointLight('#ffae62', 14, 13, 1.4);
  girl.group.visible = false; scene.add(girl.group, torch);
  volume.apply(scene);
  const toStart = (): void => { player.placeAt(START.x, START.z, START.heading); player.x = START.x; player.z = START.z; player.y = player.smoothY = START.y; follower.yaw = START.heading; };

  const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 260), orbit = new OrbitControls(camera, canvas);
  orbit.enableDamping = true; orbit.maxDistance = 70; orbit.minDistance = 2;
  const follower = new FollowCamera((x, y, z) => solids.contains(x, y, z));
  let walking = false, crouch = false, glide: { from: THREE.Vector3; target: THREE.Vector3; fov: number; view: View; t: number } | null = null;
  const buttons = VIEWS.map((v, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = v.name; b.onclick = () => { show(i); b.blur(); }; return b; });
  element('views').append(...buttons);
  const show = (i: number, jump = false): void => {
    setWalking(false);
    const v = VIEWS[i]!;
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    glide = { from: camera.position.clone(), target: orbit.target.clone(), fov: camera.fov, view: v, t: jump || matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0 };
  };
  const setWalking = (on: boolean): void => {
    if (on && !walking) buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    walking = on; orbit.enabled = !on; girl.group.visible = on; torch.visible = on; if (on) glide = null;
    if (!on && document.pointerLockElement) document.exitPointerLock();
    walkButton.setAttribute('aria-pressed', String(on)); help.textContent = on ? HELP.walk : HELP.look;
  };
  const input = createInput(canvas, (code) => {
    if (code === 'KeyP') setWalking(!walking);
    if (!walking) return;
    if (code === 'KeyR') toStart(); if (code === 'KeyC') crouch = !crouch; if (code === 'KeyE') girl.wave();
  });
  // the mouse is captured only while walking
  canvas.addEventListener('pointerdown', () => { if (!walking) setTimeout(() => { if (!walking && document.pointerLockElement) document.exitPointerLock(); }, 60); });
  walkButton.onclick = () => { setWalking(!walking); walkButton.blur(); };

  const post = new Post(renderer);
  let eye: THREE.Camera = camera;
  const resize = (): void => {
    renderer.setSize(innerWidth, innerHeight, false); post.setSize(canvas.width, canvas.height);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); follower.resize(innerWidth, innerHeight);
  };
  addEventListener('resize', resize); resize(); toStart(); show(0, true);

  const a = new THREE.Vector3(), b = new THREE.Vector3();
  const frame = (dt: number, time: number): void => {
    const look = input.takeLook(dt), jump = input.takeJump();
    if (walking) {
      follower.look(look.dx, look.dy, look.zoom);
      if (jump || input.run) crouch = false;
      const sin = Math.sin(follower.yaw), cos = Math.cos(follower.yaw);
      player.update(dt, { x: sin * input.forward - cos * input.right, z: cos * input.forward + sin * input.right, run: input.run, jump, crouch });
      girl.group.position.set(player.x, player.smoothY, player.z); girl.group.rotation.y = player.heading; girl.setMotion(player.motion, player.speed); girl.update(dt);
      follower.update(dt, player.x, player.smoothY + player.tall * 0.8, player.z, player.heading, player.speed > 0.3 && !input.mouseLook);
      girl.group.visible = !follower.close;
      torch.position.set(player.x + Math.sin(player.heading) * 0.6, player.smoothY + 2, player.z + Math.cos(player.heading) * 0.6);
      eye = follower.camera;
    } else {
      if (glide) {
        glide.t = Math.min(1, glide.t + dt / 2.2);
        const k = glide.t * glide.t * (3 - 2 * glide.t);
        camera.position.lerpVectors(glide.from, a.set(...glide.view.from), k); orbit.target.lerpVectors(glide.target, b.set(...glide.view.to), k);
        // narrow screens need a wider angle to show the same
        const wide = camera.aspect < 1.75 ? Math.min(88, glide.view.fov * (1.75 / camera.aspect) ** 0.6) : glide.view.fov;
        camera.fov = glide.fov + (wide - glide.fov) * k; camera.updateProjectionMatrix();
        if (glide.t === 1) glide = null;
      }
      orbit.update(); eye = camera;
    }
    light.update(time, eye);
    view.update(eye, time);
    post.render(scene, eye);
  };
  let last = performance.now();
  // slower computers get fewer pixels
  let slow = 0, frames = 0, ratio = renderer.getPixelRatio();
  const adapt = (ms: number): void => {
    if (ms > 250) return;
    slow += ms;
    if (++frames < 45) return;
    const mean = slow / frames; slow = frames = 0;
    if (mean > 20 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.84); renderer.setPixelRatio(ratio); resize(); }
  };
  renderer.setAnimationLoop((now) => { adapt(now - last); frame(Math.min(0.05, Math.max(0, now - last) / 1000), now / 1000); last = now; });
  loading.remove();
  // handle for tests and curious people
  Object.assign(window, { rift: { volume, player, view, renderer, scene, camera, orbit, follower, solids, frame, show, setWalking } });
}
start().catch((error: unknown) => {
  console.error(error);
  loading.textContent = `A masmorra não abriu: ${(error as Error).message}. Verifique se o navegador tem WebGL 2 ativo.`;
});
