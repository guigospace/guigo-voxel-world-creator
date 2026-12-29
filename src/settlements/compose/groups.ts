import type { SceneNode, TerrainEdit, Vec2 } from '../../core/types.js';
import { round } from '../layout/index.js';
import type { Piece } from './accept.js';

export interface PlaceOptions { rotation?: number; y?: number; snap?: boolean; tags?: string[]; name?: string }

/** Group of the final composition: an AI can move or delete all of it at once. */
class Group {
  readonly nodes: SceneNode[] = []; readonly terrain: TerrainEdit[] = [];
  constructor(readonly id: string, readonly name: string, readonly at: Vec2, readonly tags: string[]) {}
}
const shift = (e: TerrainEdit, x: number, z: number): TerrainEdit => {
  const p2 = (p: Vec2): Vec2 => [round(p[0] - x), round(p[1] - z)];
  if (e.type === 'path' || e.type === 'river') return { ...e, points: e.points.map(p2) };
  if (e.type === 'cave') return { ...e, points: e.points.map((p) => [p[0] - x, p[1], p[2] - z]), origin: { ...e.origin, x: (e.origin?.x ?? 0) - x, z: (e.origin?.z ?? 0) - z } };
  if (e.type === 'tunnel') return { ...e, points: e.points.map((p) => [p[0] - x, p[1], p[2] - z]) };
  if (e.type === 'pads') return { ...e, pads: e.pads.map((p) => ({ ...p, x: round(p.x - x), z: round(p.z - z) })) };
  return { ...e, area: e.area.shape === 'polygon' ? { ...e.area, points: e.area.points.map(p2) } : { ...e.area, x: round(e.area.x - x), z: round(e.area.z - z) } };
};

/** Collects pieces in settlement coordinates and returns group nodes with relative children. */
export class Groups {
  private readonly groups = new Map<string, Group>();
  private readonly counts = new Map<string, number>();

  open(id: string, name: string, at: Vec2, tags: string[]): void { if (!this.groups.has(id)) this.groups.set(id, new Group(id, name, [round(at[0], 0.5), round(at[1], 0.5)], tags)); }
  /** Next id with this prefix, unique in the whole settlement: house-1, house-2... */
  nextId(prefix: string): string { const n = (this.counts.get(prefix) ?? 0) + 1; this.counts.set(prefix, n); return `${prefix}-${n}`; }
  place(group: string, id: string, piece: Piece, x: number, z: number, o: PlaceOptions = {}): void {
    const g = this.groups.get(group)!;
    g.nodes.push({
      id, ...(o.name ? { name: o.name } : {}), asset: piece.asset, params: { ...piece.params }, position: [round(x - g.at[0]), round(o.y ?? 0), round(z - g.at[1])],
      ...(o.rotation ? { rotation: round(o.rotation) } : {}), ...(o.snap === false ? {} : { snap: true }), ...(o.tags?.length ? { tags: o.tags } : {}),
    });
  }
  edit(group: string, e: TerrainEdit): void { const g = this.groups.get(group)!; g.terrain.push(shift(e, g.at[0], g.at[1])); }
  nodes(): SceneNode[] {
    return [...this.groups.values()].filter((g) => g.nodes.length || g.terrain.length).map((g) => ({
      id: g.id, name: g.name, position: [g.at[0], 0, g.at[1]], tags: g.tags, children: g.nodes, ...(g.terrain.length ? { terrain: g.terrain } : {}),
    }));
  }
}
