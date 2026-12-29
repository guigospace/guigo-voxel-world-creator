import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createWorld, generateWorld, interiorRooms, normalizeWeather, resolveScene, WEATHER_KINDS, weatherLook, WorldEditor, type JsonValue } from '../src/index.js';
import { createAtmosphere, createWorldView } from '../src/render/index.js';
import { surface } from '../src/render/surface.js';

const camera = (): PerspectiveCamera => { const c = new PerspectiveCamera(); c.position.set(0, 3, 8); c.updateMatrixWorld(); return c; };

describe('weather', () => {
  it('is part of the document and can be undone', () => {
    const doc = generateWorld({ seed: 1, size: 64, settlements: [], pois: 0, nature: false, weather: 'rain' });
    expect(doc.weather).toEqual({ kind: 'rain' });
    const e = new WorldEditor(doc);
    e.setWeather({ hour: 21 }); expect(e.doc.weather).toEqual({ kind: 'rain', hour: 21 });
    e.undo(); expect(e.doc.weather).toEqual({ kind: 'rain' });
    e.setWeather(null); expect(e.doc.weather).toBeUndefined();
    expect(() => e.setWeather({ kind: 'hail' as never })).toThrow(/Available: normal, sunny/);
    expect(() => generateWorld({ weather: 'hail' as never })).toThrow(/Unknown weather/);
  });
  it('has seven kinds, each with its own mark, and an intensity', () => {
    expect(WEATHER_KINDS).toEqual(['normal', 'sunny', 'cloudy', 'rain', 'storm', 'snow', 'sandstorm']);
    const n = weatherLook('normal');
    expect(weatherLook('sunny').sun).toBeGreaterThan(n.sun); expect(weatherLook('cloudy').clouds).toBeGreaterThan(n.clouds);
    expect(weatherLook('storm').rain).toBeGreaterThan(weatherLook('rain').rain); expect(weatherLook('storm').lightning).toBeGreaterThan(0);
    expect(weatherLook('snow').cover).toBe(1); expect(weatherLook('sandstorm').fogFar).toBeLessThan(n.fogFar / 3);
    expect(weatherLook('snow', 0)).toEqual(n); expect(weatherLook('snow', 0.5).cover).toBe(0.5);
    expect(normalizeWeather({ hour: 25 })).toEqual({ kind: 'normal', intensity: 1, hour: 1, dayLength: 0 });
  });
  it('changes little by little, or at once', () => {
    const scene = new Scene(), air = createAtmosphere(scene), c = camera();
    expect(scene.fog).toBe(air.fog);
    air.setWeather('snow'); air.update(0.1, c); const early = surface.uWeather.value.x;
    expect(early).toBeGreaterThan(0); expect(early).toBeLessThan(0.1);
    for (let i = 0; i < 200; i++) air.update(0.1, c);
    expect(surface.uWeather.value.x).toBe(1); expect(air.fog.far).toBeCloseTo(170, 0); expect(air.group.getObjectByName('falling')!.visible).toBe(true);
    air.setWeather('normal', { seconds: 0 }); expect(surface.uWeather.value.x).toBe(0);
    air.update(0, c); expect(air.fog.far).toBeGreaterThan(170); expect(surface.uWeather.value.x).toBe(0);
    air.dispose(); expect(scene.children).toHaveLength(0); expect(scene.fog).toBeNull();
  });
  it('turns day into night, with the light always from above', () => {
    const air = createAtmosphere(new Scene(), { hour: 12 }), c = camera(), noon = air.sun.intensity;
    for (let h = 0; h < 24; h += 0.5) { air.setHour(h); air.update(0.01, c); expect(air.sun.position.y).toBeGreaterThan(air.sun.target.position.y); }
    air.setHour(23); air.update(0.01, c); expect(air.darkness).toBe(1); expect(air.sun.intensity).toBeLessThan(noon / 3); expect(air.sun.intensity).toBeGreaterThan(0.2);
    air.setHour(12, true); for (let i = 0; i < 300; i++) air.update(0.05, c); expect(air.hour).toBeCloseTo(12);
    air.dayLength = 24; air.update(1, c); expect(air.hour).toBeCloseTo(13); air.dispose();
  });
  it('strikes during storms and lights the nearest lamps at night', () => {
    let strikes = 0;
    const lamps = [1, 2, 3, 4, 5].map((i) => new Vector3(i * 3, 2, 0)), air = createAtmosphere(new Scene(), { kind: 'storm', hour: 23, lamps: () => lamps, onLightning: () => { strikes++; } }), c = camera();
    for (let i = 0; i < 600; i++) air.update(0.1, c);
    expect(strikes).toBeGreaterThan(3);
    const lit = air.group.children.filter((o) => (o as { isPointLight?: boolean }).isPointLight && (o as unknown as { intensity: number }).intensity > 1).map((o) => o.position.x).sort((a, b) => a - b);
    expect(lit).toEqual([3, 6, 9]); air.dispose();
  });
  it('strikes when asked, also without a listener', () => {
    const air = createAtmosphere(new Scene(), { hour: 23 }), c = camera(); air.update(0.01, c); const dark = air.ambient.intensity;
    air.strike(); air.update(0.01, c); expect(air.ambient.intensity).toBeGreaterThan(dark + 1); expect(air.group.getObjectByName('lightning')!.children[0]!.visible).toBe(true);
    for (let i = 0; i < 60; i++) air.update(0.02, c);
    expect(air.ambient.intensity).toBeCloseTo(dark, 3); air.dispose();
  });
  it('finds the lamps of a view', () => {
    const doc = createWorld(); doc.nodes.push({ id: 'lamp', asset: 'lamp-post', position: [5, 0, 0] });
    const v = createWorldView(doc); expect(v.lights().length).toBeGreaterThan(0); expect(Math.abs(v.lights()[0]!.x - 5)).toBeLessThan(1);
    v.setVisible('lamp', false); expect(v.lights()).toHaveLength(0); v.dispose();
  });
});

describe('furniture in buildings', () => {
  const inside = (params: Record<string, JsonValue>, asset = 'village') => {
    const doc = createWorld({ terrain: { preset: 'hills', size: [140, 140] } }); doc.nodes.push({ id: 'x', asset, params, position: [0, 0, 0], snap: true });
    return resolveScene(doc).models;
  };
  it('fills every building of a village and rests on its floors', () => {
    const models = inside({ seed: 3 }), shells = models.filter((m) => m.path.endsWith('/shell'));
    expect(shells.length).toBeGreaterThan(3);
    for (const s of shells) {
      const room = models.filter((m) => m.path.startsWith(s.path.replace(/shell$/, 'room-'))), floor = Math.min(...interiorRooms(s.asset!, {}).map((r) => r.y));
      expect(room.length, s.path).toBeGreaterThan(3); expect(room.every((m) => m.tags.includes('interior'))).toBe(true);
      expect(Math.min(...room.map((m) => m.transform.position[1])) - s.transform.position[1]).toBeCloseTo(floor, 5);
    }
  });
  it('can be left out or limited to public buildings', () => {
    const count = (interiors: string): number => inside({ seed: 3, interiors }).filter((m) => m.tags.includes('interior')).length;
    expect(count('none')).toBe(0); expect(count('public')).toBeGreaterThan(0); expect(count('public')).toBeLessThan(count('all'));
  });
  it('fills the keep of a castle but not of a ruin', () => {
    const rooms = (style: string): Set<string> => new Set(inside({ style, level: 3 }, 'fortress').filter((m) => m.path.includes('keep-interior')).map((m) => m.path.split('/')[2]!));
    expect([...rooms('castle')]).toEqual(['room-throne-room', 'room-great-hall', 'room-bedroom']); expect(rooms('ruined').size).toBe(0);
  });
});
