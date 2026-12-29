import { describe, expect, it } from 'vitest';
import { collisionBoxes, compileBlueprint, createWorld, exportBlueprintGLB, exportGLB, exportTypeScript, loadWorld, sceneData, type Blueprint, type WorldDocument } from '../src/index.js';

type Any = Record<string, any>;
/** Reads a GLB back, checking the container and every accessor. */
function parse(glb: Uint8Array): { json: Any; read(accessor: number): number[] } {
  const dv = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);
  expect(dv.getUint32(0, true)).toBe(0x46546c67); expect(dv.getUint32(4, true)).toBe(2); expect(dv.getUint32(8, true)).toBe(glb.length);
  const jl = dv.getUint32(12, true); expect(jl % 4).toBe(0); expect(dv.getUint32(16, true)).toBe(0x4e4f534a);
  const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jl))) as Any;
  const p = 20 + jl; let bin = new Uint8Array();
  if (p < glb.length) { const bl = dv.getUint32(p, true); expect(bl % 4).toBe(0); expect(dv.getUint32(p + 4, true)).toBe(0x004e4942); expect(p + 8 + bl).toBe(glb.length); bin = glb.slice(p + 8); expect(json.buffers[0].byteLength).toBe(bl); }
  const read = (i: number): number[] => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = ({ SCALAR: 1, VEC3: 3, VEC4: 4 } as Any)[a.type], size = a.componentType === 5123 ? 2 : 4;
    expect(v.byteOffset % 4).toBe(0); expect(v.byteLength).toBe(a.count * n * size); expect(v.byteOffset + v.byteLength).toBeLessThanOrEqual(bin.length);
    const at = bin.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength);
    const values = [...(a.componentType === 5126 ? new Float32Array(at) : a.componentType === 5123 ? new Uint16Array(at) : new Uint32Array(at))];
    if (a.min) for (let c = 0; c < n; c++) { const col = values.filter((_, k) => k % n === c); expect(a.min[c]).toBe(col.reduce((x, y) => Math.min(x, y))); expect(a.max[c]).toBe(col.reduce((x, y) => Math.max(x, y))); }
    return values;
  };
  for (const m of json.meshes ?? []) for (const pr of m.primitives) {
    const count = json.accessors[pr.attributes.POSITION].count;
    expect(json.accessors[pr.attributes.POSITION].min).toHaveLength(3);
    for (const k of Object.values(pr.attributes) as number[]) { expect(json.accessors[k].count).toBe(count); read(k); }
    const idx = read(pr.indices); expect(idx.length % 3).toBe(0); expect(idx.reduce((a, b) => Math.max(a, b))).toBeLessThan(count);
    expect(json.materials[pr.material]).toBeDefined();
  }
  for (const n of json.nodes ?? []) { if (n.mesh !== undefined) expect(json.meshes[n.mesh]).toBeDefined(); for (const c of n.children ?? []) expect(json.nodes[c]).toBeDefined(); if (n.rotation) expect(Math.hypot(...n.rotation)).toBeCloseTo(1); }
  return { json, read };
}
const lamp: Blueprint = { name: 'Lamp', voxelSize: 0.1, parts: [{ name: 'pole', ops: [{ op: 'box', from: [0, 0, 0], to: [1, 10, 1], tex: '#808080' }] }, { name: 'light', ops: [{ op: 'box', from: [0, 10, 0], to: [1, 11, 1], tex: 'lamp_light' }] }], anchors: [{ name: 'bulb', kind: 'light', position: [0, 10, 0], facing: 90 }] };
const room: Blueprint = { voxelSize: 0.1, parts: [
  { name: 'walls', ops: [{ op: 'box', from: [-20, 0, -20], to: [20, 25, 20], tex: 'stone' }, { op: 'box', from: [-18, 0, -18], to: [18, 25, 18], mode: 'carve' }] },
  { name: 'door', ops: [{ op: 'box', from: [-6, 0, 18], to: [6, 21, 20], mode: 'carve' }, { op: 'box', from: [-6, 0, 19], to: [6, 21, 20], tex: 'oak_boards' }] },
] };
const world = (): WorldDocument => {
  const doc = createWorld({ name: 'Test', terrain: { preset: 'flat', size: [32, 32] } });
  doc.blueprints = { lamp, room };
  doc.nodes.push({ id: 'a', blueprint: 'lamp', position: [2, 0, 0], snap: true }, { id: 'yard', position: [-3, 0, 0], rotation: 90, children: [{ id: 'b', blueprint: 'lamp', position: [0, 0, 4], scale: 2 }] }, { id: 'room', blueprint: 'room', position: [8, 0, 8] });
  return doc;
};

describe('GLB', () => {
  it('shares meshes, keeps paths, transforms, glow and terrain', () => {
    const { json, read } = parse(exportGLB(world(), { anchors: true })), by = (n: string): Any => json.nodes.find((x: Any) => x.name === n);
    expect(json.asset.version).toBe('2.0');
    expect(by('a').mesh).toBe(by('yard/b').mesh);
    expect(by('yard/b').translation[0]).toBeCloseTo(1); expect(by('yard/b').scale).toEqual([2, 2, 2]);
    expect(by('yard/b').rotation[1]).toBeCloseTo(Math.SQRT1_2);
    expect(by('a').extras.path).toBe('a');
    expect(json.nodes[by('a').children[0]]).toMatchObject({ name: 'a#bulb', extras: { kind: 'light' } });
    const mesh = json.meshes[by('a').mesh]; expect(mesh.primitives).toHaveLength(2);
    expect(json.materials[mesh.primitives[1].material].extensions.KHR_materials_unlit).toBeDefined(); expect(json.extensionsUsed).toEqual(['KHR_materials_unlit']);
    expect(by('terrain').children.length).toBeGreaterThan(0);
    // grey #808080 in linear light, a little quantised by the engine
    expect(read(mesh.primitives[0].attributes.COLOR_0)[0]! / 65535).toBeCloseTo(0.216, 1);
  });
  it('bakes noise, reduces and exports single blueprints', () => {
    const plain = exportBlueprintGLB(room), noisy = exportBlueprintGLB(room, { bakeNoise: 0.05 }), low = exportBlueprintGLB(room, { reduce: 2 });
    for (const g of [plain, noisy, low]) parse(g);
    expect(noisy.length).toBeGreaterThan(plain.length); expect(low.length).toBeLessThan(plain.length);
    expect(parse(exportBlueprintGLB(lamp)).json.nodes[0].name).toBe('Lamp');
  });
  it('an empty world and broken nodes still give a valid file', () => {
    parse(exportGLB(createWorld()));
    const doc = createWorld(), warnings: string[] = []; doc.nodes.push({ id: 'x', asset: 'does-not-exist', position: [0, 0, 0] });
    parse(exportGLB(doc, { onWarning: (w) => warnings.push(w) })); expect(warnings.join()).toMatch(/does-not-exist/);
  });
});
describe('TypeScript module', () => {
  it('embeds a document that survives special characters', () => {
    const doc = world(); doc.name = 'A `tick` ${x} \\ */ "q"\nline';
    const code = exportTypeScript(doc), literal = /const source = (`[\s\S]*`);\n\n/.exec(code)![1]!;
    expect(loadWorld((0, eval)(literal) as string)).toEqual(doc);
    expect(code).toContain("from 'guigo-voxel-world-creator/render'"); expect(exportTypeScript(doc, { view: false })).not.toContain('/render');
  });
});
describe('scene data', () => {
  it('covers solid voxels with few boxes', () => {
    const v = compileBlueprint(room), boxes = collisionBoxes(v, 0.1);
    expect(boxes.length).toBeLessThan(20);
    for (const c of v.cells.values()) { const p = [c.x, c.y, c.z].map((k) => (k + 0.5) * 0.1); if (!boxes.some((b) => p.every((q, i) => q >= b.min[i]! && q <= b.max[i]!))) throw new Error(`voxel ${p} not covered`); }
    expect(boxes.some((b) => b.min[0] < 0 && b.max[0] > 0 && b.min[2] < 0 && b.max[2] > 0)).toBe(false);
  });
  it('places anchors in the world, opens doors and builds the grid', () => {
    const d = sceneData(world(), { grid: { cell: 0.5 } });
    expect(JSON.parse(JSON.stringify(d))).toEqual(d);
    const b = d.anchors.find((a) => a.path === 'yard/b')!;
    expect(b.position[0]).toBeCloseTo(1); expect(b.position[1]).toBeCloseTo(2); expect(b.facing).toBe(180);
    expect(d.models.find((m) => m.path === 'a')!.collider).toBe(d.models.find((m) => m.path === 'yard/b')!.collider);
    const g = d.grid!, at = (x: number, z: number): number => g.walkable[Math.floor((z - g.origin[1]) / g.cell) * g.width + Math.floor((x - g.origin[0]) / g.cell)]!;
    expect(g.walkable).toHaveLength(g.width * g.depth);
    expect(at(8.2, 8.2)).toBe(1); expect(at(6.1, 8.2)).toBe(0); expect(at(8.2, 9.9)).toBe(1); expect(at(-10, -10)).toBe(1);
    const closed = sceneData(world(), { grid: { cell: 0.5 }, ignoreParts: [] }).grid!;
    expect(closed.walkable.filter((v) => !v).length).toBeGreaterThan(g.walkable.filter((v) => !v).length);
  });
});
