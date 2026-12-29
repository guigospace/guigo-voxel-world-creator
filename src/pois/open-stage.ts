import type { ComposeContext, JsonValue, SceneNode, TerrainEdit, TextureRef } from '../core/types.js';
import { biomeKit, type SITE_BIOMES } from './biomes.js';
import type { Condition } from './conditions.js';
import { nearPath, overlaps, rectAt, type Rect } from './paths.js';
import { Ids, prepare, type SiteEnv } from './place.js';

const r2 = (n: number): number => Math.round(n * 100) / 100 + 0;
type Params = Record<string, JsonValue>;
interface PutOptions { y?: number; /** Placed even when it overlaps something. */ force?: boolean; id?: string; tags?: string[] }

/** Free placement on open ground without overlaps, for sites that are not made of slots (circles, wrecks, battlefields). */
export class OpenStage {
  readonly nodes: SceneNode[] = [];
  readonly terrain: TerrainEdit[] = [];
  readonly env: SiteEnv;
  private readonly gap: number;
  private readonly ids = new Ids();
  private readonly taken: Rect[] = [];
  /** `half`: nothing goes beyond |x|, |z| = half metres. */
  constructor(readonly ctx: ComposeContext, readonly half: number, o: { condition?: Condition; biome?: (typeof SITE_BIOMES)[number]; color?: TextureRef; /** Free metres between pieces (0.05); negative lets them touch. */ gap?: number } = {}) {
    this.gap = o.gap ?? 0.05;
    this.env = { ctx, kit: biomeKit(o.biome ?? 'auto', ctx.ground), condition: o.condition ?? 'kept', own: {}, color: o.color ?? 'cloth_red' };
  }
  put(asset: string, params: Params, x: number, z: number, rotation = 0, o: PutOptions = {}): boolean {
    const use = prepare(this.env, asset, params, this.ctx.rng), f = use && this.ctx.footprintOf(use.asset, use.params); if (!use || !f) return false;
    const a = (rotation * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), w = c * f.width + s * f.depth, d = s * f.width + c * f.depth, rect = rectAt(x, z, w, d);
    if (Math.abs(x) + w / 2 > this.half + 0.01 || Math.abs(z) + d / 2 > this.half + 0.01 || (!o.force && this.taken.some((t) => overlaps(t, rect, this.gap)))) return false;
    this.taken.push(rect);
    const rot = ((Math.round(rotation) % 360) + 360) % 360;
    this.nodes.push({ id: this.ids.next(o.id ?? asset), asset: use.asset, params: use.params, position: [r2(x), r2(o.y ?? 0), r2(z)], ...(rot ? { rotation: rot } : {}), snap: true, ...(o.tags ? { tags: o.tags } : {}) });
    return true;
  }
  /** Keeps a rectangle free. */
  keep(x: number, z: number, w: number, d: number): void { this.taken.push(rectAt(x, z, w, d)); }
  /** Up to `n` pieces at random points between two distances from [cx, cz], away from `path`. Returns how many were placed. */
  scatter(n: number, pick: () => [string, Params?], o: { min?: number; max?: number; cx?: number; cz?: number; avoid?: [number, number][]; step?: number }): number {
    const { rng } = this.ctx; let done = 0;
    for (let i = 0; i < n; i++) {
      const [asset, params] = pick();
      for (let t = 0; t < 10; t++) {
        const a = rng.range(0, Math.PI * 2), r = Math.sqrt(rng.range(((o.min ?? 0) / this.half) ** 2, ((o.max ?? this.half) / this.half) ** 2)) * this.half, x = (o.cx ?? 0) + Math.sin(a) * r, z = (o.cz ?? 0) + Math.cos(a) * r;
        if (o.avoid && nearPath(x, z, o.avoid, 1.6)) continue;
        if (this.put(asset, params ?? {}, x, z, rng.int(0, 360 / (o.step ?? 45) - 1) * (o.step ?? 45))) { done++; break; }
      }
    }
    return done;
  }
  /** Plants and rocks of the biome, outside `min`. */
  wild(n: number, min: number, avoid?: [number, number][]): void { this.scatter(n, () => { const w = this.ctx.rng.weighted(this.env.kit.wild.map((k) => [k, k.weight] as const)); return [w.asset, w.params ?? {}]; }, { min, max: this.half * 1.3, ...(avoid ? { avoid } : {}), step: 90 }); }
  circle(radius: number, texture: TextureRef, x = 0, z = 0, falloff = 1): void { this.terrain.push({ type: 'paint', area: { shape: 'circle', x: r2(x), z: r2(z), radius: r2(radius) }, texture, falloff }); }
  /** Softens the relief; `keep` = share of the slope that stays. */
  flatten(radius: number, keep = 0.4): void { this.terrain.push({ type: 'flatten', area: { shape: 'circle', x: 0, z: 0, radius: r2(radius) }, falloff: 'auto', keep }); }
  path(points: [number, number][], width: number, texture: TextureRef = this.env.kit.path): void { this.terrain.push({ type: 'path', points: points.map(([x, z]) => [r2(x), r2(z)]), width, texture }); }
}
