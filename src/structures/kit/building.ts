import { BlueprintBuilder } from '../../core/builder.js';
import type { Rng } from '../../core/rng.js';
import type { Blueprint } from '../../core/types.js';
import { Facade, inset, intersect, type Rect, type Side } from './facade.js';
import { applyDecay } from './decay.js';
import type { InteriorRoom } from './rooms.js';
import type { RoofInfo } from './roofs.js';
import type { Style } from './style.js';

/** Storey height in voxels (2.8 m): 26 free + 2 of slab. */
export const STOREY = 28;
/** Voxel size used by every building. */
export const VOXEL = 0.1;
/** Height of the ground floor above the terrain, in voxels. */
export const PLINTH = 2;

export const CONDITIONS = ['new', 'worn', 'ruined'] as const;
export type Condition = (typeof CONDITIONS)[number];

/** Drawing order. Parts are sorted on `finish`, so calls can happen in any order. */
export const PART_ORDER = [
  'foundation', 'walls', 'gables', 'frame', 'roof', 'roof-trim', 'dormers', 'hollow', 'floors', 'partitions', 'stairs',
  'windows', 'doors', 'chimney', 'porch', 'balcony', 'trim', 'signs', 'lights', 'details', 'decay',
] as const;

/** A box of rooms: four walls and one or more storeys. Buildings are one or several masses. */
export interface Mass {
  id: string;
  /** Outer face of the walls. */
  rect: Rect;
  /** Room side of the walls. */
  inner: Rect;
  /** Walking surface of the lowest floor. */
  y: number;
  floors: number; storey: number;
  /** Top of the walls (= y + floors * storey). */
  top: number;
  wall: number;
  /** Highest voxel including the roof. */
  roofTop: number;
  /** Set by `roof`. */
  roof?: RoofInfo;
}
export interface Span { u0: number; u1: number; y0: number; y1: number }

/** Window (or upper door) in an outer wall, in voxels. `side` is where it looks to. */
export interface Opening { side: Side; area: Rect; y0: number; y1: number }

export interface KitOptions { name: string; rng: Rng; style: Style; condition?: Condition; /** Share of lit windows, 0..1. */ lit?: number }

/** State shared by the kit functions: builder, style, masses, reserved wall areas and rooms. */
export class BuildingKit {
  readonly b: BlueprintBuilder;
  readonly rng: Rng;
  readonly style: Style;
  readonly condition: Condition;
  readonly lit: number;
  readonly masses: Mass[] = [];
  readonly rooms: InteriorRoom[] = [];
  /** Stair openings: plan area and the floors they connect. */
  readonly wells: { area: Rect; from: number; to: number }[] = [];
  /** Every opening drawn, with the plan area it pierces; rooms use it to keep furniture away. */
  readonly openings: Opening[] = [];
  private readonly reserved = new Map<string, Span[]>();

  constructor(options: KitOptions) {
    this.b = new BlueprintBuilder(VOXEL, options.name);
    this.rng = options.rng; this.style = options.style; this.condition = options.condition ?? 'new';
    this.lit = this.condition === 'ruined' ? 0 : options.lit ?? 0.5;
  }
  /** Metres to voxels. */
  v(metres: number): number { return Math.round(metres / VOXEL); }

  /** Declares a mass, `x`/`z` being its centre. All in voxels; even sizes stay centred. */
  mass(o: { id?: string; width?: number; depth?: number; /** Instead of width, depth, x and z. */ rect?: Rect; x?: number; z?: number; y?: number; floors?: number; storey?: number; wall?: number; /** Reference planes only (round towers): ignored by coverage tests and by `finish`. */ virtual?: boolean }): Mass {
    const w = o.width ?? 60, d = o.depth ?? 60, x0 = (o.x ?? 0) - Math.floor(w / 2), z0 = (o.z ?? 0) - Math.floor(d / 2), y = o.y ?? PLINTH, floors = o.floors ?? 1, storey = o.storey ?? STOREY, wall = o.wall ?? 2;
    const rect = o.rect ?? { x0, z0, x1: x0 + w, z1: z0 + d }, top = y + floors * storey;
    const m: Mass = { id: o.id ?? (this.masses.length ? `wing-${this.masses.length}` : 'main'), rect, inner: inset(rect, wall), y, floors, storey, top, wall, roofTop: top };
    if (!o.virtual) this.masses.push(m);
    return m;
  }
  /** Selects the part and returns the drawing plane of a side. */
  facade(m: Mass, side: Side, part?: string): Facade { if (part) this.b.part(part); return new Facade(this.b, m.rect, side); }
  /** Same, on the room side of the wall: negative d goes into the room. */
  innerFacade(m: Mass, side: Side, part?: string): Facade { if (part) this.b.part(part); return new Facade(this.b, m.inner, side); }

  /** Marks a wall area as taken (door, sign, chimney), so frames and windows avoid it. */
  reserve(m: Mass, side: Side, span: Span): void {
    const key = `${m.id}/${side}`; this.reserved.set(key, [...(this.reserved.get(key) ?? []), span]);
  }
  /** True when nothing is reserved there and no other mass covers it. */
  isFree(m: Mass, side: Side, s: Span): boolean {
    if ((this.reserved.get(`${m.id}/${side}`) ?? []).some((r) => r.u0 < s.u1 && r.u1 > s.u0 && r.y0 < s.y1 && r.y1 > s.y0)) return false;
    const area = new Facade(this.b, m.rect, side).area(s.u0, s.u1, 0, 3);
    return !this.masses.some((o) => o !== m && s.y0 < o.roofTop && s.y1 > o.y && intersect(o.rect, area));
  }

  /** Sorts the parts, clears roofs that enter rooms of other masses, applies the condition and returns the blueprint. */
  finish(): Blueprint {
    for (const a of this.masses) for (const o of this.masses) {
      if (a === o || o.y >= a.top || o.top <= a.y) continue;
      const r = intersect(a.inner, inset(o.rect, -8));
      if (r) this.b.part('hollow').carve([r.x0, a.y, r.z0], [r.x1, a.top - 1, r.z1]);
    }
    if (this.condition !== 'new') applyDecay(this);
    const bp = this.b.done(), order = (n: string): number => { const i = (PART_ORDER as readonly string[]).indexOf(n); return i < 0 ? PART_ORDER.length - 2 : i; };
    bp.parts = bp.parts.filter((p) => p.ops.length).sort((p, q) => order(p.name) - order(q.name));
    return JSON.parse(JSON.stringify(bp)) as Blueprint; // plain data: no -0 nor undefined
  }
}
