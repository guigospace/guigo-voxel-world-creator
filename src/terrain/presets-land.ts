import { clamp, lerp, smoothstep } from '../core/math.js';
import type { TextureRef } from '../core/types.js';
import { defineTerrainPreset, reliefParam, riversParam, scaleParam, snowParam, waterParam } from './fields.js';

defineTerrainPreset({
  id: 'flat', name: 'Flat', description: 'Perfectly level ground at height 0 without water. For stages, showcases, interiors and hand-made maps.',
  params: {
    texture: { type: 'texture', default: 'grass', description: 'Ground texture' },
    biome: { type: 'enum', default: 'plains', options: ['plains', 'forest', 'jungle', 'savanna', 'desert', 'badlands', 'snow', 'mountain', 'swamp', 'volcanic', 'beach'], description: 'Biome reported to generators (chooses vegetation); it does not change the texture' },
  },
  create: (p) => ({ waterLevel: null, snowLine: Infinity, height: () => 0, biome: () => p.biome, surface: () => p.texture }),
});

defineTerrainPreset({
  id: 'plains', name: 'Plains', description: 'Soft grassland with a few ponds and woods. The easiest terrain to build on: villages, cities, farms.',
  params: {
    relief: reliefParam, scale: scaleParam, waterLevel: waterParam, rivers: riversParam(0),
    lakes: { type: 'number', default: 0.35, min: 0, max: 1, description: 'Amount of ponds and lakes' },
    forest: { type: 'number', default: 0.35, min: 0, max: 1, description: 'Share of the land that is forest biome' },
  },
  create(p, c) {
    const a = c.noise(1), b = c.noise(2), l = c.noise(3), f = c.noise(4), cut = 0.62 - p.lakes * 0.6;
    return {
      waterLevel: p.waterLevel, snowLine: Infinity, rivers: p.rivers,
      height(x, z) {
        const h = 3.2 + a.fbm(x, z, 150 * p.scale, 4) * 5 * p.relief + b.fbm(x, z, 28, 2) * 0.5 * p.relief;
        const lake = p.lakes ? smoothstep(cut, cut + 0.28, l.fbm(x, z, 105 * p.scale, 3) + 0.12) : 0;
        return lerp(Math.max(h, 1.2), -2.6, lake);
      },
      biome: (x, z) => (f.fbm(x, z, 95 * p.scale, 5, 0.6) > 0.55 - p.forest * 1.1 ? 'forest' : 'plains'),
    };
  },
});

defineTerrainPreset({
  id: 'hills', name: 'Hills', description: 'Rolling green hills with valleys, lakes and woods. Good general purpose adventure terrain.',
  params: {
    relief: reliefParam, scale: scaleParam, waterLevel: waterParam, rivers: riversParam(1),
    forest: { type: 'number', default: 0.45, min: 0, max: 1, description: 'Share of the land that is forest biome' },
  },
  create(p, c) {
    const a = c.noise(1), b = c.noise(2), v = c.noise(3), f = c.noise(4);
    return {
      waterLevel: p.waterLevel, snowLine: Infinity, rivers: p.rivers,
      height(x, z) {
        const t = clamp(a.fbm(x, z, 88 * p.scale, 4, 0.4) * 0.95 + 0.5, 0, 1.2);
        const h = -3 + Math.pow(t, 1.3) * 36 * p.relief + b.fbm(x, z, 34, 2) * 0.8 * p.relief;
        // valley floors are widened so there is room to build
        const flat = smoothstep(0.1, -0.35, v.fbm(x, z, 170 * p.scale, 2));
        return lerp(h, 3.5 + (h - 3.5) * 0.25, flat * smoothstep(-1, 3, h) * 0.8);
      },
      biome: (x, z) => (f.fbm(x, z, 90 * p.scale, 5, 0.6) > 0.55 - p.forest * 1.1 ? 'forest' : 'plains'),
    };
  },
});

defineTerrainPreset({
  id: 'mountains', name: 'Mountains', description: 'Rocky ranges with snowy peaks around wooded valleys. For fortresses, mines, dungeons and mountain villages.',
  params: {
    relief: reliefParam, scale: scaleParam, waterLevel: waterParam, rivers: riversParam(1), snowLine: snowParam(42),
    coverage: { type: 'number', default: 0.55, min: 0.1, max: 1, description: 'Share of the map covered by mountains; the rest are valleys' },
  },
  create(p, c) {
    const r = c.noise(1), m = c.noise(2), b = c.noise(3), w = c.noise(4), S = p.scale * c.fit;
    const mask = (x: number, z: number): number => smoothstep(0.42 - p.coverage * 1.2, 0.87 - p.coverage * 1.2, m.fbm(x, z, 210 * S, 2));
    return {
      waterLevel: p.waterLevel, snowLine: p.snowLine, rivers: p.rivers,
      height(x, z) {
        const dx = w.fbm(x, z, 60 * S, 2) * 14 * S, dz = w.fbm(x + 500, z - 300, 60 * S, 2) * 14 * S;
        const k = mask(x, z), crest = r.ridge(x + dx, z + dz, 185 * S, 5);
        const valley = 4 + b.fbm(x, z, 90 * S, 3) * 7;
        return valley + k * (8 + Math.pow(crest, 1.15) * 92) * p.relief * Math.sqrt(c.fit);
      },
      biome: (x, z, h) => (h > 24 + b.fbm(x, z, 40, 2) * 10 ? 'mountain' : 'forest'),
    };
  },
});

defineTerrainPreset({
  id: 'desert', name: 'Desert', description: 'Wind-shaped dunes and sandstone mesas, no water. For ruins, temples, oases and caravans.',
  params: {
    relief: reliefParam, scale: scaleParam,
    mesas: { type: 'number', default: 0.35, min: 0, max: 1, description: 'Amount of flat-topped rock plateaus' },
    wind: { type: 'number', default: 25, min: 0, max: 360, description: 'Wind direction in degrees; dunes form across it' },
  },
  create(p, c) {
    const d = c.noise(1), b = c.noise(2), m = c.noise(3), e = c.noise(4), a = (p.wind * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), cut = 0.7 - p.mesas * 0.9;
    const mesa = (x: number, z: number): number => m.fbm(x, z, 120 * p.scale, 3) + e.fbm(x, z, 16, 2) * 0.05;
    return {
      waterLevel: null, snowLine: Infinity,
      height(x, z) {
        const u = x * ca + z * sa, v = -x * sa + z * ca, bend = b.fbm(x, z, 90 * p.scale, 2) * 24 * p.scale;
        const phase = (u + bend) / (34 * p.scale), t = phase - Math.floor(phase);
        const crest = t < 0.7 ? smoothstep(0, 0.7, t) : 1 - smoothstep(0.7, 1, t);   // long windward side, short lee side
        const strength = clamp(d.fbm(u * 0.8, v * 0.45, 70 * p.scale, 2) + 0.55, 0.1, 1.2);
        let h = 2 + b.fbm(x, z, 160 * p.scale, 2) * 4 * p.relief + crest * strength * 4.5 * p.relief;
        if (p.mesas) {
          const q = mesa(x, z);
          for (let i = 0; i < 3; i++) h = Math.max(h, lerp(h, (8 + i * 7) * Math.max(0.3, p.relief), smoothstep(cut + i * 0.1, cut + 0.03 + i * 0.1, q)));
        }
        return h;
      },
      biome: () => 'desert',
      surface: (x, z, h, slope) => (slope < 1.3 && p.mesas && mesa(x, z) > cut + 0.02 && h > 6 ? 'strata_cream' : null),
    };
  },
});

defineTerrainPreset({
  id: 'snowlands', name: 'Snowlands', description: 'Snowy tundra with low hills and frozen lakes. For northern villages, ice caves and winter scenes.',
  params: {
    relief: reliefParam, scale: scaleParam, waterLevel: waterParam, rivers: riversParam(0),
    frozen: { type: 'boolean', default: true, description: 'Lakes are walkable ice; false = open water' },
  },
  create(p, c) {
    const a = c.noise(1), r = c.noise(2), l = c.noise(3);
    const raw = (x: number, z: number): number => {
      const h = 4 + a.fbm(x, z, 130 * p.scale, 4) * 9 * p.relief + Math.pow(r.ridge(x, z, 170 * p.scale, 3), 2) * 16 * p.relief;
      return lerp(Math.max(h, 1), -2.5, smoothstep(0.22, 0.45, l.fbm(x, z, 110 * p.scale, 3)));
    };
    const L = p.waterLevel;
    return {
      waterLevel: p.frozen ? null : L, snowLine: Infinity, rivers: p.rivers,
      height: (x, z) => (p.frozen ? Math.max(L - 0.5, raw(x, z)) : raw(x, z)),
      biome: () => 'snow',
      surface: (x, z, h) => (p.frozen && h <= L - 0.25 && raw(x, z) < L - 0.25 ? 'ice' : null),
    };
  },
});

/** Terraces: flat steps with steep risers, `step` metres high. */
const terrace = (h: number, step: number, sharp: number): number => {
  const k = h / step, i = Math.floor(k);
  return (i + smoothstep(0.5 - sharp / 2, 0.5 + sharp / 2, k - i)) * step;
};
defineTerrainPreset({
  id: 'canyon', name: 'Canyon', description: 'Red plateau cut by a deep winding canyon with a river at the bottom and terraced, layered walls.',
  params: {
    depth: { type: 'number', default: 32, min: 8, max: 80, description: 'Height of the plateau above the river in metres' },
    width: { type: 'number', default: 42, min: 12, max: 150, description: 'Width of the canyon floor in metres' },
    scale: scaleParam,
    water: { type: 'boolean', default: true, description: 'River on the canyon floor' },
  },
  create(p, c) {
    const m = c.noise(1), e = c.noise(2), a = c.noise(3), s = c.noise(4);
    const center = (x: number): number => m.fbm(x, 0.5, 190 * p.scale, 2) * 75 * Math.min(1, c.fit * 1.2);
    return {
      waterLevel: p.water ? 0 : null, snowLine: Infinity,
      height(x, z) {
        const off = z - center(x), rough = e.fbm(x, z, 48 * p.scale, 4) * 15, side = s.fbm(x, z, 95 * p.scale, 3);
        // side gullies widen the canyon
        const d = Math.abs(off) + rough - Math.max(0, side) * 36, wall = p.depth * 1.15, t = clamp((d - p.width / 2) / wall, 0, 1);
        const top = p.depth + a.fbm(x, z, 110, 3) * 4 * clamp(p.depth / 30, 0.4, 1.5);
        let h = 2 + terrace(t * p.depth, p.depth / 4, 0.34) + (top - p.depth) * t + (t > 0 ? 0 : e.fbm(x, z, 26, 2) * 1.2);
        const river = Math.abs(off + e.fbm(x, z, 60, 2) * 8);
        h = Math.min(h, lerp(-2.4, h, smoothstep(p.width * 0.1, p.width * 0.24, river)));
        return h;
      },
      biome: (_x, _z, h) => (p.water && h < 5 ? 'savanna' : 'badlands'),
      surface: (_x, _z, h, slope) => (h >= 5 && slope > 0.95 ? { id: (['strata_red', 'strata_orange', 'strata_cream', 'strata_brown'] as const)[Math.abs(Math.floor(h / 2.5)) % 4]! } as TextureRef : null),
    };
  },
});
