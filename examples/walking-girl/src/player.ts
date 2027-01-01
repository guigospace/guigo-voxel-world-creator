/** Movement: walking, running, jumping, stairs, slopes and swimming. No Three.js here. */
import type { CollisionWorld, Terrain } from 'guigo-voxel-world-creator';
import type { Motion } from './girl.js';

export interface Intent {
  /** Wanted direction on the ground, length 0 to 1. */
  x: number; z: number;
  run: boolean; jump: boolean;
  /** Wants to stay low. Under something low she stays crouched anyway. */
  crouch?: boolean;
}
/** What she needs to know about the ground; a `Terrain` is one. */
export type Ground = Pick<Terrain, 'spec' | 'height' | 'floorBelow' | 'ceilingAbove' | 'waterSurface'>;
const CRAWL = 0.95, WALK = 1.7, RUN = 4.2, SWIM = 1.6, JUMP = 5.4, GRAVITY = 15;
/** Height while crouched, as a part of the standing height. */
const LOW = 0.86;
/** Part of her height that stays under water: the stroke leans the body forward, so the head comes out. */
const FLOAT = 0.3;
const RADIUS = 0.26, STEP = 0.45, TERRAIN_STEP = 0.6, EDGE = 1.5;

export class Player {
  x = 0; y = 0; z = 0;
  /** Radians; 0 looks at +Z. */
  heading = 0;
  /** Height used to draw: glides over steps instead of snapping. */
  smoothY = 0;
  /** Horizontal speed that really happened, in m/s. */
  speed = 0;
  swimming = false;
  crouching = false;
  private pace = 0;
  private fall = 0;
  private grounded = true;

  constructor(private readonly terrain: Ground, private readonly solids: CollisionWorld, private readonly height: number) {}

  /** Metres from the feet to the top of the head right now. */
  get tall(): number { return this.crouching ? this.height * LOW : this.height; }
  get motion(): Motion {
    if (this.swimming) return 'Swim';
    if (!this.grounded) return 'JumpAir';
    if (this.crouching) return this.speed < 0.2 ? 'Crouch' : 'CrouchWalk';
    return this.speed < 0.25 ? 'Idle' : this.speed > (WALK + RUN) / 2 ? 'Run' : 'Walk';
  }

  placeAt(x: number, z: number, heading: number): void {
    [this.x, this.z] = this.solids.pushOut(x, z, RADIUS, this.terrain.height(x, z) + STEP, this.terrain.height(x, z) + this.height);
    this.y = this.smoothY = this.floor(this.x, this.z, this.terrain.height(this.x, this.z) + STEP);
    this.heading = heading; this.pace = this.fall = 0;
  }

  update(dt: number, intent: Intent): void {
    this.crouching = !this.swimming && this.grounded && (Boolean(intent.crouch) || (this.crouching && !this.canStand()));
    const strength = Math.min(1, Math.hypot(intent.x, intent.z)), top = this.swimming ? SWIM : this.crouching ? CRAWL : intent.run ? RUN : WALK;
    this.pace += (strength * top - this.pace) * (1 - Math.exp(-dt * 10));
    if (strength > 0.05) {
      const wanted = Math.atan2(intent.x, intent.z), turn = Math.atan2(Math.sin(wanted - this.heading), Math.cos(wanted - this.heading));
      this.heading += turn * (1 - Math.exp(-dt * 11));
    }
    const fromX = this.x, fromZ = this.z;
    this.advance(Math.sin(this.heading) * this.pace * dt, Math.cos(this.heading) * this.pace * dt);
    this.speed = dt > 0 ? Math.hypot(this.x - fromX, this.z - fromZ) / dt : 0;
    this.settle(dt, intent.jump && !this.crouching);
    this.smoothY = this.grounded || this.swimming ? this.smoothY + (this.y - this.smoothY) * (1 - Math.exp(-dt * 14)) : this.y;
  }

  private canStand(): boolean { return Math.min(this.solids.ceiling(this.x, this.z, RADIUS, this.y + STEP), this.terrain.ceilingAbove(this.x, this.y + STEP, this.z)) >= this.y + this.height; }

  private advance(dx: number, dz: number): void {
    const climb = this.swimming ? 1.3 : TERRAIN_STEP, free = (x: number, z: number): boolean => {
      const { size } = this.terrain.spec;
      return Math.abs(x) < size[0] / 2 - EDGE && Math.abs(z) < size[1] / 2 - EDGE && this.terrain.floorBelow(x, this.y + STEP, z) - this.y <= climb;
    };
    // one axis at a time, so she slides along cliffs
    let x = free(this.x + dx, this.z) ? this.x + dx : this.x, z = free(x, this.z + dz) ? this.z + dz : this.z;
    [x, z] = this.solids.pushOut(x, z, RADIUS, this.y + STEP, this.y + this.tall);
    if (free(x, z)) { this.x = x; this.z = z; }
  }

  private settle(dt: number, jump: boolean): void {
    const floor = this.floor(this.x, this.z, this.y + STEP), surface = this.terrain.waterSurface(this.x, this.z), float = (surface ?? 0) - this.height * FLOAT;
    // wades until the water reaches the chest; once swimming, until the feet touch the ground
    this.swimming = surface !== null && this.y <= float + 0.12 && (this.swimming ? floor < float : surface - floor > this.height * 0.6);
    if (this.swimming) { this.y += (float - this.y) * (1 - Math.exp(-dt * 8)); this.fall = 0; this.grounded = false; return; }
    if (this.grounded && jump) { this.fall = -JUMP; this.grounded = false; }
    // small drops are steps, not falls
    if (this.grounded && this.y - floor <= TERRAIN_STEP) { this.y = floor; return; }
    this.fall += GRAVITY * dt;
    // the head stops at ceilings
    if (this.fall < 0 && this.y + this.height - this.fall * dt > Math.min(this.solids.ceiling(this.x, this.z, RADIUS * 0.6, this.y + this.height - 0.1), this.terrain.ceilingAbove(this.x, this.y + STEP, this.z))) this.fall = 0;
    // jumping against a bank must not sink into it
    this.y = Math.max(this.y - this.fall * dt, this.terrain.floorBelow(this.x, this.y + STEP, this.z));
    this.grounded = this.fall >= 0 && this.y <= floor;
    if (this.grounded) { this.y = floor; this.fall = 0; }
  }
  private floor(x: number, z: number, limit: number): number { return Math.max(this.terrain.floorBelow(x, limit, z), this.solids.support(x, z, RADIUS * 0.6, limit)); }
}
