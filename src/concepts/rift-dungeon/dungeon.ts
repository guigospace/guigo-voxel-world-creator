import { defineComposer } from '../../core/registry.js';
import { rotate2 } from '../../core/math.js';
import type { JsonValue, SceneNode, Vec3 } from '../../core/types.js';
import { DOMES, NICHES, RIFT, RIFT_LEVELS as L, RIFT_SIZE, round, TOWER } from './plan.js';

/** Floor torches [x, y, z] beside the paths. */
const TORCHES: Vec3[] = [
  [-17.6, L.lookout, 22.6], [-35.5, L.lookout, 24], [-21, L.ring, 0.2], [-15, L.ring, 0.2], [-28, L.ring, 11], [-14.5, L.left, -3.6], [-30.5, L.left, -3.5],
  [-5, L.tower, -11.5], [3.2, L.tower, -10.8], [18, L.ring, -7.3], [15.5, L.ring, 11], [22.5, L.ring, 20.8], [27, L.ring, 9], [32, L.right, 13.5], [44, L.right, 16], [43.5, L.right, -4],
  [38.5, L.upper, -25], [-29.5, L.upper, -34.5], [3, L.tower, -32.2], [14, L.tower, -32], [34, L.tower, -32.5], [24, L.low, -15], [7.3, L.low, 25], [1.2, L.low, 9],
];
const POSES = ['waiting', 'crossed', 'kneeling'] as const;

export const riftDungeon = defineComposer({
  id: 'rift-dungeon', name: 'Rift dungeon', category: 'cave',
  description: 'Monumental ruin inside a cavern 108 x 114 m: a flooded abyss split by a rift of light, bone towers, organic domes with iris doors, plazas with wells, hanging bridges, an aqueduct with amber resin and petrified guardians, on four levels that people can walk. Starts at the lookout (anchor: x -20, y 14, z 31). Needs no terrain.',
  tags: ['dungeon', 'cave', 'abyss', 'rift', 'bone', 'multilevel', 'concept'],
  params: {
    open: { type: 'boolean', default: false, description: 'Without ceiling and front wall, to look at it like a diorama' },
    explorers: { type: 'boolean', default: true, description: 'Three still explorers at the lookout' },
    guardians: { type: 'number', default: 1, min: 0, max: 1, description: 'Part of the niches with a petrified guardian' },
    decay: { type: 'number', default: 0.35, min: 0, max: 0.9, description: 'How much of the railings is missing' },
    resin: { type: 'boolean', default: true, description: 'Amber resin over the aqueduct' },
  },
  presets: { diorama: { description: 'Open in front and above', params: { open: true } }, abandoned: { description: 'Nobody there, more ruined', params: { explorers: false, decay: 0.7 } } },
  footprint: () => ({ ...RIFT_SIZE }),
  compose(p, { rng }) {
    const nodes: SceneNode[] = [], put = (id: string, asset: string, params: Record<string, JsonValue>, position: Vec3, rotation = 0, tags?: string[]): void => { nodes.push({ id, asset, params: { seed: 1, ...params }, position, ...(rotation ? { rotation } : {}), ...(tags ? { tags } : {}) }); };
    put('cavern', 'rift-cavern', { open: p.open, seed: rng.int(1, 999) }, [0, 0, 0], 0, ['shell']);
    put('walkways', 'rift-walkways', { decay: p.decay, resin: p.resin, seed: rng.int(1, 999) }, [0, 0, 0]);
    put('bone-tower', 'bone-tower', { height: L.ceiling - L.tower, platform: L.upper - L.tower, radius: 3.6 }, [TOWER.x, L.tower, TOWER.z]);
    put('right-column', 'bone-tower', { preset: 'column', height: L.ceiling - L.upper }, [39.3, L.upper, -23.5]);
    put('rift', 'reality-rift', { height: L.ceiling + 1, width: 2.8 }, [RIFT.x, 0, RIFT.z]);
    for (const d of DOMES) put(d.id, 'bio-dome', { radius: d.radius, iris: d.iris, sideDoor: d.sideDoor, light: d.radius < 5 ? 'cyan' : 'amber' }, [d.x, d.y, d.z], d.rotation);
    put('giant-bones', 'giant-bones', { height: 11 }, [-21.9, L.lookout, 25.4]);
    if (p.explorers) {
      put('explorer-torch', 'cave-explorer', { holds: 'torch' }, [-15.9, L.lookout, 26.6], 165);
      put('explorer-lantern', 'cave-explorer', { preset: 'lantern' }, [-14.2, L.lookout, 27.6], 150);
      put('explorer-leader', 'cave-explorer', { preset: 'leader' }, [-16.2, L.lookout, 30.4], 160);
    }
    TORCHES.forEach((at, i) => put(`torch-${i + 1}`, 'lamp-post', { style: 'torch', height: 1.8, seed: 1 + (i % 3) }, at));
    NICHES.forEach((n, i) => {
      // the two doors of the corridor stay free
      if (n.depth > 6 || !rng.chance(p.guardians)) return;
      const [dx, dz] = rotate2(0, 1, n.facing), small = n.height < 3;
      put(`guardian-${i + 1}`, 'petrified-guardian', { height: small ? 2.2 : n.height > 4.6 ? 4 : 3.3, pose: POSES[i % 3]!, awake: i % 5 === 3 }, [round(n.x - dx * 1.3), n.y, round(n.z - dz * 1.3)], n.facing);
    });
    if (p.guardians) {
      put('guardian-corridor', 'petrified-guardian', { height: 3, pose: 'kneeling', awake: true }, [-21, L.ring, -9.2]);
      for (const [i, x, z, r] of [[1, 14, -14, 130], [2, 24, -13.6, 215]] as const) put(`crater-guard-${i}`, 'petrified-guardian', { height: 2.6, pose: 'waiting' }, [x, L.ring, z], r);
    }
    nodes.push({ id: 'corridor-light', asset: 'lamp-post', params: { style: 'torch', height: 1.5, seed: 1 }, position: [-24.7, L.ring, -8.5] });
    return { nodes };
  },
});
