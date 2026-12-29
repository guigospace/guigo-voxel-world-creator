import type { Obb } from './types.js';
import { obbOverlap } from './geometry.js';

const CELL = 12;
interface Entry { box: Obb; tag: string }

/** Placed rectangles with exact overlap tests and a coarse grid to keep them fast. */
export class Occupancy {
  private readonly cells = new Map<string, Entry[]>();
  readonly entries: Entry[] = [];

  add(box: Obb, tag = 'solid'): void {
    const e = { box, tag };
    this.entries.push(e);
    this.visit(box, 0, (k) => { const list = this.cells.get(k); if (list) list.push(e); else this.cells.set(k, [e]); return false; });
  }
  /** True when the rectangle keeps `gap` metres from everything already placed (`ignore` skips entries by tag). */
  free(box: Obb, gap = 0, ignore?: (tag: string) => boolean): boolean {
    return !this.visit(box, gap, (k) => (this.cells.get(k) ?? []).some((e) => !ignore?.(e.tag) && obbOverlap(box, e.box, gap)));
  }
  private visit(box: Obb, gap: number, fn: (key: string) => boolean): boolean {
    const r = Math.hypot(box.width, box.depth) / 2 + Math.max(0, gap);
    for (let i = Math.floor((box.x - r) / CELL); i <= Math.floor((box.x + r) / CELL); i++)
      for (let j = Math.floor((box.z - r) / CELL); j <= Math.floor((box.z + r) / CELL); j++) if (fn(`${i},${j}`)) return true;
    return false;
  }
}
