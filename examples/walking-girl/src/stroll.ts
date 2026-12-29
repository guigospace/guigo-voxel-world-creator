/** Walks back and forth along a road when nobody is at the controls. */
import type { Point } from './world.js';

export class Stroll {
  private next = 1;
  private direction = 1;
  private closest = Infinity;
  private stuck = 0;
  constructor(private readonly road: readonly Point[]) {}

  /** After walking around freely: continue from the nearest point of the road. */
  resume(x: number, z: number): void {
    const far = (p: Point): number => Math.hypot(p[0] - x, p[1] - z);
    this.next = this.road.reduce((best, p, i) => (far(p) < far(this.road[best]!) ? i : best), 0);
    this.closest = Infinity;
  }
  steer(x: number, z: number, dt: number): { x: number; z: number; jump: boolean } {
    const target = this.road[this.next]!, dx = target[0] - x, dz = target[1] - z, distance = Math.hypot(dx, dz);
    if (distance < this.closest - 0.05) { this.closest = distance; this.stuck = 0; } else this.stuck += dt;
    const jump = this.stuck > 1 && this.stuck - dt <= 1;
    if (distance < 0.6 || this.stuck > 2.5) this.advance();
    return { x: dx / (distance || 1), z: dz / (distance || 1), jump };
  }
  private advance(): void {
    if (this.next + this.direction < 0 || this.next + this.direction >= this.road.length) this.direction *= -1;
    this.next += this.direction; this.closest = Infinity; this.stuck = 0;
  }
}
