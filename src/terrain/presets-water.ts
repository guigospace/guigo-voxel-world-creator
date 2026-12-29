import { clamp, lerp, smoothstep } from '../core/math.js';
import { defineTerrainPreset, reliefParam, riversParam, scaleParam, snowParam, waterParam } from './fields.js';

defineTerrainPreset({
  id: 'swamp', name: 'Swamp', description: 'Low wet ground full of shallow pools and mud islands. For witch huts, stilt houses and dark adventures.',
  params: {
    wetness: { type: 'number', default: 0.5, min: 0, max: 1, description: 'Share of the area under water' },
    scale: scaleParam,
  },
  create(p, c) {
    const a = c.noise(1), b = c.noise(2);
    return {
      waterLevel: 0, snowLine: Infinity,
      height(x, z) {
        const n = a.fbm(x, z, 42 * p.scale, 4, 0.55) + b.fbm(x, z, 150 * p.scale, 2) * 0.5 + (0.5 - p.wetness) * 0.9;
        return n > 0 ? 0.5 + Math.min(2.4, n * 4.2) : Math.max(-1.9, n * 6);
      },
      biome: () => 'swamp',
    };
  },
});

const climate = { type: 'enum', default: 'tropical', options: ['tropical', 'temperate', 'cold'], description: 'Vegetation and colours' } as const;
const CLIMATE = { tropical: ['plains', 'jungle'], temperate: ['plains', 'forest'], cold: ['snow', 'snow'] } as const;

defineTerrainPreset({
  id: 'island', name: 'Island', description: 'One island surrounded by sea, with beaches, lowlands to build on and a hill on one side. Natural world border for small games.',
  params: {
    relief: reliefParam, waterLevel: waterParam, rivers: riversParam(0), climate,
    coverage: { type: 'number', default: 0.72, min: 0.3, max: 0.95, description: 'Island diameter relative to the map' },
    ruggedness: { type: 'number', default: 0.5, min: 0, max: 1, description: 'Irregular coastline: 0 = round, 1 = bays and capes' },
  },
  create(p, c) {
    const a = c.noise(1), b = c.noise(2), r = c.noise(3), f = c.noise(4), [w, d] = c.size, turn = r.at(0.37, 0.71) * 9, px = Math.cos(turn) * 0.3 * p.coverage, pz = Math.sin(turn) * 0.3 * p.coverage;
    return {
      waterLevel: p.waterLevel, snowLine: p.climate === 'cold' ? -10 : 60, rivers: p.rivers,
      height(x, z) {
        const u = x / (w / 2), v = z / (d / 2), warp = a.fbm(x, z, 105 * c.fit, 4, 0.55) * p.ruggedness * 0.7;
        const e = Math.hypot(u, v) / p.coverage + warp, land = 1 - e;   // > 0 inside the coast
        if (land < 0) return Math.max(-9, land * 26);
        // the hill stands off centre, so the rest of the island is good building land
        const peak = 1 - Math.hypot(u - px, v - pz) / (0.52 * p.coverage) - warp * 0.4, inner = smoothstep(0, 1, peak) * smoothstep(0.02, 0.25, land);
        const hill = Math.pow(inner, 1.2) * (16 + r.ridge(x, z, 95 * c.fit, 4) * 40) * p.relief * c.fit;
        return Math.min(1, land * 12) + Math.min(land, 0.45) * 7 + hill + b.fbm(x, z, 45, 3) * 2.2 * smoothstep(0.05, 0.3, land);
      },
      biome: (x, z, h) => (h > 34 * c.fit * p.relief ? 'mountain' : CLIMATE[p.climate][f.fbm(x, z, 70, 3) > -0.12 ? 1 : 0]!),
    };
  },
});

defineTerrainPreset({
  id: 'archipelago', name: 'Archipelago', description: 'Many islands of different sizes separated by shallow sea. For pirates, harbors and boat travel.',
  params: {
    relief: reliefParam, scale: scaleParam, waterLevel: waterParam, climate,
    land: { type: 'number', default: 0.4, min: 0.1, max: 0.8, description: 'Share of the map above water' },
  },
  create(p, c) {
    const a = c.noise(1), b = c.noise(2), f = c.noise(3), [w, d] = c.size, S = p.scale * c.fit;
    return {
      waterLevel: p.waterLevel, snowLine: p.climate === 'cold' ? -10 : 60,
      height(x, z) {
        const rim = smoothstep(0.82, 1, Math.max(Math.abs(x) / (w / 2), Math.abs(z) / (d / 2)));
        const n = a.fbm(x, z, 100 * S, 4, 0.5) + (p.land - 0.5) * 0.95 - rim * 0.8;
        if (n < 0) return Math.max(-8, n * 22);
        return Math.min(1, n * 10) + n * 6 + Math.pow(n, 1.6) * 62 * p.relief * S + b.fbm(x, z, 30, 3) * 1.6 * smoothstep(0.05, 0.2, n);
      },
      biome: (x, z, h) => (h > 26 ? 'mountain' : CLIMATE[p.climate][f.fbm(x, z, 60, 3) > -0.05 ? 1 : 0]!),
    };
  },
});

defineTerrainPreset({
  id: 'coast', name: 'Coast', description: 'Land meeting the sea along one side of the map, with beaches or cliffs. For harbors, lighthouses and fishing towns.',
  params: {
    side: { type: 'enum', default: 'south', options: ['south', 'north', 'east', 'west'], description: 'Side of the sea: south = +Z (towards the default camera), east = +X' },
    sea: { type: 'number', default: 0.4, min: 0.1, max: 0.8, description: 'Share of the map covered by sea' },
    cliffs: { type: 'number', default: 0.25, min: 0, max: 1, description: '0 = long beaches, 1 = high sea cliffs' },
    relief: reliefParam, scale: scaleParam, waterLevel: waterParam, rivers: riversParam(1),
    forest: { type: 'number', default: 0.4, min: 0, max: 1, description: 'Share of the land that is forest biome' },
  },
  create(p, c) {
    const a = c.noise(1), b = c.noise(2), k = c.noise(3), f = c.noise(4), sx = p.side === 'east' ? 1 : p.side === 'west' ? -1 : 0, sz = p.side === 'south' ? 1 : p.side === 'north' ? -1 : 0;
    const L = sx ? c.size[0] : c.size[1], line = L / 2 - p.sea * L;
    return {
      waterLevel: p.waterLevel, snowLine: Infinity, rivers: p.rivers,
      height(x, z) {
        const inland = line - (x * sx + z * sz) + a.fbm(x, z, 130 * p.scale, 4) * 46 * Math.min(1, c.fit * 1.2);
        if (inland < 0) return Math.max(-10, inland * 0.16 - 0.3);
        const cliff = smoothstep(0.55 - p.cliffs * 1.1, 0.8 - p.cliffs * 1.1, k.fbm(x, z, 110 * p.scale, 2));
        const roll = 3 + smoothstep(10, 110, inland) * (6 + b.fbm(x, z, 115 * p.scale, 4) * 15) * p.relief + b.fbm(x, z, 40, 2);
        const beach = lerp(0.3, roll, smoothstep(4, 34, inland)), high = lerp(0.3, roll + 9 * p.relief, smoothstep(1, 5, inland));
        return lerp(beach, high, cliff);
      },
      biome: (x, z) => (f.fbm(x, z, 90 * p.scale, 5, 0.6) > 0.55 - p.forest * 1.1 ? 'forest' : 'plains'),
    };
  },
});

defineTerrainPreset({
  id: 'volcano', name: 'Volcano', description: 'Volcanic cone with a lava lake in the crater and lava streams, on a jungle island or inland. For boss lairs and dramatic scenery.',
  params: {
    height: { type: 'number', default: 58, min: 15, max: 160, description: 'Height of the crater rim in metres' },
    radius: { type: 'number', default: 0.62, min: 0.25, max: 0.95, description: 'Cone radius relative to half the map' },
    island: { type: 'boolean', default: true, description: 'Surrounded by sea; false = surrounded by plains' },
    streams: { type: 'int', default: 3, min: 0, max: 8, description: 'Lava streams running down the slopes' },
  },
  create(p, c) {
    const a = c.noise(1), r = c.noise(2), f = c.noise(3), s = c.noise(5), half = Math.min(c.size[0], c.size[1]) / 2, R = half * p.radius, crater = Math.max(7, R * 0.17), lavaY = p.height - Math.max(5, crater * 0.55);
    const polar = (x: number, z: number): number => Math.hypot(x, z) * (1 + a.fbm(x, z, 70 * c.fit, 3) * 0.28);
    /** Distance to the nearest lava stream in metres. */
    const stream = (x: number, z: number): number => {
      const d = Math.hypot(x, z);
      let best = Infinity;
      for (let i = 0; i < p.streams; i++) {
        const angle = (i / p.streams) * Math.PI * 2 + s.at(i * 3.3 + 0.5, 0.7) * 1.2 + s.fbm(d, i * 40, 34, 2) * 0.55, len = R * (0.75 + 0.25 * s.at(i * 5.1, 9.3));
        if (d < len && d > crater * 0.7) { const da = Math.atan2(z, x) - angle; best = Math.min(best, Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) * d + Math.max(0, d - len * 0.8) * 0.12); }
      }
      return best;
    };
    return {
      waterLevel: 0, snowLine: Infinity,
      height(x, z) {
        const d = polar(x, z), t = clamp(1 - (d - crater) / R, -1, 1);
        const outer = p.island ? (t > 0 ? 1.4 : Math.max(-8, t * 26 + 1.4)) : 3.5 + a.fbm(x + 90, z, 90, 3) * 5;
        const gully = r.ridge(x, z, 38 * c.fit, 3) * 7 * smoothstep(0, 0.3, t) * smoothstep(1, 0.75, t);
        let h = outer + Math.pow(Math.max(0, t), 2.1) * (p.height - 1.4) - gully;
        if (d < crater * 1.05) h = Math.max(lavaY, lerp(lavaY - 3, p.height, smoothstep(crater * 0.62, crater * 1.02, d)));
        return h - (d > crater ? smoothstep(3.2, 1.2, stream(x, z)) * 1.6 : 0);
      },
      biome: (x, z, h) => (h > p.height * 0.2 + f.fbm(x, z, 40, 3) * p.height * 0.14 ? 'volcanic' : p.island ? 'jungle' : 'forest'),
      surface(x, z, h) {
        const d = polar(x, z);
        if (d < crater && h <= lavaY + 0.3) return 'lava';
        return p.streams && d > crater * 0.8 && h > 2 && stream(x, z) < 1.5 ? 'lava' : null;
      },
    };
  },
});

defineTerrainPreset({
  id: 'mixed', name: 'Mixed biomes', description: 'Plains, forest, swamp, savanna, desert, snow and mountains distributed by temperature and moisture, with lakes. For exploration worlds (400 m or more).',
  params: {
    relief: reliefParam, scale: { ...scaleParam, description: 'Size of biomes and landforms: 2 = twice as wide' }, waterLevel: waterParam, rivers: riversParam(2), snowLine: snowParam(48),
    temperature: { type: 'number', default: 0, min: -1, max: 1, description: 'Climate shift: -1 = mostly snow, 1 = mostly desert and savanna' },
    moisture: { type: 'number', default: 0, min: -1, max: 1, description: 'Climate shift: -1 = dry, 1 = forests and swamps' },
    water: { type: 'number', default: 0.3, min: 0, max: 1, description: 'Amount of lakes and seas' },
  },
  create(p, c) {
    const a = c.noise(1), r = c.noise(2), t = c.noise(3), m = c.noise(4), k = c.noise(5), l = c.noise(6), S = p.scale * Math.min(1.4, c.fit);
    const temp = (x: number, z: number): number => (t.fbm(x, z, 270 * S, 3, 0.35) + t.fbm(x, z, 38, 3, 0.6) * 0.13) * 1.3 + p.temperature * 0.7;
    const wet = (x: number, z: number): number => (m.fbm(x, z, 230 * S, 3, 0.35) + m.fbm(x, z, 34, 3, 0.6) * 0.13) * 1.3 + p.moisture * 0.7;
    return {
      waterLevel: p.waterLevel, snowLine: p.snowLine, rivers: p.rivers,
      height(x, z) {
        const mount = smoothstep(0.1, 0.5, k.fbm(x, z, 260 * S, 3)), T = temp(x, z), W = wet(x, z);
        const swampy = smoothstep(0.22, 0.4, W) * smoothstep(-0.1, 0.1, T) * (1 - mount), dry = smoothstep(0.15, 0.3, T) * smoothstep(0.05, -0.1, W);
        let h = 5 + a.fbm(x, z, 140 * S, 4) * lerp(11, 6, dry) * p.relief;
        h = lerp(h, 0.6 + a.fbm(x, z, 36, 3) * 3.2, swampy);
        h += mount * (4 + r.ridge(x, z, 120 * S, 5) * 80) * p.relief;
        const lake = smoothstep(0.72 - p.water * 0.7, 0.95 - p.water * 0.7, l.fbm(x, z, 190 * S, 4)) * (1 - mount);
        return lerp(h, -4.5, lake);
      },
      biome(x, z, h) {
        const T = temp(x, z), W = wet(x, z);
        if (h > 26) return 'mountain';
        if (T < -0.24) return 'snow';
        if (T > 0.2 && W < -0.02) return T > 0.34 ? 'desert' : 'savanna';
        if (W > 0.3 && T > -0.05 && h < 4) return 'swamp';
        return W > 0.02 ? (T > 0.3 ? 'jungle' : 'forest') : 'plains';
      },
    };
  },
});
