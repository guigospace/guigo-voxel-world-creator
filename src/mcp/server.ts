import { readFileSync } from 'node:fs';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { createWorld, exportGLB, exportTypeScript, generateWorld, listPatterns, listTerrainPresets, listTextures, getTexture, resolveScene, sceneData, validateTexture } from '../index.js';
import type { Category, JsonValue, TerrainSpec, WorldDocument } from '../core/types.js';
import { previewAsset, previewBlueprint, previewWorld, type PreviewOptions, type PreviewResult } from '../preview/index.js';
import { textureFromPng } from '../textures/png.js';
import { catalogIndex, catalogText, generatorDetails, outline } from './describe.js';
import { GUIDES } from './guides.js';
import { applyOperations } from './operations.js';
import { camera, operation, params } from './schemas.js';
import { Workspace } from './workspace.js';

type Content = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string };
const text = (value: string | object): { content: Content[] } => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 1) }] });
/** Errors become readable tool results, so the model can correct the call. */
const safe = <A>(fn: (args: A) => { content: Content[] }) => async (args: A) => {
  try { return fn(args); } catch (e) { return { ...text(`Error: ${(e as Error).message}`), isError: true }; }
};
const name = z.string().describe('World name (file worlds/<name>.world.json)');

export function createServer(workspace: Workspace, version = '0.1.0'): McpServer {
  const server = new McpServer({ name: 'guigo-voxel-world', version }, {
    instructions: 'Create and edit voxel worlds, cities, fortresses, POIs, interiors and world map dioramas for games. Start with catalog(); read guide("workflow") once. Always look at a preview before saying something is done.',
  });

  server.registerTool('guide', {
    title: 'Guide', description: 'Reference texts: workflow (read first), blueprints (voxel operations), terrain (edits), textures.',
    inputSchema: { topic: z.enum(['workflow', 'blueprints', 'terrain', 'textures']) }, annotations: { readOnlyHint: true },
  }, safe(({ topic }: { topic: string }) => text(GUIDES[topic]!)));

  server.registerTool('catalog', {
    title: 'Catalog', description: 'Ready-made generators (nature, furniture, rooms, props, buildings, POIs, fortresses, cities, world maps). No arguments: all ids. query/category: descriptions. id: params, presets and size. terrain: terrain presets.',
    inputSchema: { query: z.string().optional(), category: z.string().optional(), id: z.string().optional(), terrain: z.boolean().optional() }, annotations: { readOnlyHint: true },
  }, safe((a: { query?: string; category?: string; id?: string; terrain?: boolean }) => {
    if (a.id) return text(generatorDetails(a.id));
    if (a.terrain) return text({ presets: listTerrainPresets() });
    if (!a.query && !a.category) return text(catalogIndex());
    return text(catalogText({ ...(a.query ? { query: a.query } : {}), ...(a.category ? { category: a.category as Category } : {}) }));
  }));

  server.registerTool('textures', {
    title: 'Textures', description: 'Lists textures (optional query), shows one definition (id) or the patterns available for new textures (patterns: true).',
    inputSchema: { query: z.string().optional(), id: z.string().optional(), patterns: z.boolean().optional() }, annotations: { readOnlyHint: true },
  }, safe((a: { query?: string; id?: string; patterns?: boolean }) => {
    if (a.id) return text(getTexture(a.id));
    if (a.patterns) return text(listPatterns().map(({ id, description, options }) => ({ id, description, options })));
    return text(listTextures(a.query).map((t) => t.id).join(', ') || 'No texture matches');
  }));

  server.registerTool('create_world', {
    title: 'Create world', description: 'Creates a world document: empty, with terrain only, or complete with "generate" (terrain, settlements, POIs, roads and nature).',
    inputSchema: {
      world: name, seed: z.number().int().optional(), overwrite: z.boolean().optional().describe('Replace an existing world with this name'),
      terrain: z.record(z.string(), z.unknown()).optional().describe('{ preset, size: [x, z], params }; see guide("terrain")'),
      generate: z.record(z.string(), z.unknown()).optional().describe('Options of generateWorld, e.g. { size: 256, terrain: { preset: "hills" }, settlements: { village: 1, fortress: 1 }, pois: 5 }. Pass {} for defaults'),
    }, annotations: { destructiveHint: true },
  }, safe((a: { world: string; seed?: number; overwrite?: boolean; terrain?: object; generate?: object }) => {
    workspace.worldFile(a.world);
    const seed = a.seed ?? 1;
    const doc: WorldDocument = a.generate
      ? generateWorld({ name: a.world, seed, ...(a.terrain ? { terrain: a.terrain } : {}), ...a.generate } as Parameters<typeof generateWorld>[0])
      : createWorld({ name: a.world, seed, ...(a.terrain ? { terrain: a.terrain as Partial<TerrainSpec> } : {}) });
    const editor = workspace.create(a.world, doc, a.overwrite);
    return text(`Created ${workspace.worldFile(a.world)}\n${outline(editor.doc, editor.doc.nodes)}`);
  }));

  server.registerTool('list_worlds', { title: 'List worlds', description: 'Worlds saved in the workspace.', inputSchema: {}, annotations: { readOnlyHint: true } },
    safe(() => text({ workspace: workspace.root, worlds: workspace.list() })));

  server.registerTool('inspect_world', {
    title: 'Inspect world', description: 'Outline of a world: nodes with paths, positions and params. path: details of one node (its generated pieces are listed even if not expanded). near/filter: search. validate: checks everything.',
    inputSchema: {
      world: name, path: z.string().optional(), depth: z.number().int().min(1).max(6).optional(), filter: z.string().optional().describe('Text in id, asset, name or tags'),
      near: z.object({ x: z.number(), z: z.number(), radius: z.number() }).optional(), validate: z.boolean().optional(),
    }, annotations: { readOnlyHint: true },
  }, safe((a: { world: string; path?: string; depth?: number; filter?: string; near?: { x: number; z: number; radius: number }; validate?: boolean }) => {
    const e = workspace.editor(a.world), d = e.doc;
    if (a.validate) { const p = e.validate(); return text(p.length ? `Problems:\n${p.join('\n')}` : 'No problems found.'); }
    if (a.path) {
      const node = e.peek(a.path);
      return text(`${JSON.stringify({ ...node, children: undefined, terrain: node.terrain?.length ? `${node.terrain.length} edits` : undefined }, null, 1)}\n${node.children ? outline(d, node.children, `${a.path}/`, a.depth ?? 1) : ''}`);
    }
    if (a.filter || a.near) return text(e.find({ ...(a.filter ? { text: a.filter } : {}), ...(a.near ? { near: a.near } : {}) }).slice(0, 100).map((f) => `${f.path}: ${f.node.asset ?? f.node.blueprint ?? 'group'} world [${f.world.map((n) => n.toFixed(1)).join(', ')}]`).join('\n') || 'Nothing found (pieces of composers that were not expanded are not searched)');
    const s = resolveScene(d);
    return text(`${d.name} (seed ${d.seed}), ${s.models.length} models\nterrain: ${JSON.stringify(d.terrain ? { ...d.terrain, edits: d.terrain.edits?.map((t, i) => `${i}: ${t.type}`) } : null)}\nblueprints: ${Object.keys(d.blueprints ?? {}).join(', ') || '-'}\ntextures: ${(d.textures ?? []).map((t) => t.id).join(', ') || '-'}\n${outline(d, d.nodes, '', a.depth ?? 1)}${s.warnings.length ? `\nwarnings:\n${s.warnings.slice(0, 20).join('\n')}` : ''}`);
  }));

  server.registerTool('edit_world', {
    title: 'Edit world', description: 'Applies a batch of operations (place, move, change, remove, expand, detach, blueprints, textures, terrain) and saves. All or nothing; one undo step.',
    inputSchema: { world: name, operations: z.array(operation).min(1).max(500) },
  }, safe((a: { world: string; operations: z.infer<typeof operation>[] }) => {
    const e = workspace.editor(a.world), done = applyOperations(e, a.operations);
    workspace.save(a.world);
    const warnings = resolveScene(e.doc).warnings;
    return text(`${done.join('\n')}${warnings.length ? `\nwarnings:\n${warnings.slice(0, 20).join('\n')}` : ''}`);
  }));

  server.registerTool('history', {
    title: 'Undo or redo', description: 'Undoes or redoes the last edit_world batches of this session.',
    inputSchema: { world: name, action: z.enum(['undo', 'redo']), steps: z.number().int().min(1).max(50).optional() },
  }, safe((a: { world: string; action: 'undo' | 'redo'; steps?: number }) => {
    const e = workspace.editor(a.world); let n = 0;
    while (n < (a.steps ?? 1) && e[a.action]()) n++;
    if (n) workspace.save(a.world);
    return text(n ? `${a.action}: ${n} step(s)` : `Nothing to ${a.action}`);
  }));

  type PreviewInput = { backdrop?: boolean; world?: string; path?: string; asset?: string; params?: Record<string, JsonValue>; blueprint?: object; azimuth?: number; elevation?: number; target?: [number, number, number]; span?: number; cut_y?: number; width?: number; height?: number };
  server.registerTool('preview', {
    title: 'Preview', description: 'Renders a PNG of a world, one node of it (path), a catalog asset with params, or a blueprint. Look at it and judge before going on.',
    inputSchema: { world: name.optional(), path: z.string().optional().describe('Only this node of the world'), backdrop: z.boolean().optional().describe('Also draw the country around the map (whole world only)'), asset: z.string().optional(), params: params.optional(), blueprint: z.record(z.string(), z.unknown()).optional().describe('Unsaved blueprint to try'), ...camera }, annotations: { readOnlyHint: true },
  }, safe((a: PreviewInput) => {
    const { azimuth, elevation, target, span, cut_y: cutY, width = 800, height = 600 } = a;
    const o = Object.fromEntries(Object.entries({ azimuth, elevation, target, span, cutY, width, height }).filter(([, v]) => v !== undefined)) as PreviewOptions;
    let r: PreviewResult;
    if (a.blueprint) r = previewBlueprint(a.blueprint as never, o);
    else if (a.asset) r = previewAsset(a.asset, a.params ?? {}, o);
    else if (a.world) {
      const e = workspace.editor(a.world);
      if (a.path) { const { terrain: _t, ...rest } = e.doc; r = previewWorld({ ...rest, nodes: [{ ...e.peek(a.path), position: [0, 0, 0], rotation: 0 }] }, o); }
      else r = previewWorld(e.doc, { ...o, ...(a.backdrop ? { backdrop: true } : {}) });
    } else throw new Error('Pass world, asset or blueprint');
    const { png, ...info } = r;
    return { content: [{ type: 'image', data: png.toString('base64'), mimeType: 'image/png' }, { type: 'text', text: JSON.stringify({ ...info, warnings: info.warnings.slice(0, 20) }) }] };
  }));

  server.registerTool('texture_from_png', {
    title: 'Texture from PNG', description: 'Converts a PNG of the workspace into a voxel texture and saves it in a world.',
    inputSchema: { world: name, file: z.string().describe('PNG path inside the workspace'), id: z.string().describe('snake_case id'), size: z.number().int().min(2).max(64).optional().describe('Width in voxels (16)'), colors: z.number().int().min(2).max(64).optional().describe('Palette size (16)') },
  }, safe((a: { world: string; file: string; id: string; size?: number; colors?: number }) => {
    const def = textureFromPng(workspace.path(a.file), { id: a.id, size: a.size ?? 16, colors: a.colors ?? 16 });
    validateTexture(def);
    workspace.editor(a.world).setTexture(def); workspace.save(a.world);
    return text(`Texture "${a.id}" saved in "${a.world}"`);
  }));

  server.registerTool('export_world', {
    title: 'Export', description: 'Writes a world for a game: glb (3D model), json (document, loadWorld), ts (TypeScript module), data (collision boxes, anchors and heights).',
    inputSchema: { world: name, format: z.enum(['glb', 'json', 'ts', 'data']), file: z.string().describe('Destination inside the workspace, e.g. assets/village.glb'), overwrite: z.boolean().optional(), backdrop: z.boolean().optional().describe('glb: include the country around the map') }, annotations: { destructiveHint: true },
  }, safe((a: { world: string; format: 'glb' | 'json' | 'ts' | 'data'; file: string; overwrite?: boolean; backdrop?: boolean }) => {
    const { doc } = workspace.editor(a.world);
    const data = a.format === 'glb' ? exportGLB(doc, { backdrop: a.backdrop ?? false }) : a.format === 'ts' ? exportTypeScript(doc) : JSON.stringify(a.format === 'data' ? sceneData(doc) : doc);
    const file = workspace.export(a.file, data, a.overwrite);
    return text(`Wrote ${file} (${Math.round((typeof data === 'string' ? Buffer.byteLength(data) : data.byteLength) / 1024)} KB)`);
  }));

  for (const [topic, body] of Object.entries(GUIDES))
    server.registerResource(topic, `guigo-voxel-world://guide/${topic}`, { title: `Guide: ${topic}`, mimeType: 'text/markdown' }, async (uri) => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: body }] }));
  return server;
}
/** Works from src/mcp, dist/mcp and the single-file bundle. */
export function readVersion(): string {
  for (const up of ['../package.json', '../../package.json']) {
    try { return (JSON.parse(readFileSync(new URL(up, import.meta.url), 'utf8')) as { version: string }).version; } catch { /* try the next */ }
  }
  return '0.0.0';
}
