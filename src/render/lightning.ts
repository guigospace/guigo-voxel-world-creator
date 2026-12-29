/** Lightning: a jagged bolt far away and a flash that lights everything. */
import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';

const UP = new Vector3(0, 1, 0), SEGMENTS = 26;
export class Lightning {
  readonly group = new Group();
  /** Brightness of the flash, 0 to 1. */
  flash = 0;
  private readonly bolt = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: new Color('#eaf1ff'), fog: false }), SEGMENTS);
  private age = Infinity;
  private wait = 3;
  constructor() { this.group.name = 'lightning'; this.bolt.visible = false; this.bolt.frustumCulled = false; this.bolt.raycast = () => {}; this.group.add(this.bolt); }
  /** `rate` = flashes per minute. Returns the distance in metres when one strikes. */
  update(dt: number, eye: Vector3, rate: number): number | null {
    this.age += dt;
    // two quick flickers
    this.flash = this.age < 0.09 ? 1 : this.age < 0.16 ? 0.25 : this.age < 0.5 ? 0.8 * (1 - (this.age - 0.16) / 0.34) : 0;
    this.bolt.visible = this.age < 0.32;
    if (rate < 0.5) return null;
    this.wait -= dt;
    return this.wait > 0 ? null : this.strike(eye, (60 / rate) * (0.4 + Math.random() * 1.2));
  }
  strike(eye: Vector3, next = 5): number {
    this.wait = next; this.age = 0;
    const a = Math.random() * Math.PI * 2, far = 60 + Math.random() * 90, at = new Vector3(eye.x + Math.sin(a) * far, 95, eye.z + Math.cos(a) * far), foot = eye.y - 6, m = new Matrix4(), q = new Quaternion(), to = new Vector3(), dir = new Vector3();
    let n = 0;
    const branch = (from: Vector3, end: number, parts: number, width: number, spread: number): void => {
      const p = from.clone(), drop = (from.y - end) / parts;
      for (let i = 0; i < parts && n < SEGMENTS; i++) {
        to.set(p.x + (Math.random() - 0.5) * spread, p.y - drop, p.z + (Math.random() - 0.5) * spread); dir.subVectors(to, p);
        const length = dir.length(); q.setFromUnitVectors(UP, dir.normalize());
        this.bolt.setMatrixAt(n++, m.compose(p.clone().add(to).multiplyScalar(0.5), q, new Vector3(width, length * 1.04, width)));
        p.copy(to);
        if (width > 0.5 && i > 2 && Math.random() < 0.22) branch(p, p.y - 22, 4, 0.3, 11);
      }
    };
    branch(at, foot, 12, 0.7, 10);
    this.bolt.count = n; this.bolt.instanceMatrix.needsUpdate = true;
    return far;
  }
  dispose(): void { this.group.removeFromParent(); this.bolt.geometry.dispose(); (this.bolt.material as MeshBasicMaterial).dispose(); this.bolt.dispose(); }
}
