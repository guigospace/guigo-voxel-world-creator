/** Minimal binary glTF 2.0 writer. Knows nothing about voxels. */
type Json = Record<string, unknown>;
export const COMPONENT = { UNSIGNED_SHORT: 5123, UNSIGNED_INT: 5125, FLOAT: 5126 } as const;
export type GLBArray = Float32Array | Uint16Array | Uint32Array;
export interface GLBNode {
  name?: string; mesh?: number; translation?: number[]; rotation?: number[]; scale?: number[]; children?: number[]; extras?: Json;
}
export interface GLBPrimitive { attributes: Record<string, number>; indices: number; material: number }

export class GLBWriter {
  private readonly chunks: Uint8Array[] = [];
  private length = 0;
  private readonly json = {
    accessors: [] as Json[], bufferViews: [] as Json[], meshes: [] as Json[], materials: [] as Json[], nodes: [] as Json[],
  };
  private readonly extensions = new Set<string>();

  /** Adds a typed array as one accessor and returns its index. `target` 34962 = vertices, 34963 = indices. */
  accessor(data: GLBArray, type: 'SCALAR' | 'VEC3' | 'VEC4', options: { target: 34962 | 34963; normalized?: boolean; bounds?: boolean }): number {
    const size = type === 'SCALAR' ? 1 : type === 'VEC3' ? 3 : 4, count = data.length / size;
    if (!Number.isInteger(count) || !count) throw new Error('GLB accessor needs complete, non-empty elements');
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength), view = this.json.bufferViews.length;
    this.json.bufferViews.push({ buffer: 0, byteOffset: this.length, byteLength: bytes.length, target: options.target });
    this.push(bytes);
    const componentType = data instanceof Float32Array ? COMPONENT.FLOAT : data instanceof Uint16Array ? COMPONENT.UNSIGNED_SHORT : COMPONENT.UNSIGNED_INT;
    const accessor: Json = { bufferView: view, componentType, count, type, ...(options.normalized ? { normalized: true } : {}) };
    if (options.bounds) {
      const min = new Array<number>(size).fill(Infinity), max = new Array<number>(size).fill(-Infinity);
      for (let i = 0; i < data.length; i++) { const c = i % size, v = data[i]!; if (v < min[c]!) min[c] = v; if (v > max[c]!) max[c] = v; }
      Object.assign(accessor, { min, max });
    }
    return this.json.accessors.push(accessor) - 1;
  }
  mesh(name: string, primitives: GLBPrimitive[]): number { return this.json.meshes.push({ name, primitives }) - 1; }
  material(material: Json): number {
    for (const e of Object.keys((material.extensions as Json | undefined) ?? {})) this.extensions.add(e);
    return this.json.materials.push(material) - 1;
  }
  node(node: GLBNode): number { return this.json.nodes.push(node as Json) - 1; }

  /** Assembles the file. `roots` are the nodes of the default scene. */
  finish(roots: number[], info: { name: string; generator: string; extras?: Json }): Uint8Array {
    const { accessors, bufferViews, meshes, materials, nodes } = this.json;
    const gltf: Json = {
      asset: { version: '2.0', generator: info.generator }, scene: 0,
      // empty arrays are not allowed by the specification
      scenes: [{ name: info.name, ...(roots.length ? { nodes: roots } : {}), ...(info.extras ? { extras: info.extras } : {}) }],
      ...Object.fromEntries(Object.entries({ nodes, meshes, materials, accessors, bufferViews }).filter(([, v]) => v.length)),
      ...(this.length ? { buffers: [{ byteLength: this.length }] } : {}),
      ...(this.extensions.size ? { extensionsUsed: [...this.extensions] } : {}),
    };
    const text = new TextEncoder().encode(JSON.stringify(gltf)), jsonLength = (text.length + 3) & ~3, hasBin = this.length > 0;
    const total = 12 + 8 + jsonLength + (hasBin ? 8 + this.length : 0), out = new Uint8Array(total), dv = new DataView(out.buffer);
    dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
    dv.setUint32(12, jsonLength, true); dv.setUint32(16, 0x4e4f534a, true);
    out.fill(0x20, 20, 20 + jsonLength); out.set(text, 20);
    if (hasBin) {
      let p = 20 + jsonLength;
      dv.setUint32(p, this.length, true); dv.setUint32(p + 4, 0x004e4942, true); p += 8;
      for (const c of this.chunks) { out.set(c, p); p += (c.length + 3) & ~3; }
    }
    return out;
  }
  private push(bytes: Uint8Array): void { this.chunks.push(bytes); this.length += (bytes.length + 3) & ~3; }
}
