import type { BuildingKit } from './building.js';
import { SIDES } from './facade.js';

/** Weathering applied by `finish`: moss and ivy when worn; also broken roof, bitten walls and rubble when ruined. */
export function applyDecay(k: BuildingKit): void {
  const r = k.rng.fork('decay'), b = k.b.part('decay'), ruined = k.condition === 'ruined';
  for (const m of k.masses) {
    const { x0, z0, x1, z1 } = m.rect, w = x1 - x0, d = z1 - z0, info = m.roof, top = m.top;
    if (info && ruined) {
      const holes = Math.max(2, Math.round((w * d) / 2200));
      for (let i = 0; i < holes; i++) {
        const x = Math.round(r.range(x0 + w * 0.12, x1 - w * 0.12)), z = Math.round(r.range(z0 + d * 0.1, z1 - d * 0.1)), y = Math.max(top + 6, info.heightAt(x, z)), s = r.range(9, 15);
        b.ellipsoid([x, y, z], [s, Math.min(s, y - top + 4), s * r.range(0.8, 1.2)], 'dirt', { mode: 'carve', noise: 0.7, noiseSeed: r.int(1, 9999), noiseScale: 4 });
      }
      for (let i = 0; i < 2; i++) { // broken upper corners
        const x = r.pick([x0, x1]), z = r.pick([z0, z1]), s = r.range(9, 15);
        b.ellipsoid([x, top + 2, z], [s, s * 1.1, s], 'dirt', { mode: 'carve', noise: 0.7, noiseSeed: r.int(1, 9999), noiseScale: 4 });
      }
    }
    for (const side of SIDES) { // moss creeping up from the ground
      const f = k.facade(m, side, 'decay'), n = ruined ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const p = f.point(Math.round(r.range(4, f.length - 4)), 1, 0), s = r.range(7, ruined ? 16 : 11), flat = side === 'front' || side === 'back';
        b.ellipsoid(p, flat ? [s, s * 1.1, 3] : [3, s * 1.1, s], 'moss', { mode: 'paint', noise: 0.8, noiseSeed: r.int(1, 9999), noiseScale: 3 });
      }
    }
    if (info) for (let i = 0; i < (ruined ? 4 : 3); i++) {
      const x = Math.round(r.range(x0, x1)), z = Math.round(r.range(z0, z1)), s = r.range(8, 16);
      b.ellipsoid([x, info.heightAt(x, z), z], [s, 6, s], { id: 'moss', shade: 0.85 }, { mode: 'paint', noise: 0.9, noiseSeed: r.int(1, 9999), noiseScale: 3 });
    }
    if (!ruined || m.y > 4) continue;
    for (let i = 0; i < 4; i++) { // rubble and fallen beams
      const x = Math.round(r.range(m.inner.x0 + 6, m.inner.x1 - 6)), z = Math.round(r.range(m.inner.z0 + 6, m.inner.z1 - 16)), s = r.range(4, 7);
      b.ellipsoid([x, m.y, z], [s, s * 0.6, s], k.style.foundation, { mode: 'fill', noise: 0.8, noiseSeed: r.int(1, 9999) });
      if (i < 2) b.line([x, m.y, z], [x + r.int(-9, 9), m.y + 14, Math.max(m.inner.z0 + 1, z - 9)], 1, 1, 'dark_oak_beam', { mode: 'fill' });
    }
  }
}
