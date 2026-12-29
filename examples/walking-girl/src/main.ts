/**
 * A girl walking through a generated world. Reading order: world.ts (the place), girl.ts (the character),
 * player.ts (movement), weather-bar.ts (buttons of the weather), this file (puts everything together). `?seed=12` in the address opens another world, `?terreno=montanhas` a mountain range.
 */
import { CollisionWorld, createTerrain, isUnderground, resolveScene } from 'guigo-voxel-world-creator';
import * as THREE from 'three';
import { createAtmosphere, createWorldViewAsync } from 'guigo-voxel-world-creator/render';
import { FollowCamera } from './follow-camera.js';
import { createGirl } from './girl.js';
import { createInput } from './input.js';
import { Player } from './player.js';
import { Stroll } from './stroll.js';
import { createWeatherBar } from './weather-bar.js';
import { caveMouths, createValley, longestRoad } from './world.js';

const element = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = element<HTMLCanvasElement>('view'), loading = element('loading'), bar = element('bar'), strollButton = element<HTMLButtonElement>('stroll');
const breathe = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, 0); });

async function start(): Promise<void> {
  const progress = (part: number): void => { bar.style.width = `${Math.round(part * 100)}%`; };
  await breathe();

  // the world: a small document, its drawing and what is solid in it
  const query = new URLSearchParams(location.search), doc = createValley(Number(query.get('seed')) || 7, query.get('terreno') === 'montanhas'), resolved = resolveScene(doc);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }), scene = new THREE.Scene();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  // seen from the ground most models are far away: simplify them sooner, buildings included
  const view = await createWorldViewAsync(doc, { wind: 0.012, tint: 0.08, detail: 0.4, instanceFrom: 1, onProgress: (p) => progress((p.done / p.total) * 0.7) });
  scene.add(view.group);
  const solids = new CollisionWorld();
  for (const part of solids.add(resolved.models)) { progress(0.7 + part * 0.3); await breathe(); }

  // the girl, at the start of the longest road
  const terrain = createTerrain(resolved.terrain!.spec), road = longestRoad(doc), girl = createGirl();
  const player = new Player(terrain, solids, girl.height), stroll = new Stroll(road), [from, to] = [road[0]!, road[1]!];
  player.placeAt(from[0], from[1], Math.atan2(to[0] - from[0], to[1] - from[1]));
  scene.add(girl.group);

  // sky, sun, fog and weather; rain and snow stop at the highest thing over each point
  const air = createAtmosphere(scene, {
    ...doc.weather, renderer, lamps: () => view.lights(), underground: (x, y, z) => isUnderground(terrain, x, y, z),
    cover: (x, z) => Math.max(terrain.height(x, z), solids.support(x, z, 0.1, Infinity)),
  }), weatherBar = createWeatherBar(element('weather'), air);

  const follower = new FollowCamera((x, y, z) => terrain.isSolid(x, y - 0.15, z) || terrain.isSolid(x, y + 0.15, z) || solids.contains(x, y, z));
  // starts by showing her face, then swings around
  follower.yaw = player.heading + 2.3;
  let crouch = false, eyes = girl.height * 0.8;
  const crouchButton = element<HTMLButtonElement>('crouch'), setCrouch = (on: boolean): void => { crouch = on; crouchButton.setAttribute('aria-pressed', String(on)); };
  crouchButton.onclick = () => { setCrouch(!crouch); crouchButton.blur(); };
  let strolling = true, wavePending = false;
  const setStroll = (on: boolean): void => {
    if (on && !strolling) stroll.resume(player.x, player.z);
    strolling = on; strollButton.setAttribute('aria-pressed', String(on));
  };
  const input = createInput(canvas, (code) => { if (code === 'KeyE') girl.wave(); if (code === 'KeyP') setStroll(!strolling); if (code === 'KeyC') setCrouch(!crouch); weatherBar.key(code); });
  strollButton.onclick = () => { setStroll(!strolling); strollButton.blur(); };
  element('wave').onclick = (e) => { setStroll(false); wavePending = true; (e.currentTarget as HTMLElement).blur(); };

  // each click goes to the next cave
  const mouths = caveMouths(doc), caveButton = element<HTMLButtonElement>('cave');
  let nextCave = 0;
  caveButton.hidden = !mouths.length;
  caveButton.onclick = () => {
    const m = mouths[nextCave++ % mouths.length]!;
    setStroll(false); player.placeAt(m.x, m.z, m.heading); follower.yaw = m.heading; caveButton.blur();
  };

  const resize = (): void => { renderer.setSize(innerWidth, innerHeight, false); follower.resize(innerWidth, innerHeight); };
  addEventListener('resize', resize); resize();

  const frame = (dt: number, time: number): void => {
    const look = input.takeLook(dt), { right, forward } = input;
    let jump = input.takeJump();
    follower.look(look.dx, look.dy, look.zoom);
    if (right || forward || jump || crouch) setStroll(false);
    // jumping or running stands her up
    if (crouch && (jump || input.run)) setCrouch(false);
    const sin = Math.sin(follower.yaw), cos = Math.cos(follower.yaw);
    // screen directions to world directions
    let x = sin * forward - cos * right, z = cos * forward + sin * right;
    if (strolling) { const s = stroll.steer(player.x, player.z, dt); x = s.x; z = s.z; jump = s.jump; }
    player.update(dt, { x, z, run: input.run && !strolling, jump, crouch });
    eyes += (player.tall * 0.8 - eyes) * (1 - Math.exp(-dt * 8));

    girl.group.position.set(player.x, player.smoothY, player.z);
    girl.group.rotation.y = player.heading;
    girl.setMotion(player.motion, player.speed);
    if (wavePending && player.motion === 'Idle') { girl.wave(); wavePending = false; }
    girl.update(dt);
    // with the mouse in charge the camera only turns by itself during a stroll
    follower.update(dt, player.x, player.smoothY + eyes, player.z, player.heading, player.speed > 0.3 && (strolling || !input.mouseLook));
    girl.group.visible = !follower.close;
    air.update(dt, follower.camera, girl.group.position); weatherBar.refresh();
    view.setWind(air.wind);
    view.update(follower.camera, time);
    renderer.render(scene, follower.camera);
  };
  let last = performance.now();
  renderer.setAnimationLoop((now) => { frame(Math.min(0.05, Math.max(0, now - last) / 1000), now / 1000); last = now; });
  loading.remove();
  // handle for tests and curious people
  Object.assign(window, { example: { player, girl, view, renderer, follower, terrain, solids, air, frame, mouths } });
}
start().catch((error: unknown) => {
  console.error(error);
  loading.textContent = `O exemplo não abriu: ${(error as Error).message}. Verifique se o navegador tem WebGL 2 ativo.`;
});
