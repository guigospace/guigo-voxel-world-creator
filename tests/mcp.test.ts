import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer } from '../src/mcp/server.js';
import { Workspace } from '../src/mcp/workspace.js';
import { encodePng } from '../src/preview/png.js';

const root = mkdtempSync(join(tmpdir(), 'gvw-'));
const client = new Client({ name: 'test', version: '1' });
type Result = { content: { type: string; text?: string; data?: string }[]; isError?: boolean };
const call = async (name: string, args: Record<string, unknown> = {}): Promise<Result & { text: string }> => {
  const r = (await client.callTool({ name, arguments: args })) as Result;
  return { ...r, text: r.content.map((c) => c.text ?? '').join('\n') };
};
beforeAll(async () => {
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([createServer(new Workspace(root)).connect(a), client.connect(b)]);
});
afterAll(async () => { await client.close(); rmSync(root, { recursive: true, force: true }); });

describe('MCP server', () => {
  it('lists tools, the catalog and the guides', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name)).toEqual(expect.arrayContaining(['catalog', 'create_world', 'edit_world', 'preview', 'export_world', 'guide']));
    expect((await call('catalog')).text).toContain('well');
    expect(JSON.parse((await call('catalog', { id: 'well' })).text).params.radius.max).toBe(2);
    expect((await call('guide', { topic: 'blueprints' })).text).toContain('hollow');
    expect((await client.readResource({ uri: 'guigo-voxel-world://guide/terrain' })).contents[0]!.mimeType).toBe('text/markdown');
  });
  it('the example of the blueprint guide works', async () => {
    const guide = (await call('guide', { topic: 'blueprints' })).text, example = JSON.parse(/a stool: (.*)$/m.exec(guide)![1]!);
    const r = await call('preview', { blueprint: example, width: 120, height: 90 });
    expect(r.isError, r.text).toBeFalsy();
  });
  it('creates, edits, previews, undoes and exports', async () => {
    expect((await call('create_world', { world: 'demo', seed: 2, terrain: { preset: 'flat', size: [32, 32] } })).isError).toBeFalsy();
    const r = await call('edit_world', { world: 'demo', operations: [
      { op: 'add', asset: 'well', id: 'well', position: [2, 0, 2], rotation: 90, params: { roof: false } },
      { op: 'set_texture', texture: { id: 'test_mcp', pattern: 'bricks', colors: ['#AA5533', '#BB6644'], accent: '#DDDDDD' } },
      { op: 'set_blueprint', id: 'block', blueprint: { voxelSize: 0.1, parts: [{ name: 'body', ops: [{ op: 'box', from: [-5, 0, -5], to: [5, 10, 5], tex: 'test_mcp' }] }] } },
      { op: 'add', blueprint: 'block', id: 'block', position: [-4, 0, 0] },
      { op: 'edit_terrain', edits: [{ type: 'raise', area: { shape: 'circle', x: -4, z: 0, radius: 3 }, amount: 1 }] },
    ] });
    expect(r.isError, r.text).toBeFalsy();
    const file = join(root, 'worlds', 'demo.world.json'), doc = JSON.parse(readFileSync(file, 'utf8'));
    expect(doc.nodes).toHaveLength(2);
    expect((await call('inspect_world', { world: 'demo', validate: true })).text).toBe('No problems found.');
    const p = await call('preview', { world: 'demo', width: 200, height: 150 });
    expect(Buffer.from(p.content[0]!.data!, 'base64').subarray(1, 4).toString()).toBe('PNG');
    expect((await call('export_world', { world: 'demo', format: 'glb', file: 'out/demo.glb' })).isError).toBeFalsy();
    expect(readFileSync(join(root, 'out', 'demo.glb')).subarray(0, 4).toString()).toBe('glTF');
    for (const format of ['json', 'ts', 'data']) { const e = await call('export_world', { world: 'demo', format, file: `out/demo.${format}` }); expect(e.isError, e.text).toBeFalsy(); }
    await call('history', { world: 'demo', action: 'undo' });
    expect(JSON.parse(readFileSync(file, 'utf8')).nodes).toHaveLength(0);
  });
  it('sees changes made to the file by someone else', async () => {
    await call('create_world', { world: 'shared' });
    const file = join(root, 'worlds', 'shared.world.json'), doc = JSON.parse(readFileSync(file, 'utf8'));
    doc.nodes.push({ id: 'from-outside', asset: 'well', position: [0, 0, 0] });
    writeFileSync(file, JSON.stringify(doc));
    await call('edit_world', { world: 'shared', operations: [{ op: 'add', asset: 'well', id: 'mine' }] });
    expect(JSON.parse(readFileSync(file, 'utf8')).nodes.map((n: { id: string }) => n.id)).toEqual(['from-outside', 'mine']);
  });
  it('failed batches change nothing and explain why', async () => {
    await call('create_world', { world: 'atomic' });
    const file = join(root, 'worlds', 'atomic.world.json'), before = readFileSync(file, 'utf8');
    const r = await call('edit_world', { world: 'atomic', operations: [{ op: 'add', asset: 'well' }, { op: 'remove', path: 'nothing' }] });
    expect(r.isError).toBe(true); expect(r.text).toMatch(/operation 2 \(remove\)/);
    expect(readFileSync(file, 'utf8')).toBe(before);
    expect((await call('inspect_world', { world: 'atomic' })).text).toContain('0 models');
  });
  it('never leaves the workspace nor overwrites silently', async () => {
    await call('create_world', { world: 'safe' });
    for (const file of ['../evil.json', join(tmpdir(), 'evil.json')]) { const r = await call('export_world', { world: 'safe', format: 'json', file }); expect(r.isError).toBe(true); expect(r.text).toContain('outside'); }
    expect((await call('create_world', { world: '../evil' })).isError).toBe(true);
    expect((await call('create_world', { world: 'safe' })).text).toContain('already exists');
    writeFileSync(join(root, 'keep.json'), 'mine');
    expect((await call('export_world', { world: 'safe', format: 'json', file: 'keep.json' })).isError).toBe(true);
    expect(readFileSync(join(root, 'keep.json'), 'utf8')).toBe('mine');
    expect(existsSync(join(tmpdir(), 'evil.json'))).toBe(false);
  });
  it('generates a complete world and imports a PNG texture', async () => {
    const r = await call('create_world', { world: 'full', seed: 5, generate: { size: 96, settlements: { village: 1 }, pois: 1 } });
    expect(r.isError, r.text).toBeFalsy();
    writeFileSync(join(root, 'tex.png'), encodePng(2, 2, new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255])));
    const t = await call('texture_from_png', { world: 'full', file: 'tex.png', id: 'from_png', size: 2, colors: 4 });
    expect(t.isError, t.text).toBeFalsy();
  }, 60_000);
});
