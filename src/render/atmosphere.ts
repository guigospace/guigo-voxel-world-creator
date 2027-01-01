import { Color, DirectionalLight, Fog, Group, HemisphereLight, PointLight, Vector3, type Camera, type Scene, type WebGLRenderer } from 'three';
import type { WeatherKind, WeatherSpec } from '../core/types.js';
import { normalizeWeather, weatherLook, type WeatherLook } from '../world/weather.js';
import { Falling } from './falling.js';
import { Lightning } from './lightning.js';
import { SkyDome } from './sky-dome.js';
import { CoverMap, surface } from './surface.js';

/** Place of a light, with its colour when it is not fire. */
export type Lamp = Vector3 & { color?: string };
export interface AtmosphereOptions extends WeatherSpec {
  /** Turns shadows on and renews them every `shadowEvery` frames. Without it, shadows are yours to manage. */
  renderer?: WebGLRenderer;
  /** Default true; false = the sky changes but nothing fades with the distance (maps seen from above). */
  fog?: boolean;
  /** Multiplies the distance at which fog hides things (default 1): 4 = clear air for a skyline a kilometre away. */
  sight?: number;
  /** Side where the sun goes down: 1 = +X (default), -1 = -X. */
  sunset?: 1 | -1;
  /** Metres around the target with shadows (default 32), pixels of the shadow map (default 2048) and frames between renewals (default 2). */
  shadowReach?: number; shadowMapSize?: number; shadowEvery?: number;
  /** Height of the highest thing over a point (ground, roof): rain and snow stop there. Default: they fall everywhere. */
  cover?: (x: number, z: number) => number;
  /** True when `target` is in a room under the ground (cave, cellar, dungeon): no sun, dim light and the nearest torches shine. */
  underground?: (x: number, y: number, z: number) => boolean;
  /** Places that shine at night, for example `() => view.lights()`. The nearest ones get a real light. */
  lamps?: () => readonly Lamp[];
  /** Real lights for them (default 3; 0 = none). */
  lampCount?: number;
  /** Lightning struck at this distance in metres: play the thunder `distance / 340` seconds later. */
  onLightning?: (distance: number) => void;
}
type Stops = readonly (readonly [hour: number, color: string])[];
const TOP: Stops = [[0, '#080d22'], [4.5, '#101a3c'], [6, '#4a6da6'], [8, '#5aa7e6'], [16, '#5aa7e6'], [18, '#5670ad'], [19.5, '#141d42'], [24, '#080d22']];
const LOW: Stops = [[0, '#121a38'], [4.5, '#25305a'], [6, '#f3b48a'], [8, '#d7ecf5'], [16, '#d7ecf5'], [18, '#f4a56c'], [19.5, '#2a3160'], [24, '#121a38']];
const SUN: Stops = [[0, '#86a2ea'], [5.4, '#86a2ea'], [6, '#ff9c5e'], [8.5, '#fff0d6'], [15.5, '#fff0d6'], [18, '#ff9350'], [18.6, '#86a2ea'], [24, '#86a2ea']];
const CLOUD: Stops = [[0, '#27304f'], [4.5, '#39436b'], [6, '#ffd2b0'], [8, '#ffffff'], [16, '#ffffff'], [18, '#ffc295'], [19.5, '#3c456c'], [24, '#27304f']];
const parsed = new Map<Stops, [number, Color][]>();
function at(stops: Stops, h: number, out: Color): Color {
  let list = parsed.get(stops);
  if (!list) parsed.set(stops, list = stops.map(([t, c]) => [t, new Color(c)]));
  let i = 0; while (i < list.length - 2 && h > list[i + 1]![0]) i++;
  const [a, ca] = list[i]!, [b, cb] = list[i + 1]!;
  return out.copy(ca).lerp(cb, Math.min(1, Math.max(0, (h - a) / (b - a))));
}
const GREY = new Color('#aab4bd'), DUST = new Color('#d8a45c'), WHITE = new Color('#ffffff'), EARTH = new Color('#c9ae98'), NIGHT_EARTH = new Color('#30344a');
const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Sky, sun, moon, fog and weather of a scene.
 *
 *   const air = createAtmosphere(scene, { ...doc.weather, renderer, lamps: () => view.lights(), cover: (x, z) => view.heightAt(x, z) });
 *   // every frame, before drawing:
 *   air.update(dt, camera, player.position); view.setWind(air.wind); view.update(camera, time);
 *   air.setWeather('storm'); air.setHour(21);
 *
 * Snow, wetness and sand on the ground are shared by everything the package draws in the page.
 */
export class Atmosphere {
  readonly group = new Group();
  readonly sun = new DirectionalLight('#ffffff', 1);
  readonly ambient = new HemisphereLight('#ffffff', '#ffffff', 1);
  readonly fog = new Fog('#d7ecf5', 70, 400);
  /** Seconds that a day lasts; 0 = the hour stands still. */
  dayLength: number;
  private kindNow: WeatherKind;
  private hourNow: number;
  private hourGoal: number | null = null;
  private goal: WeatherLook;
  private readonly look: WeatherLook;
  private speed = 0.75;
  private frame = 0;
  private lampClock = 0;
  /** 0 in the open, 1 under the ground. */
  private buried = 0;
  private readonly dome = new SkyDome();
  private readonly falling = new Falling();
  private readonly lightning = new Lightning();
  private readonly cover: CoverMap | null;
  private readonly lamps: PointLight[];
  private readonly direction = new Vector3(0, 1, 0);
  constructor(private readonly scene: Scene, private readonly options: AtmosphereOptions = {}) {
    const w = normalizeWeather(options), reach = options.shadowReach ?? 32, c = this.sun.shadow.camera, size = options.shadowMapSize ?? 2048;
    this.kindNow = w.kind; this.hourNow = w.hour; this.dayLength = w.dayLength; this.goal = weatherLook(w.kind, w.intensity); this.look = { ...this.goal };
    this.group.name = 'atmosphere';
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(size, size); this.sun.shadow.normalBias = 0.05; this.sun.shadow.bias = -0.0004;
    c.left = c.bottom = -reach; c.right = c.top = reach; c.near = 1; c.far = 200;
    this.lamps = Array.from({ length: options.lampCount ?? (options.lamps ? 3 : 0) }, () => new PointLight('#ffb765', 0, 11, 1.6));
    this.cover = options.cover ? new CoverMap(options.cover) : null;
    this.group.add(this.sun, this.sun.target, this.ambient, this.dome.mesh, this.falling.mesh, this.lightning.group, ...this.lamps);
    if (options.renderer) { options.renderer.shadowMap.enabled = true; options.renderer.shadowMap.autoUpdate = false; }
    scene.add(this.group); if (options.fog !== false) scene.fog = this.fog;
    this.paint(new Vector3());
  }
  get weather(): WeatherKind { return this.kindNow; }
  /** 0 to 24. */
  get hour(): number { return this.hourNow; }
  /** Strength of the wind now, for `view.setWind`. */
  get wind(): number { return this.look.wind; }
  /** 0 at noon, 1 at night. */
  get darkness(): number { return 1 - smooth(5.3, 7, this.hourNow) * (1 - smooth(17.3, 19, this.hourNow)); }

  /** Changes the weather little by little; `seconds: 0` = at once. Snow, water and sand on the ground take about three times as long. */
  setWeather(kind: WeatherKind, o: { intensity?: number; seconds?: number } = {}): void {
    const w = normalizeWeather({ kind, ...(o.intensity === undefined ? {} : { intensity: o.intensity }) }), seconds = o.seconds ?? 4;
    this.kindNow = w.kind; this.goal = weatherLook(w.kind, w.intensity); this.speed = 3 / (seconds > 0 ? seconds : 4);
    if (seconds <= 0) { Object.assign(this.look, this.goal); surface.uWeather.value.set(this.goal.cover, this.goal.wet, this.goal.drift); }
  }
  /** `glide`: moves there in about two seconds, always forwards. */
  setHour(hour: number, glide = false): void { const { hour: h } = normalizeWeather({ hour }); if (glide) this.hourGoal = h; else { this.hourNow = h; this.hourGoal = null; } }
  /** Changes the area with shadows, in metres around the target. */
  setShadowReach(reach: number): void {
    const c = this.sun.shadow.camera;
    if (c.right === reach) return;
    c.left = c.bottom = -reach; c.right = c.top = reach; c.near = Math.min(1, reach / 20); c.far = Math.max(200, reach * 5.5); c.updateProjectionMatrix();
  }
  /** A flash right now. */
  strike(): void { const distance = this.lightning.strike(this.eye); this.options.onLightning?.(distance); }

  /** Call every frame, before drawing. `target` = what the shadows follow (default the camera). */
  update(dt: number, camera: Camera, target?: { x: number; y: number; z: number }): void {
    const { look, goal, options } = this, eye = camera.getWorldPosition(this.eye), k = 1 - Math.exp(-dt * this.speed), at0 = target ?? eye;
    for (const key of Object.keys(look) as (keyof WeatherLook)[]) look[key] += (goal[key] - look[key]) * k;
    if (this.hourGoal !== null) {
      const left = (this.hourGoal - this.hourNow + 24) % 24;
      if (left < 0.02 || left > 23.98) { this.hourNow = this.hourGoal; this.hourGoal = null; } else this.hourNow = (this.hourNow + Math.min(left, Math.max(0.6, left * 2.2) * dt)) % 24;
    } else if (this.dayLength > 0) this.hourNow = (this.hourNow + (dt * 24) / this.dayLength) % 24;
    // what lies on the ground comes and goes slowly
    const s = surface.uWeather.value, pace = (dt * this.speed) / 0.75, creep = (now: number, to: number, up: number, down: number): number => now + Math.sign(to - now) * Math.min(Math.abs(to - now), pace / (to > now ? up : down));
    s.set(creep(s.x, goal.cover, 14, 9), creep(s.y, goal.wet, 5, 12), creep(s.z, goal.drift, 12, 8));
    this.cover?.update(eye.x, eye.z);
    const strike = this.lightning.update(dt, eye, look.lightning); if (strike !== null) options.onLightning?.(strike);
    this.dome.uniforms.uShift.value.x -= dt * look.wind * 1.6; this.dome.uniforms.uShift.value.y -= dt * look.wind * 0.9;
    const below = options.underground?.(at0.x, at0.y, at0.z) ? 1 : 0;
    this.buried += (below - this.buried) * (1 - Math.exp(-dt * 3)); if (Math.abs(below - this.buried) < 0.002) this.buried = below;
    surface.uDryBelow.value = below ? at0.y + 7 : -1e4;
    const light = this.paint(at0);
    this.falling.update(dt, eye, look, look.wind, light);
    this.shine(dt, this.buried > 0.5 ? at0 : eye, at0.y);
    if (options.renderer && this.frame++ % Math.max(1, options.shadowEvery ?? 2) === 0) options.renderer.shadowMap.needsUpdate = true;
  }
  dispose(): void {
    this.dome.dispose(); this.falling.dispose(); this.lightning.dispose(); this.cover?.dispose(); this.sun.dispose(); this.group.removeFromParent();
    surface.uWeather.value.setScalar(0); surface.uDryBelow.value = -1e4;
    if (this.scene.fog === this.fog) this.scene.fog = null;
    if (this.options.renderer) this.options.renderer.shadowMap.autoUpdate = true;
  }
  private readonly eye = new Vector3();

  /** Colours, lights and fog of this moment. Returns the brightness of the day. */
  private paint(target: { x: number; y: number; z: number }): number {
    const { look, dome: { uniforms: u }, sun, ambient, fog } = this, h = this.hourNow, night = this.darkness, day = 1 - night, flash = this.lightning.flash, light = (0.22 + 0.78 * day) * (0.45 + 0.55 * Math.min(1, look.ambient));
    const grey = C1.copy(GREY).multiplyScalar(light * (1 - look.gloom * 0.35)), dust = C2.copy(DUST).multiplyScalar(0.2 + 0.8 * day);
    at(TOP, h, u.uTop.value).lerp(grey, look.haze * 0.85).lerp(dust, look.dust * 0.8);
    at(LOW, h, u.uLow.value).lerp(grey, look.haze).lerp(dust, look.dust);
    if (flash) { u.uTop.value.lerp(WHITE, flash * 0.35); u.uLow.value.lerp(WHITE, flash * 0.3); }
    fog.color.copy(u.uLow.value); fog.near = look.fogNear * (this.options.sight ?? 1); fog.far = look.fogFar * (this.options.sight ?? 1);
    at(CLOUD, h, u.uCloudLit.value).multiplyScalar(1 - look.gloom * 0.55).lerp(dust, look.dust * 0.7); u.uCloudDark.value.copy(u.uCloudLit.value).multiplyScalar(0.62).lerp(u.uTop.value, 0.3);
    if (flash) u.uCloudDark.value.lerp(WHITE, flash * 0.6);
    u.uNight.value = night; u.uClouds.value = look.clouds; u.uVeil.value = Math.min(1, look.haze + look.dust);

    // steps of a few minutes, so the edges of the shadows do not crawl
    const arc = ((Math.round(h * 24) / 24 - 6) / 12) * Math.PI, high = Math.sin(arc), d = this.direction.set(-Math.cos(arc) * 0.9 * (this.options.sunset ?? 1), high, 0.45).normalize();
    u.uSunDir.value.copy(d);
    // at night the moon, on the other side, gives the light
    if (high < 0) d.set(-d.x, -d.y, -d.z);
    d.y = Math.max(d.y, 0.22); d.normalize();
    at(SUN, h, u.uSunColor.value);
    sun.color.copy(u.uSunColor.value).lerp(dust, look.dust * 0.5);
    // the light fades out while sun and moon change places
    sun.intensity = (high >= 0 ? 2.4 * smooth(0, 0.3, high) : 0.6 * smooth(0, 0.3, -high)) * look.sun * (1 - this.buried) + flash * 1.6 * (1 - this.buried);
    ambient.color.copy(WHITE).lerp(u.uTop.value, 0.12 + night * 0.45).lerp(dust, look.dust * 0.5); ambient.groundColor.copy(EARTH).lerp(NIGHT_EARTH, night);
    ambient.intensity = ((0.75 + 1.35 * day) * look.ambient + flash * 1.8) * (1 - this.buried) + 1.35 * this.buried;
    const reach = sun.shadow.camera.right, step = reach / 16, snap = (v: number): number => Math.round(v / step) * step;
    sun.target.position.set(snap(target.x), snap(target.y), snap(target.z)); sun.position.copy(sun.target.position).addScaledVector(d, Math.max(90, reach * 2.5));
    return light;
  }
  /** Moves the few real lights to the nearest lamps. */
  private shine(dt: number, eye: { x: number; y: number; z: number }, floor: number): void {
    if (!this.lamps.length || !this.options.lamps) return;
    const inside = this.buried > 0.5, wanted = (9 + 9 * this.buried) * smooth(0.25, 0.85, Math.max(this.darkness, this.buried, 0.75 * smooth(0.75, 0.45, this.look.ambient)));
    if ((this.lampClock -= dt) <= 0) {
      this.lampClock = 0.4;
      const near = wanted > 0 ? this.options.lamps().map((p) => ({ p, d: p.distanceToSquared(eye) })).filter((l) => l.d < 900 && (inside ? Math.abs(l.p.y - floor) < 4 : l.p.y > floor - 1.5 || l.d > 400)).sort((a, b) => a.d - b.d).slice(0, this.lamps.length).map((l) => l.p) : [];
      const free = this.lamps.filter((l) => { const i = near.findIndex((p) => p.distanceToSquared(l.position) < 0.01); if (i < 0) { l.userData.goal = 0; return true; } near.splice(i, 1); l.userData.goal = 1; return false; });
      // a light leaves one lamp dark before it goes to the next
      for (const l of free) if (l.intensity < 0.3 && near.length) { const p = near.shift()!; l.position.copy(p); l.color.set(p.color ?? '#ffb765'); l.userData.goal = 1; }
    }
    for (const l of this.lamps) l.distance = 11 + 6 * this.buried;
    for (const l of this.lamps) l.intensity += (wanted * (l.userData.goal as number ?? 0) - l.intensity) * (1 - Math.exp(-dt * 7));
  }
}
const C1 = new Color(), C2 = new Color();
export const createAtmosphere = (scene: Scene, options?: AtmosphereOptions): Atmosphere => new Atmosphere(scene, options);
