import { BlueprintBuilder } from '../core/builder.js';
import { defineModel } from '../core/registry.js';
import { BUTTRESS, PARAPET, VOXEL, WALL_HEIGHT, WALL_THICKNESS } from './dims.js';
import { finish, hangingCloth, ruin, weather } from './parts.js';
import { fortressStyle, shaded, styleParam } from './styles.js';

export const wallSegment = defineModel({
  id: 'wall-segment', name: 'Fortress wall segment', category: 'fortress',
  description: 'Straight curtain wall along X with the outer face to +Z: battered foot, buttresses, arrow slits, corbelled parapet with merlons and a walkway. Both ends are flush so segments join; close the corners with wall-tower.',
  tags: ['wall', 'castle', 'defense', 'rampart', 'battlement', 'city-wall'],
  params: {
    length: { type: 'number', default: 8, min: 1.2, max: 30, description: 'Length in metres, rounded to 0.4 so that segments join exactly' },
    height: { type: 'number', default: WALL_HEIGHT, min: 3, max: 16, description: 'Height of the walkway floor in metres; parapet and merlons add about 2 m' },
    thickness: { type: 'number', default: WALL_THICKNESS, min: 1.6, max: 5, description: 'Thickness of the body in metres, equal to the walkway width' },
    style: styleParam(),
    buttresses: { type: 'boolean', default: true, description: 'Buttresses on the outer face' },
    banner: { type: 'boolean', default: false, description: 'Cloth banner hanging on the outer face' },
  },
  presets: {
    town: { description: 'Lower and lighter town wall', params: { height: 5.2, thickness: 2 } },
    citadel: { description: 'Tall wall of a dark citadel with banner', params: { height: 9, thickness: 3.2, style: 'dark', banner: true } },
    desert: { description: 'Sandstone wall', params: { style: 'desert' } },
    palatine: { description: 'White elegant wall with banner', params: { style: 'elven', banner: true, buttresses: false } },
    old: { description: 'Broken mossy wall, still closed', params: { style: 'ruined' } },
  },
  footprint: (p) => ({ width: p.length, depth: p.thickness + 2 * BUTTRESS, height: p.height + 2.4 }),
  build(p, ctx) {
    const b = new BlueprintBuilder(VOXEL, 'Wall segment'), s = fortressStyle(p.style), rng = ctx.rng;
    const hx = Math.round(p.length / VOXEL / 2), t = Math.round(p.thickness / VOXEL / 2), H = b.v(p.height), mid = s.upper === s.wall ? H : Math.round(H * 0.45);

    b.part('wall').box([-hx, 0, -t], [hx, mid, t], s.wall);
    if (mid < H) {
      b.box([-hx, mid, -t], [hx, H, t], s.upper).box([-hx, mid, -t], [hx, mid + 1, t + 1], s.trim);
      const posts = Math.max(1, Math.round(hx / 7));
      for (let i = 0; i < posts; i++) { const x = Math.round(-hx + ((i + 0.5) * 2 * hx) / posts); b.box([x - 1, mid, -t], [x + 1, H, t + 1], s.timber); }
    }
    b.part('foot').box([-hx, 0, t], [hx, 4, t + 2], s.base).box([-hx, 4, t], [hx, 7, t + 1], s.base).box([-hx, 0, -t], [hx, 3, t], s.base, { mode: 'paint' });
    weather(b.part('weathering'), rng, Math.round((hx * H) / 45), [4, 2, 1], [-hx, 7, t - 1], [hx - 4, mid - 7, t - 1], s.wall);
    weather(b, rng, Math.round((hx * H) / 70), [4, 2, 1], [-hx, 3, -t], [hx - 4, mid - 3, -t], s.wall);
    if (H > 24 && mid === H) b.part('string-course').box([-hx, H - 11, t], [hx, H - 10, t + 1], s.trim);

    const bays = Math.max(1, Math.round((2 * hx) / 24)), bay = (2 * hx) / bays;
    const slitY = Math.round(H * 0.42);
    b.part('arrow-slits');
    const slits = p.buttresses ? Array.from({ length: bays + 1 }, (_, i) => i * bay) : Array.from({ length: bays }, (_, i) => (i + 0.5) * bay);
    for (const at of slits) {
      const x = Math.round(-hx + at);
      if (x < -hx + 4 || x > hx - 4) continue;
      b.box([x - 1, slitY, t - 4], [x + 2, slitY + 6, t - 1], s.slit, { mode: 'paint' }).box([x - 1, slitY - 1, t - 1], [x + 2, slitY + 7, t], s.trim, { mode: 'paint' }).carve([x, slitY, t - 2], [x + 1, slitY + 6, t]);
    }
    if (p.buttresses && hx >= 8) {
      b.part('buttresses');
      const top = mid < H ? mid - 3 : Math.round(H * 0.68), y1 = Math.round(top * 0.6), y2 = top;
      for (let i = 0; i < bays; i++) {
        const x = Math.round(-hx + (i + 0.5) * bay);
        b.box([x - 3, 0, t], [x + 3, 5, t + 3], s.base).box([x - 2, 5, t], [x + 2, y1, t + 3], s.wall).box([x - 2, y1, t], [x + 2, y1 + 1, t + 3], s.trim)
          .box([x - 2, y1 + 1, t], [x + 2, y2, t + 2], s.wall).box([x - 2, y2, t], [x + 2, y2 + 1, t + 2], s.trim).box([x - 2, y2 + 1, t], [x + 2, y2 + 3, t + 1], s.wall);
      }
    }

    b.part('walkway').box([-hx, H - 1, -t], [hx, H, t], s.floor).box([-hx, H - 1, -t], [hx, H, -t + 1], s.trim).box([-hx, H - 2, -t - 1], [hx, H - 1, -t], s.trim);
    b.part('corbels').box([-hx, H - 1, t], [hx, H, t + 2], s.trim);
    const teeth = Math.max(1, Math.round((2 * hx) / 4));
    for (let i = 0; i < teeth; i++) {
      const x = Math.round(-hx + ((i + 0.5) * 2 * hx) / teeth);
      b.box([x - 1, H - 5, t], [x + 1, H - 3, t + 1], s.trim).box([x - 1, H - 3, t], [x + 1, H - 1, t + 2], s.trim);
    }
    // merlons: one per period, half a gap at both ends so the rhythm continues on the next segment
    const n = Math.max(1, Math.round((2 * hx) / 8)), period = (2 * hx) / n, top = H + PARAPET + s.merlon.length;
    b.part('parapet').box([-hx, H, t], [hx, H + PARAPET, t + 2], s.upper).box([-hx, H + PARAPET, t], [hx, H + PARAPET + 1, t + 2], s.trim);
    b.part('merlons');
    for (let i = 0; i < n; i++) {
      const a = Math.round(-hx + i * period + 1.5), c = Math.round(-hx + (i + 1) * period - 1.5);
      s.merlon.forEach((inset, k) => { if (c - a > 2 * inset) b.box([a + inset, H + PARAPET + k, t], [c - inset, H + PARAPET + k + 1, t + 2], k === s.merlon.length - 1 ? s.trim : s.upper); });
      if (i % 2 === 0) { const x = Math.floor((a + c) / 2); b.carve([x, H + 3, t], [x + 1, H + 7, t + 2]); }
    }
    b.part('parapet').op({ op: 'box', from: [-hx, H + PARAPET - 1, t], to: [hx, H + PARAPET, t + 2], tex: shaded(s.trim, 0.97), mode: 'paint' });
    if (p.banner && H >= 18) hangingCloth(b.part('banner'), 0, H - 6, t + (p.buttresses && bays % 2 ? 3 : 1), 4, Math.round(H * 0.42), s);
    if (s.decay) ruin(b, rng, s.decay, [hx - 2, t + 1], top, H - 2);
    b.anchor('guard', 'spawn', [0, H, 0], 0);
    return finish(b);
  },
});
