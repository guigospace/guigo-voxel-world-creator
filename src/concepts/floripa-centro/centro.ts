import { defineComposer } from '../../core/registry.js';
import type { JsonValue, SceneNode, TerrainEdit } from '../../core/types.js';
import { bed, FLORIPA, insideSquare, landHeight, SQUARE, streetLevel } from './plan.js';
import { GRADIL_CENTER } from './praca.js';

type Params = Record<string, JsonValue>;
/** Houses repeat a few models, so the whole town draws in few calls. */
const HOUSES: Params[] = [
  { width: 9, storeys: 2, wall: '#EFE9DA', wood: '#2F5D7C' }, { width: 11, storeys: 2, wall: '#7FA3BD', wood: '#F1ECE0' }, { width: 8, storeys: 1, wall: '#E3C27A', wood: '#2C5A45' },
  { width: 10, storeys: 2, wall: '#C98B6B', wood: '#3B2A20' }, { width: 12, storeys: 3, wall: '#EFE9DA', wood: '#2C5A45' }, { width: 9, storeys: 3, wall: '#B9C7A4', wood: '#3B2A20' },
  { width: 11, storeys: 3, style: 'eclectic', wall: '#D9B36A', wood: '#3B2A20' }, { width: 9, storeys: 2, style: 'eclectic', wall: '#D99A94', wood: '#2F4A3E' }, { width: 13, storeys: 3, style: 'eclectic', wall: '#E8DFC9', wood: '#3B2A20' },
  { width: 10, storeys: 2, style: 'eclectic', wall: '#8FB3A6', wood: '#5A3A26' }, { width: 8, storeys: 2, wall: '#D8B7A0', wood: '#6B2F2A' }, { width: 11, storeys: 4, style: 'eclectic', wall: '#CFC6B4', wood: '#2F4A3E' },
];
const DEPTH = 13;
/** Blocks [x0, x1, z0, z1] with houses on their edges; `n e s w` = sides with houses. */
const BLOCKS: [number, number, number, number, string][] = [
  [-175, -93, 24, 62, 'ns'], [-81, -7, 24, 62, 'ns'], [5, 84, 24, 62, 'nse'], [-218, -187, 24, 62, 'ns'],
  [-175, -93, -32, 11, 'nsw'], [-81, -7, -32, 11, 'ns'], [5, 82, -32, 11, 'nse'], [-218, -187, -32, 11, 'ns'],
  [-175, -93, -88, -44, 'ns'], [-81, -7, -88, -44, 'ns'], [5, 46, -88, -44, 'nsw'], [-218, -187, -88, -44, 'ns'],
  [-175, -93, -144, -100, 'ns'], [-81, -7, -144, -100, 'ns'], [5, 84, -144, -100, 'ns'], [-175, -93, -196, -156, 's'], [-81, -7, -196, -156, 's'], [5, 84, -196, -156, 's'],
  [192, 219, -92, -2, 'w'], [166, 219, 10, 60, 'nsw'], [145, 219, 72, 132, 'nsw'], [142, 219, -144, -106, 'sw'], [142, 219, -196, -156, 's'],
  [-218, -187, 78, 136, 'ns'],
];

export const floripaCentro = defineComposer({
  id: 'floripa-centro', name: 'Centro Histórico de Florianópolis', category: 'city',
  description: 'Historic centre of Florianópolis about a century ago: public market, customs house, Praça XV with its fig tree, Palácio Cruz e Sousa, cathedral, streets of town houses and the quay. Place it unrotated at the origin of a `floripa-bay` terrain of 440 x 400 m.',
  tags: ['florianopolis', 'historic', 'downtown', 'square', 'market', 'brazil', 'concept'],
  params: {
    people: { type: 'int', default: 110, min: 0, max: 200, description: 'Number of people in the streets' },
    boats: { type: 'boolean', default: true, description: 'Boats and a pier by the quay' },
  },
  footprint: () => ({ width: FLORIPA.size[0], depth: FLORIPA.size[1] }),
  compose(p, { rng }) {
    const { market, customs, palace, cathedral, fig, bandstand, monument, shore } = FLORIPA, nodes: SceneNode[] = [], terrain: TerrainEdit[] = [], r2 = (v: number): number => Math.round(v * 100) / 100;
    const taken: [number, number, number, number][] = [];
    let n = 0;
    const put = (asset: string, x: number, z: number, rotation = 0, params?: Params, y?: number): void => { nodes.push({ id: `${asset}-${++n}`, asset, ...(params ? { params } : {}), position: [r2(x), y ?? 0, r2(z)], rotation, ...(y === undefined ? { snap: true } : {}) }); };
    const walk = (x0: number, x1: number, z0: number, z1: number, texture = 'fl_calcada'): void => { terrain.push({ type: 'paint', area: { shape: 'rect', x: (x0 + x1) / 2, z: (z0 + z1) / 2, width: x1 - x0, depth: z1 - z0 }, texture }); };
    const block = (x0: number, x1: number, z0: number, z1: number): void => { taken.push([x0, x1, z0, z1]); };

    // pavements first, then what stands on them
    for (const [x0, x1, z0, z1] of BLOCKS) { walk(x0 - 2, x1 + 2, z0 - 2, z1 + 2); block(x0 - 1, x1 + 1, z0 - 1, z1 + 1); if (z1 - z0 > 34) walk(x0 + 3, x1 - 3, z0 + DEPTH + 2, z1 - DEPTH - 2, 'grass_dark'); }
    walk(market.x - 43, market.x + 43, market.z - 33, market.z + 33); walk(market.x - 39, market.x + 39, market.z - 12, market.z + 12, 'fl_petit_pave');
    walk(-80, 78, 74, 138); walk(-76, 8, 99, 134, 'fl_petit_pave');
    walk(88, 136, 62, 138); walk(90, 134, 64, 136, 'fl_petit_pave');
    walk(-220, 220, 150, shore); walk(-220, 220, 151, 157, 'fl_petit_pave');
    walk(50, 87, -90, -40); walk(cathedral.x - 22, cathedral.x + 22, -196, -104);

    put('mercado-publico', market.x, market.z); block(market.x - 42, market.x + 42, market.z - 31, market.z - 11); block(market.x - 42, market.x + 42, market.z + 11, market.z + 31); block(market.x - 41, market.x - 31, market.z - 12, market.z + 12); block(market.x + 31, market.x + 41, market.z - 12, market.z + 12);
    put('casa-da-alfandega', customs.x, customs.z); block(customs.x - 27, customs.x + 27, customs.z - 12, customs.z + 12);
    put('palacio-cruz-e-sousa', palace.x, palace.z, 90); block(palace.x - 15, palace.x + 15, palace.z - 15, palace.z + 15);
    put('catedral-florianopolis', cathedral.x, cathedral.z); block(cathedral.x - 16, cathedral.x + 16, cathedral.z - 37, cathedral.z + 37);

    // garden of the palace, behind a pink wall
    walk(51, 82, -52, -36, 'grass_dark'); block(50, 84, -53, -34);
    for (const x of [55, 61, 73, 79]) put('tree', x, x % 4 ? -41 : -47, 0, { species: 'palm', height: 11, seed: 1 });
    for (let x = 53; x < 82; x += 3) put('bush', x, -38.5, 0, { style: 'flowering', seed: 1 });
    for (const z of [-50.5, -46.5, -42.5, -38.5]) put('muro-jardim', 83, z, 90);

    // houses wall to wall
    for (const [x0, x1, z0, z1, sides] of BLOCKS) for (const side of sides) {
      const along = side === 'n' || side === 's', corner = along ? 0 : DEPTH + 1.5, a = (along ? x0 : z0) + (sides.includes('n') && !along ? corner : 0), b = (along ? x1 : z1) - (sides.includes('s') && !along ? corner : 0);
      const row: Params[] = []; let used = 0, last = -1;
      for (let tries = 0; tries < 60; tries++) { const k = rng.int(0, HOUSES.length - 1), w = HOUSES[k]!.width as number; if (k === last || used + w > b - a) continue; row.push(HOUSES[k]!); used += w; last = k; }
      // what is left becomes side alleys
      const gap = (b - a - used) / Math.max(1, row.length); let at = a + gap / 2;
      for (const h of row) {
        const c = at + (h.width as number) / 2, d = DEPTH / 2 + 0.5; at += (h.width as number) + gap;
        const [x, z, turn] = side === 's' ? [c, z1 - d, 0] : side === 'n' ? [c, z0 + d, 180] : side === 'e' ? [x1 - d, c, 90] : [x0 + d, c, 270];
        put('sobrado-floripa', x!, z!, turn, { ...h, depth: DEPTH });
      }
      if (along && z1 - z0 > 34) for (let x = x0 + 8; x < x1 - 6; x += rng.range(11, 20)) if (side === 's') put('tree', x, (z0 + z1) / 2 + rng.range(-2, 2), rng.int(0, 3) * 90, { species: rng.pick(['jungle', 'palm', 'oak']), height: rng.pick([6, 8]), seed: rng.int(1, 3) });
    }

    // Praça XV
    put('gradil-praca-xv', GRADIL_CENTER.x, GRADIL_CENTER.z, 0, undefined, streetLevel(0));
    put('figueira-centenaria', fig.x, fig.z); put('coreto', bandstand.x, bandstand.z); put('monumento-praca', monument.x, monument.z); put('luminaria-globos', monument.x - 5.5, monument.z); put('luminaria-globos', monument.x + 5.5, monument.z);
    const trees: [number, number][] = [];
    for (let tries = 0; tries < 900 && trees.length < 46; tries++) {
      const x = rng.range(SQUARE.west, 184), z = rng.range(SQUARE.north, SQUARE.south);
      if (bed(x, z) < 1.6 || Math.hypot(x - fig.x, z - fig.z) < 23 || trees.some(([a, b]) => Math.hypot(a - x, b - z) < 7)) continue;
      trees.push([x, z]); const palm = rng.chance(0.42);
      put('tree', x, z, rng.int(0, 3) * 90, { species: palm ? 'palm' : rng.pick(['jungle', 'oak', 'acacia']), height: palm ? rng.pick([9, 11]) : rng.pick([7, 9]), seed: rng.int(1, 2) });
    }
    for (let i = 0, tries = 0; i < 150 && tries < 3000; tries++) {
      const x = rng.range(SQUARE.west, 184), z = rng.range(SQUARE.north, SQUARE.south), d = bed(x, z);
      if (d < 0.9 || d > 4.2 || Math.hypot(x - fig.x, z - fig.z) < 6 || trees.some(([a, b]) => Math.hypot(a - x, b - z) < 1.6)) continue;
      i++;
      if (rng.chance(0.5)) put('flowers', x, z, 0, { kind: rng.pick(['rose', 'daisy', 'lavender']), seed: rng.int(1, 2) }); else put('bush', x, z, 0, { style: rng.pick(['round', 'tropical', 'flowering']), seed: rng.int(1, 2) });
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26, x = fig.x + Math.cos(a) * 15.3, z = fig.z + Math.sin(a) * 15.3;
      if (bed(x, z + 0.01) > -1) continue;
      if (bed(fig.x + Math.cos(a) * 18, fig.z + Math.sin(a) * 18) > 0) put(i % 3 ? 'bench' : 'luminaria-globos', x, z, i % 3 ? (Math.atan2(-Math.cos(a), -Math.sin(a)) * 180) / Math.PI : 0);
    }
    for (let z = SQUARE.north + 8; z < SQUARE.south; z += 17) for (const x of [SQUARE.west + 1.5, SQUARE.east(z) - 1.5]) { put('luminaria-globos', x, z); put('bench', x + (x < 120 ? 1.2 : -1.2), z + 6, x < 120 ? 270 : 90); }

    // esplanade between the square and the sea
    for (let z = 72; z < 134; z += 12) for (const x of [95, 129]) { put('tree', x, z, 0, { species: 'palm', height: 11, seed: 1 }); if (z < 128) put('bench', x + (x < 110 ? 2 : -2), z + 6, x < 110 ? 90 : 270); }
    for (const z of [78, 102, 126]) terrain.push({ type: 'paint', area: { shape: 'circle', x: 112, z, radius: 5 }, texture: 'grass_dark' });
    for (const z of [78, 102, 126]) for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; put('flowers', 112 + Math.cos(a) * 3.9, z + Math.sin(a) * 3.9, 0, { kind: i % 2 ? 'rose' : 'daisy', seed: 1 }); }
    for (const z of [78, 102, 126]) put('tree', 112, z, 0, { species: 'cherry', height: 6, seed: 1 });
    for (const z of [78, 102, 126]) { put('luminaria-globos', 104, z); put('luminaria-globos', 120, z); }
    // Largo da Alfândega
    for (let x = -72; x < 8; x += 16) { put('tree', x, 131, 0, { species: 'oak', height: 7, seed: 1 }); put('luminaria-globos', x + 8, 131); }
    for (const [x, z, goods] of [[-62, 108, 'fish'], [-54, 108, 'vegetables'], [-46, 108, 'pottery'], [-62, 119, 'bread'], [-54, 119, 'cloth'], [-46, 119, 'apples']] as const) put('market-stall', x, z, z < 112 ? 0 : 180, { goods, awning: rng.pick(['striped_green', 'striped_red', 'striped_blue']) });
    for (let x = 14; x < 74; x += 12) for (const z of [84, 100, 116]) { put('tree', x, z, 0, { species: z === 100 ? 'acacia' : 'oak', height: 7, seed: 1 + (x % 2) }); put('bench', x + 5, z, 0); }
    // tables in the walk of the market
    for (let x = market.x - 26; x <= market.x + 26; x += 5.2) for (const z of [-7.2, 7.2]) put('mesa-guarda-sol', x, market.z + z, 0, rng.chance(0.25) ? { cloth: 'cloth_green' } : undefined);
    for (const [x, z] of [[-90.5, 84], [-90.5, 88], [-90.5, 128]] as const) put(rng.pick(['barrel', 'crate']), x, z);
    put('cart', -60, 69, 90, { load: 'vegetables' }); put('cart', -150, 144, 90, { load: 'fish' });

    // quay, pier and boats
    for (let x = -210; x <= 210; x += 20) put('cais-pedra', x, shore - 0.5, 0, x === 110 || x === -50 ? { rail: false } : undefined, streetLevel(shore));
    for (let x = -205; x < 215; x += 20) { put('luminaria-globos', x, 152); put('bench', x + 7, 156, 0); if (x % 40 === 15 || x % 40 === -25) put('tree', x + 12, 148.8, 0, { species: 'palm', height: 9, seed: 2 }); }
    if (p.boats) {
      for (const x of [110, -50]) put('dock', x, shore + 15, 0, { length: 29, width: 4, height: 2.25, lantern: true }, 0);
      for (const [x, z, turn, style, length] of [[104, 172, 0, 'fishing', 6], [116, 180, 180, 'fishing', 6], [104, 184, 10, 'rowboat', 3.6], [-56, 173, 0, 'fishing', 6], [-44, 178, 180, 'sail', 6], [-90, 176, 70, 'rowboat', 3.6], [-130, 185, 100, 'sail', 6], [20, 186, 250, 'fishing', 6], [170, 180, 80, 'sail', 6], [-180, 178, 40, 'fishing', 6]] as const) put('boat', x, z, turn, { style, length }, 0);
    }

    // people where there is room
    const LOOKS: Params[] = [{}, { shirt: '#F1ECE0', trousers: '#6B5A48', hat: true }, { shirt: '#3F7FA8', skin: '#8A5A3C' }, { shirt: '#E0B33C', trousers: '#4A3A52', hair: '#6B4226', skin: '#E2B08C' }, { shirt: '#5A8F5A', hat: true, skin: '#6E4630' }, { shirt: '#EFEFEF', trousers: '#2B2F36', hair: '#8A8378' }];
    const busy = (x: number, z: number): boolean => taken.some(([a, b, c, d]) => x > a && x < b && z > c && z < d) || nodes.some((q) => Math.hypot(q.position[0] - x, q.position[2] - z) < 2.4) || (insideSquare(x, z) > 0 && bed(x, z) > -0.6);
    const PLACES = [[-168, -99, 98, 117], [-80, 10, 99, 134], [88, 136, 62, 136], [92, 180, -92, 48], [-200, 200, 151, 156], [-170, 80, 66, 72], [87, 90, -90, 20]] as const;
    for (let i = 0, tries = 0; i < p.people && tries < 4000; tries++) {
      const [x0, x1, z0, z1] = PLACES[tries % PLACES.length]!, x = rng.range(x0, x1), z = rng.range(z0, z1);
      if (busy(x, z) || (z < 60 && insideSquare(x, z) < 0 && x > 100)) continue;
      const turn = rng.int(0, 7) * 45; put('pedestre', x, z, turn, rng.pick(LOOKS)); i++;
      if (rng.chance(0.4)) put('pedestre', x + Math.sin((turn * Math.PI) / 180) * 1.1, z + Math.cos((turn * Math.PI) / 180) * 1.1, turn + 180, rng.pick(LOOKS));
    }
    return { nodes, terrain };
  },
});

export const floripaHorizonte = defineComposer({
  id: 'floripa-horizonte', name: 'Ponte Hercílio Luz e as duas margens', category: 'world',
  description: 'What is seen from the historic centre of Florianópolis: the Hercílio Luz bridge in real size over the channel, with light buildings on the island and on the continent. Scenery outside the map; same place as `floripa-centro`.',
  tags: ['florianopolis', 'bridge', 'skyline', 'background', 'concept'],
  params: { buildings: { type: 'int', default: 260, min: 0, max: 600, description: 'Number of distant buildings' } },
  footprint: () => ({ width: 2900, depth: 2700 }),
  compose(p, { rng }) {
    const { bridge } = FLORIPA, half = bridge.length / 2, nodes: SceneNode[] = [], used: [number, number][] = [], turn = Math.round(((Math.atan2(-bridge.dz, bridge.dx) * 180) / Math.PI) * 10) / 10;
    nodes.push({ id: 'ponte', asset: 'ponte-hercilio-luz', position: [bridge.x + bridge.dx * half, 0, bridge.z + bridge.dz * half], rotation: turn });
    const KINDS: [Params, number][] = [[{ width: 10, depth: 9, floors: 2, wall: '#E5DCC6' }, 4], [{ width: 9, depth: 11, floors: 1, wall: '#D9C08E' }, 3], [{ width: 11, depth: 9, floors: 2, wall: '#C9D3D6' }, 3], [{ width: 14, depth: 12, floors: 6 }, 2], [{ width: 16, depth: 12, floors: 9, wall: '#CFC8BC' }, 1.2], [{ width: 13, depth: 13, floors: 13, wall: '#E3E4E2' }, 0.7]];
    for (let tries = 0; tries < p.buildings * 40 && used.length < p.buildings; tries++) {
      // near the bridge head and the town on this side, a wide shore on the other
      const here = tries % 5 < 2, x = here ? rng.range(-560, 420) : rng.range(-1270, -250), z = here ? rng.range(-420, 200) : rng.range(-300, 1230), h = landHeight(x, z), t = (x - bridge.x) * bridge.dx + (z - bridge.z) * bridge.dz, side = Math.abs((x - bridge.x) * bridge.dz - (z - bridge.z) * bridge.dx);
      if (h < 2.4 || h > 48 || (Math.abs(x) < 232 && Math.abs(z) < 214) || (here ? t > 60 : t < 745 && x > -1120) || side < 20 || used.some(([a, b]) => Math.hypot(a - x, b - z) < 19)) continue;
      const slope = Math.max(...[[8, 0], [-8, 0], [0, 8], [0, -8]].map(([a, b]) => Math.abs(landHeight(x + a!, z + b!) - h)));
      if (slope > 4) continue;
      used.push([x, z]);
      nodes.push({ id: `predio-${used.length}`, asset: 'predio-distante', params: rng.weighted(KINDS), position: [Math.round(x), Math.round(h) - 1, Math.round(z)], rotation: rng.int(0, 1) * 90 });
    }
    return { nodes };
  },
});
