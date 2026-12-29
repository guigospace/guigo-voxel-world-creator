import { BlueprintBuilder } from '../../core/builder.js';
import { defineModel } from '../../core/registry.js';
import type { Rng } from '../../core/rng.js';
import type { TextureRef, Vec3 } from '../../core/types.js';
import { MINI, outline } from './kit.js';

const V = 0.25;
interface Peak { x: number; z: number; r: number; h: number; seed: number }
interface Rock { light: TextureRef; dark: TextureRef; cap?: TextureRef; line: number }

/** Mountain built from stacked outlines: the ridges line up and each terrace reads as a carved step. */
function peak(b: BlueprintBuilder, m: Peak, rock: Rock, top = 1): void {
  const step = 2, layers = Math.max(2, Math.round((m.h * top) / step)), total = m.h / step;
  for (let l = 0; l < layers; l++) {
    const t = l / total, r = Math.max(1.6, m.r * Math.pow(1 - t, 1.15)), snowy = rock.cap && t >= rock.line;
    const pts = outline(m.x, m.z, r, m.seed, 0.2, 9);
    b.extrude('y', pts, l * step, (l + 1) * step - (l === layers - 1 && top === 1 ? 1 : 0), snowy ? rock.cap! : t < 0.24 ? rock.dark : rock.light);
    // ragged lower edge of the snow
    if (rock.cap && !snowy && t >= rock.line - 0.17) b.extrude('y', outline(m.x, m.z, r * 1.05, m.seed + 5, 0.42, 9), l * step + 1, (l + 1) * step, rock.cap, { mode: 'paint' });
  }
}
function massif(b: BlueprintBuilder, rng: Rng, R: number, H: number, count: number, rock: Rock): void {
  const turn = rng.range(0, Math.PI * 2);
  b.part('main-peak'); peak(b, { x: 0, z: 0, r: R * 0.8, h: H, seed: rng.childSeed() }, rock);
  b.part('side-peaks');
  for (let i = 0; i < count; i++) {
    const a = turn + (i * Math.PI * 2) / count + rng.range(-0.4, 0.4), r = R * rng.range(0.4, 0.5), d = R * 0.98 - r * 1.2;
    peak(b, { x: Math.sin(a) * d, z: Math.cos(a) * d, r, h: H * rng.range(0.42, 0.64), seed: rng.childSeed() }, rock);
  }
}
const sizeParams = {
  width: { type: 'number', default: 5, min: 1.5, max: 9, description: 'Width of the base in metres' },
  height: { type: 'number', default: 4.5, min: 1, max: 9, description: 'Height in metres' },
} as const;

export const mapMountain = defineModel({
  id: 'map-mountain', name: 'Map mountain', category: 'worldmap',
  description: 'Miniature rocky mountain with side peaks for a world map. Place several of them in a row, slightly overlapping, to make a range.',
  tags: ['miniature', 'map', 'mountain', 'range', 'rock'],
  params: { ...sizeParams, rock: { type: 'enum', default: 'grey', options: ['grey', 'red'], description: 'grey stone, or red desert rock' }, snow: { type: 'boolean', default: true, description: 'Snow on the top' } },
  presets: { alpine: { description: 'Grey with a snowy top', params: {} }, desert: { description: 'Red rock without snow', params: { rock: 'red', snow: false, height: 3.6 } } },
  footprint: (p) => ({ width: p.width * 1.1, depth: p.width * 1.1, height: p.height }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(V, 'Map mountain'), red = p.rock === 'red';
    massif(b, rng, p.width / 2 / V, p.height / V, 3, { light: red ? 'map_red_rock' : 'map_mountain_light', dark: red ? 'map_red_rock' : 'map_mountain_dark', ...(p.snow ? { cap: 'map_snow' } : {}), line: 0.62 });
    return b.done();
  },
});
export const mapSnowMountain = defineModel({
  id: 'map-snow-mountain', name: 'Map snow mountain', category: 'worldmap',
  description: 'Miniature mountain almost covered in snow, for the cold regions of a world map.',
  tags: ['miniature', 'map', 'mountain', 'snow', 'ice'],
  params: { ...sizeParams },
  footprint: (p) => ({ width: p.width * 1.1, depth: p.width * 1.1, height: p.height }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(V, 'Map snow mountain');
    massif(b, rng, p.width / 2 / V, p.height / V, 3, { light: 'map_mountain_light', dark: 'map_mountain_dark', cap: 'map_snow', line: 0.3 });
    return b.done();
  },
});
export const mapVolcano = defineModel({
  id: 'map-volcano', name: 'Map volcano', category: 'worldmap',
  description: 'Miniature volcano with a glowing crater, lava streams and a puff of smoke for a world map.',
  tags: ['miniature', 'map', 'volcano', 'lava', 'mountain'],
  params: { ...sizeParams, width: { ...sizeParams.width, default: 6 }, smoke: { type: 'boolean', default: true, description: 'Column of smoke' } },
  presets: { active: { description: 'Smoking', params: {} }, calm: { description: 'Without smoke', params: { smoke: false } } },
  footprint: (p) => ({ width: p.width * 1.15, depth: p.width * 1.15, height: p.height + 1 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(V, 'Map volcano'), R = p.width / 2 / V, H = Math.round((p.height / V) * 1.35), top = Math.round((H * 0.66) / 2) * 2, rim = Math.max(2, R * 0.92 * Math.pow(1 - 0.66, 1.15));
    b.part('cone'); peak(b, { x: 0, z: 0, r: R * 0.92, h: H, seed: rng.childSeed() }, { light: 'map_volcanic', dark: 'map_volcanic', line: 2 }, 0.66);
    b.part('crater').op({ op: 'cylinder', base: [0, top - 2, 0], height: 3, radius: rim * 0.7, mode: 'carve' }).cylinder([0, top - 3, 0], 2, rim * 0.7, 'lava');
    b.part('lava');
    const turn = rng.range(0, 6);
    for (let i = 0; i < 3; i++) {
      const a = turn + i * 2.1, at = (d: number, y: number, bend: number): Vec3 => [Math.round(Math.sin(a + bend) * d) + 0, y, Math.round(Math.cos(a + bend) * d) + 0];
      b.curve([at(rim * 0.6, top - 1, 0), at(rim * 1.3, Math.round(top * 0.72), 0.1), at(R * 0.55, Math.round(top * 0.4), -0.1), at(R * 0.8, Math.round(top * 0.12), 0.1)], 1.7, 1.4, 'lava', { mode: 'paint' });
    }
    if (p.smoke) b.part('smoke').ellipsoid([0, top + 2, 0], [2, 1.6, 2], 'map_mountain_light').ellipsoid([2, top + 4, 1], [2.6, 1.8, 2.4], 'map_wall_stone');
    return b.done();
  },
});
export const mapHill = defineModel({
  id: 'map-hill', name: 'Map hill', category: 'worldmap',
  description: 'Miniature group of round hills for a world map; also dunes for the desert.',
  tags: ['miniature', 'map', 'hill', 'dune'],
  params: { width: { type: 'number', default: 3, min: 1.5, max: 6, description: 'Width in metres' }, land: { type: 'enum', default: 'grass', options: ['grass', 'sand', 'snow', 'dry'], description: 'Surface' } },
  presets: { green: { description: 'Grassy hills', params: {} }, dunes: { description: 'Sand dunes', params: { land: 'sand' } } },
  footprint: (p) => ({ width: p.width * 1.1, depth: p.width * 1.1, height: p.width * 0.4 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(V, 'Map hill'), R = p.width / 2 / V, tex = { grass: ['map_plains', 'map_oak_light'], sand: ['map_desert', 'map_beach'], snow: ['map_snow', 'map_snow'], dry: ['map_savanna', 'map_savanna'] }[p.land];
    [[0, 0, 0.62, 0.62], [-0.42, 0.3, 0.45, 0.4], [0.45, 0.22, 0.42, 0.46]].forEach(([x, z, r, h], i) => {
      const seed = rng.childSeed(), layers = Math.max(2, Math.round(R * h!));
      b.part(`hill-${i + 1}`);
      for (let l = 0; l < layers; l++) b.extrude('y', outline(x! * R, z! * R * (p.land === 'sand' ? 0.8 : 1), r! * R * Math.sqrt(1 - (l / layers) ** 1.6), seed, 0.08, 12), l, l + 1, tex[l === layers - 1 ? 1 : 0]!);
    });
    return b.done();
  },
});
export const mapCave = defineModel({
  id: 'map-cave', name: 'Map cave', category: 'worldmap',
  description: 'Miniature cave mouth in a rocky hill for a world map: dungeon, lair or grotto. Opening at the front.',
  tags: ['miniature', 'map', 'cave', 'dungeon', 'lair'],
  params: { glow: { type: 'texture', default: 'crystal_blue', description: 'Texture of the crystals at the entrance' } },
  footprint: () => ({ width: 3.6, depth: 3.6, height: 2.2 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(MINI, 'Map cave'), seed = rng.childSeed(), r = [7.8, 7.4, 6.8, 5.6, 4];
    b.part('rock'); r.forEach((q, l) => b.extrude('y', outline(0, -0.5, q, seed, 0.1, 10), l * 2, l * 2 + 2, l % 2 ? 'map_mountain_light' : 'map_mountain_dark'));
    b.part('mouth').box([-3, 0, -2], [3, 5, 9], 'map_rock_deep', { mode: 'paint' }).carve([-2, 0, 0], [2, 4, 9]).carve([-1, 4, 0], [1, 5, 9]).box([-2, 0, -1], [2, 5, 0], '#1E1A1C');
    b.part('crystals').box([3, 0, 6], [4, 3, 7], p.glow).box([4, 0, 6], [5, 2, 7], p.glow).box([-4, 0, 6], [-3, 2, 7], p.glow);
    b.part('moss').extrude('y', outline(1, -2, 3, seed + 1, 0.2, 8), 9, 10, 'map_forest', { mode: 'paint' });
    b.anchor('entrance', 'door', [0, 0, 7], 0);
    return b.done();
  },
});
export const mapMine = defineModel({
  id: 'map-mine', name: 'Map mine', category: 'worldmap',
  description: 'Miniature mine for a world map: rocky hill with a timbered entrance, rails and an ore cart.',
  tags: ['miniature', 'map', 'mine', 'ore', 'resource'],
  params: { ore: { type: 'texture', default: 'map_gold', description: 'Texture of the ore in the cart and in the rock' } },
  presets: { gold: { description: 'Gold', params: {} }, iron: { description: 'Iron', params: { ore: 'map_iron' } } },
  footprint: () => ({ width: 3.8, depth: 3.8, height: 2.2 }),
  build(p, { rng }) {
    const b = new BlueprintBuilder(MINI, 'Map mine'), seed = rng.childSeed(), r = [8, 7.6, 6.6, 5.2, 3.4];
    b.part('rock'); r.forEach((q, l) => b.extrude('y', outline(0, -1.5, q * 0.95, seed, 0.1, 10), l * 2, l * 2 + 2, l % 2 ? 'map_mountain_light' : 'map_mountain_dark'));
    b.part('ore').box([5, 2, 0], [8, 4, 2], p.ore, { mode: 'paint' }).box([-7, 3, 1], [-5, 5, 4], p.ore, { mode: 'paint' });
    b.part('entrance').carve([-2, 0, 1], [2, 4, 9]).box([-2, 0, 0], [2, 4, 1], '#1E1A1C').box([-3, 0, 4], [-2, 5, 6], 'map_timber', { mirror: 'x' }).box([-3, 5, 4], [3, 6, 6], 'map_timber');
    b.part('rails').box([-2, 0, 1], [2, 1, 2], 'map_timber', { repeat: { count: 4, step: [0, 0, 2] } }).box([-1, 0, 1], [0, 1, 9], 'map_iron', { mirror: 'x' });
    b.part('cart').box([-1, 1, 6], [1, 2, 9], 'map_iron').box([-1, 2, 6], [1, 3, 9], p.ore);
    b.anchor('entrance', 'door', [0, 0, 8], 0);
    return b.done();
  },
});
