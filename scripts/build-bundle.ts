/** Bundles the CLI + MCP server into one file, so the Claude Code plugin runs without npm install. */
import { build } from 'esbuild';

await build({
  entryPoints: ['src/mcp/cli.ts'], outfile: 'bundle/cli.mjs', bundle: true, platform: 'node', format: 'esm', target: 'node20', minify: true, legalComments: 'linked',
  // some dependencies still call require() for Node built-ins
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
console.log('bundle/cli.mjs');
