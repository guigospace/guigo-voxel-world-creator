/** Third-person camera: turns with the mouse, drifts behind her while she walks and never enters walls or the ground. In tight places (spiral stairs) it looks through her eyes. */
import * as THREE from 'three';

export class FollowCamera {
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 700);
  /** Radians: direction the camera looks at on the ground, same convention as the heading of the player. */
  yaw = 0;
  private pitch = 0.24;
  private wanted = 5;
  private distance = 5;
  /** True while there is no room behind her: hide her and see through her eyes. */
  close = false;
  private sinceDrag = 10;
  private readonly target = new THREE.Vector3();

  /** `blocked` tells whether a point is inside something solid. */
  constructor(private readonly blocked: (x: number, y: number, z: number) => boolean) {}

  look(dx: number, dy: number, zoom: number): void {
    if (dx || dy) this.sinceDrag = 0;
    this.yaw -= dx * 0.005;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.004, -0.25, 1.3);
    this.wanted = THREE.MathUtils.clamp(this.wanted * 1.12 ** zoom, 1.8, 30);
  }
  update(dt: number, x: number, y: number, z: number, heading: number, moving: boolean): void {
    this.sinceDrag += dt;
    if (moving && this.sinceDrag > 1.5) {
      const turn = Math.atan2(Math.sin(heading - this.yaw), Math.cos(heading - this.yaw));
      // not when she walks towards the camera: it would spin around
      if (Math.abs(turn) < 2.4) this.yaw += turn * (1 - Math.exp(-dt * 1.1));
    }
    this.target.set(x, y, z);
    const flat = Math.cos(this.pitch), dirX = -Math.sin(this.yaw) * flat, dirY = Math.sin(this.pitch), dirZ = -Math.cos(this.yaw) * flat;
    let free = 0.6;
    while (free < this.wanted && !this.blocked(x + dirX * (free + 0.3), y + dirY * (free + 0.3), z + dirZ * (free + 0.3))) free += 0.15;
    free = Math.min(free, this.wanted);
    // comes closer at once, goes back slowly
    this.distance = free < this.distance ? free : this.distance + (free - this.distance) * (1 - Math.exp(-dt * 4));
    // two limits, so it does not switch back and forth
    this.close = free < (this.close ? 1.7 : 1.15);
    if (this.close) {
      this.distance = free;
      this.camera.position.copy(this.target); this.camera.lookAt(x - dirX, y - dirY, z - dirZ);
      return;
    }
    this.camera.position.set(x + dirX * this.distance, y + dirY * this.distance, z + dirZ * this.distance);
    this.camera.lookAt(this.target);
  }
  resize(width: number, height: number): void { this.camera.aspect = width / height; this.camera.updateProjectionMatrix(); }
}
