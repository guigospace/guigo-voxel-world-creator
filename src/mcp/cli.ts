#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { exportGLB, loadWorld } from '../index.js';
import { previewAsset, previewWorld, savePreview, type PreviewOptions } from '../preview/index.js';
import { catalogIndex, catalogText, generatorDetails } from './describe.js';

const HELP = `guigo-voxel-world <command>
  mcp [--root dir]                     MCP server over stdio; worlds are saved in <root>/worlds (default: current folder)
  list [query]                         catalog
  describe <id>                        params, presets and size of a generator
  preview <id|file.json> <out.png>     render; --params '{"seed":3}' --azimuth 35 --elevation 32 --span 10 --cut 2.2 --size 960x720
  glb <file.json> <out.glb>            export a world document
Common: --generators file.js[,file.js]  modules that register your own generators and textures`;

function parse(argv: string[]): { rest: string[]; flags: Record<string, string> } {
  const rest: string[] = [], flags: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) { const a = argv[i]!; if (a.startsWith('--')) flags[a.slice(2)] = argv[++i] ?? ''; else rest.push(a); }
  return { rest, flags };
}
async function main(): Promise<void> {
  const { rest: [command, a, b], flags } = parse(process.argv.slice(2));
  for (const file of (flags.generators ?? '').split(',').filter(Boolean)) await import(pathToFileURL(resolve(file)).href);
  switch (command) {
    case 'mcp': {
      const [{ StdioServerTransport }, { createServer, readVersion }, { Workspace }] = await Promise.all([import('@modelcontextprotocol/sdk/server/stdio.js'), import('./server.js'), import('./workspace.js')]);
      // stdout belongs to the protocol
      console.log = console.info = console.debug = (...args: unknown[]) => console.error(...args);
      await createServer(new Workspace(flags.root || process.env.GUIGO_WORLD_ROOT || process.cwd()), readVersion()).connect(new StdioServerTransport());
      return;
    }
    case 'list': console.log(a ? catalogText({ query: a }) : catalogIndex()); return;
    case 'describe': if (!a) break; console.log(JSON.stringify(generatorDetails(a), null, 2)); return;
    case 'preview': {
      if (!a || !b) break;
      const n = (k: string): number | undefined => (flags[k] === undefined ? undefined : Number(flags[k])), [width, height] = (flags.size ?? '960x720').split('x').map(Number);
      const o = Object.fromEntries(Object.entries({ width, height, azimuth: n('azimuth'), elevation: n('elevation'), span: n('span'), cutY: n('cut') }).filter(([, v]) => v !== undefined)) as PreviewOptions;
      const r = a.endsWith('.json') ? previewWorld(loadWorld(readFileSync(a, 'utf8')), o) : previewAsset(a, flags.params ? JSON.parse(flags.params) : {}, o);
      mkdirSync(dirname(resolve(b)), { recursive: true }); savePreview(b, r);
      console.log(`${b}: ${r.models} models, ${r.triangles} triangles${r.warnings.length ? `\n${r.warnings.join('\n')}` : ''}`);
      return;
    }
    case 'glb': if (!a || !b) break; mkdirSync(dirname(resolve(b)), { recursive: true }); writeFileSync(b, exportGLB(loadWorld(readFileSync(a, 'utf8')))); console.log(b); return;
  }
  console.log(HELP);
  if (command && command !== 'help') process.exitCode = 1;
}
main().catch((e: unknown) => { console.error((e as Error).message); process.exit(1); });
