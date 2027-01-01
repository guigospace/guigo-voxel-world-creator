/** Big single models (a cavern, a city wall) cut into blocks, so the camera only pays for the blocks it sees. */
import { Box3, BufferAttribute, BufferGeometry, Mesh, Sphere, Vector3 } from 'three';
import type { ModelGeometry } from './geometry-store.js';
import { modelMaterials } from './motion.js';

/** One geometry per block with faces in it. They share the vertices of the original; only the lists of triangles are new. */
export function splitGeometry(g: BufferGeometry, size: number): Map<string, BufferGeometry> {
  const index = g.getIndex()!, p = g.getAttribute('position'), groups = g.groups.length ? g.groups : [{ start: 0, count: index.count, materialIndex: 0 }];
  const blocks = new Map<string, { box: Box3; faces: Map<number, number[]> }>(), out = new Map<string, BufferGeometry>(), v = new Vector3();
  for (const s of groups) for (let i = s.start; i < s.start + s.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2), cell = (get: (n: number) => number): number => Math.floor((Math.min(get(a), get(b), get(c)) + Math.max(get(a), get(b), get(c))) / 2 / size);
    const key = `${cell((n) => p.getX(n))},${cell((n) => p.getY(n))},${cell((n) => p.getZ(n))}`, material = s.materialIndex ?? 0;
    let block = blocks.get(key);
    if (!block) blocks.set(key, block = { box: new Box3(), faces: new Map() });
    let list = block.faces.get(material);
    if (!list) block.faces.set(material, list = []);
    list.push(a, b, c);
    for (const n of [a, b, c]) block.box.expandByPoint(v.fromBufferAttribute(p, n));
  }
  for (const [key, { box, faces }] of blocks) {
    const part = new BufferGeometry(), all = new Uint32Array([...faces.values()].reduce((n, l) => n + l.length, 0));
    for (const name of Object.keys(g.attributes)) part.setAttribute(name, g.getAttribute(name));
    let start = 0;
    for (const [material, list] of faces) { all.set(list, start); part.addGroup(start, list.length, material); start += list.length; }
    part.setIndex(new BufferAttribute(all, 1)); part.boundingBox = box; part.boundingSphere = box.getBoundingSphere(new Sphere());
    out.set(key, part);
  }
  return out;
}

interface Block { box: Box3; near: Mesh | null; far: Mesh | null }
const EYE = new Vector3();
/** Fills an empty mesh with the blocks of a model and chooses between full detail and the simplified level (factor 2) for each. */
export class Chunks {
  private readonly blocks = new Map<string, Block>();
  /** `reach` = metres with full detail, at scale 1. */
  constructor(private readonly root: Mesh, g: ModelGeometry, size: number, private readonly reach: number) {
    for (const [factor, level] of [[1, 'near'], [2, 'far']] as const) {
      const whole = g.levels.get(factor);
      if (!whole?.getIndex()) continue;
      const materials = modelMaterials(whole, g.voxelSize * factor);
      for (const [key, geometry] of splitGeometry(whole, size)) {
        const mesh = new Mesh(geometry, materials);
        mesh.name = `${root.name} ${key}`; mesh.castShadow = root.castShadow; mesh.receiveShadow = true; mesh.visible = factor === 1; root.add(mesh);
        const block = this.blocks.get(key);
        if (block) { block[level] = mesh; block.box.union(geometry.boundingBox!); } else this.blocks.set(key, { box: geometry.boundingBox!.clone(), near: null, far: null, [level]: mesh });
      }
    }
  }
  get size(): number { return this.blocks.size; }
  update(eye: Vector3): void {
    this.root.updateWorldMatrix(true, false);
    const at = this.root.worldToLocal(EYE.copy(eye));
    for (const b of this.blocks.values()) {
      if (!b.far && !b.near) continue;
      // a margin, so a block at the limit does not flicker between the two
      const d = b.box.distanceToPoint(at), far = d > this.reach * (b.near?.visible === false ? 0.94 : 1);
      if (b.near) b.near.visible = !far;
      if (b.far) b.far.visible = far;
    }
  }
  dispose(): void { for (const b of this.blocks.values()) { for (const m of [b.near, b.far]) if (m) { m.removeFromParent(); m.geometry.dispose(); } } this.blocks.clear(); }
}
