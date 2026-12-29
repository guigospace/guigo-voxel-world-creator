import { rotate2 } from '../../core/math.js';
import type { Rng } from '../../core/rng.js';
import type { ComposeContext, JsonValue, SceneNode, Vec2 } from '../../core/types.js';
import { distanceToOutline, edgeLength, edgeRotation, insideOutline, pointOn, slotCorners, slotsOverlap, tidy, type Outline, type Slot } from './geometry.js';
import type { TowerSpot } from './perimeter.js';

export interface YardOptions {
  ctx: ComposeContext;
  rng: Rng;
  /** Axis of the surrounding wall, its half thickness and its towers. */
  outline: Outline;
  half: number;
  towers: readonly TowerSpot[];
  /** Walls inside the yard (inner ring of a concentric fortress). */
  hole?: { outline: Outline; half: number };
}
export interface PlaceOptions { params?: Record<string, JsonValue>; id?: string; tags?: string[] }

/** Places pieces inside a walled yard without overlaps, keeping lanes of 1.2 m between them. */
export class Yard {
  readonly nodes: SceneNode[] = [];
  readonly slots: Slot[] = [];
  private readonly count = new Map<string, number>();
  constructor(private readonly o: YardOptions) {}

  /** Keeps an area free (roads, gatehouses). */
  reserve(slot: Slot): void { this.slots.push(slot); }

  /** True when the rectangle is inside the yard and touches nothing. `lane` = free distance to the walls. */
  fits(slot: Slot, lane = 1.2, gap = 1.2): boolean {
    const { outline, half, towers, hole } = this.o, corners = slotCorners(slot);
    for (let i = 0; i < 4; i++) {
      const a = corners[i]!, b = corners[(i + 1) % 4]!, l = edgeLength(a, b), n = Math.max(1, Math.ceil(l));
      for (let k = 0; k < n; k++) {
        const [x, z] = pointOn(a, b, (k * l) / n);
        if (!insideOutline(outline, x, z) || distanceToOutline(outline, x, z) < half + lane) return false;
        if (towers.some((t) => Math.hypot(t.x - x, t.z - z) < t.radius + 0.4 + Math.min(lane, 1))) return false;
        if (hole && (insideOutline(hole.outline, x, z) || distanceToOutline(hole.outline, x, z) < hole.half + lane)) return false;
      }
    }
    return !this.slots.some((s) => slotsOverlap(slot, s, gap));
  }
  size(asset: string, params: Record<string, JsonValue> = {}): { width: number; depth: number } | null { return this.o.ctx.footprintOf(asset, params); }

  put(asset: string, slot: Slot, o: PlaceOptions = {}): SceneNode {
    const base = o.id ?? asset, n = (this.count.get(base) ?? 0) + 1;
    this.count.set(base, n); this.slots.push(slot);
    const node: SceneNode = { id: `${base}-${n}`, asset, params: { seed: ((n - 1) % 3) + 1, ...o.params }, position: [tidy(slot.x, 3), 0, tidy(slot.z, 3)], rotation: tidy(((slot.rotation % 360) + 360) % 360, 3), snap: true, ...(o.tags ? { tags: o.tags } : {}) };
    this.nodes.push(node);
    return node;
  }
  /** Puts the piece at a point if it fits. */
  at(asset: string, x: number, z: number, rotation: number, o: PlaceOptions = {}, gap = 0.5): boolean {
    const f = this.size(asset, o.params);
    if (!f) return false;
    const slot: Slot = { x, z, width: f.width, depth: f.depth, rotation };
    if (!this.fits(slot, 0.4, gap)) return false;
    this.put(asset, slot, o);
    return true;
  }
  /** Building with its back to the wall, looking into the yard. Snug against corners and neighbours. */
  alongWall(asset: string, o: PlaceOptions = {}): boolean {
    const f = this.size(asset, o.params);
    if (!f) return false;
    const { outline, half, rng } = this.o;
    let best: Slot | null = null, bestScore = Infinity;
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length]!, L = edgeLength(a, b), r = edgeRotation(a, b), taste = rng.range(0, 9), d = half + 1.3 + f.depth / 2;
      for (let at = f.width / 2; at <= L - f.width / 2; at += 1) {
        const p = pointOn(a, b, at), [nx, nz] = rotate2(0, -d, r), slot: Slot = { x: p[0] + nx, z: p[1] + nz, width: f.width, depth: f.depth, rotation: r + 180 };
        const near = Math.min(at, L - at, ...this.slots.map((s) => Math.hypot(s.x - slot.x, s.z - slot.z) - s.width / 2)), score = near + taste;
        if (score < bestScore && this.fits(slot)) { best = slot; bestScore = score; }
      }
    });
    if (!best) return false;
    this.put(asset, best, o);
    return true;
  }
  /** Free position anywhere; `face` turns the front towards a point, otherwise a multiple of 90 degrees. */
  scatter(asset: string, o: PlaceOptions = {}, face?: Vec2, tries = 40): boolean {
    const f = this.size(asset, o.params);
    if (!f) return false;
    const { outline, rng } = this.o, xs = outline.map((p) => p[0]), zs = outline.map((p) => p[1]);
    for (let i = 0; i < tries; i++) {
      const x = rng.range(Math.min(...xs), Math.max(...xs)), z = rng.range(Math.min(...zs), Math.max(...zs));
      const rotation = face ? Math.round((Math.atan2(face[0] - x, face[1] - z) * 180) / Math.PI / 15) * 15 : rng.int(0, 3) * 90, slot: Slot = { x, z, width: f.width, depth: f.depth, rotation };
      if (this.fits(slot)) { this.put(asset, slot, o); return true; }
    }
    return false;
  }
  /** Row of small pieces side by side (training ground, tents). Returns how many were placed. */
  row(asset: string, amount: number, spacing: number, o: PlaceOptions = {}, variants: Record<string, JsonValue>[] = []): number {
    const f = this.size(asset, o.params);
    if (!f) return 0;
    const { outline, rng } = this.o, xs = outline.map((p) => p[0]), zs = outline.map((p) => p[1]), step = Math.max(spacing, f.width + 0.6);
    for (let n = amount; n > 0; n--) for (let i = 0; i < 30; i++) {
      const slot: Slot = { x: rng.range(Math.min(...xs), Math.max(...xs)), z: rng.range(Math.min(...zs), Math.max(...zs)), width: (n - 1) * step + f.width, depth: f.depth, rotation: rng.int(0, 3) * 90 };
      if (!this.fits(slot)) continue;
      for (let k = 0; k < n; k++) { const [dx, dz] = rotate2((k - (n - 1) / 2) * step, 0, slot.rotation); this.put(asset, { x: slot.x + dx, z: slot.z + dz, width: f.width, depth: f.depth, rotation: slot.rotation }, { ...o, params: { ...o.params, ...(variants[k % Math.max(1, variants.length)] ?? {}) } }); }
      return n;
    }
    return 0;
  }
  /** True when the straight line crosses no piece (except the ones listed). */
  clear(a: Vec2, b: Vec2, except: Slot[] = []): boolean {
    const l = edgeLength(a, b), n = Math.max(1, Math.ceil(l));
    for (let k = 0; k <= n; k++) { const p = pointOn(a, b, (k * l) / n), dot: Slot = { x: p[0], z: p[1], width: 1, depth: 1, rotation: 0 }; if (this.slots.some((s) => !except.includes(s) && slotsOverlap(dot, s))) return false; }
    return true;
  }
}
