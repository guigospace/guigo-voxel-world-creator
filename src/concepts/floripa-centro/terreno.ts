import { defineTerrainPreset } from '../../terrain/fields.js';
import { landHeight, zoneAt } from './plan.js';

defineTerrainPreset({
  id: 'floripa-bay', name: 'Florianópolis bay', description: 'Historic centre of Florianópolis by the sea, the channel and the continent on the other side. Made for the `floripa-centro` composer on a map of 440 x 400 m.',
  params: {},
  create(_p, c) {
    const noise = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => c.noise(k));
    return {
      waterLevel: 0, snowLine: Infinity,
      height: (x, z) => landHeight(x, z, (k, size) => noise[k]!.fbm(x, z, size, 3)),
      biome: (x, z, h) => (zoneAt(x, z, h) === 'wild' ? 'jungle' : 'plains'),
      surface(x, z, h) {
        const zone = zoneAt(x, z, h);
        return zone === 'sea' ? 'fl_agua_funda' : zone === 'street' ? 'fl_paralelepipedo' : zone === 'mosaic' ? 'fl_petit_pave' : zone === 'bed' ? 'grass_dark' : zone === 'wild' ? 'fl_mata' : null;
      },
    };
  },
});
