/**
 * Builds self-contained pages that open from the disk: npx tsx scripts/build-app.ts [editor|example|rift|floripa] (default: all).
 * The examples import the package by name, like a game does, so run `npm run build` first.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

interface Page { html: string; script: string; style: string; out: string }
const PAGES: Record<string, Page> = {
  editor: { html: 'app/src/index.html', script: 'app/src/main.ts', style: 'app/src/style.css', out: 'app/editor.html' },
  example: { html: 'examples/walking-girl/index.html', script: 'examples/walking-girl/src/main.ts', style: 'examples/walking-girl/src/style.css', out: 'examples/walking-girl.html' },
  rift: { html: 'examples/rift-dungeon/index.html', script: 'examples/rift-dungeon/src/main.ts', style: 'examples/rift-dungeon/src/style.css', out: 'examples/rift-dungeon.html' },
  floripa: { html: 'examples/floripa-centro/index.html', script: 'examples/floripa-centro/src/main.ts', style: 'examples/floripa-centro/src/style.css', out: 'examples/floripa-centro.html' },
};
const at = (p: string): string => fileURLToPath(new URL(`../${p}`, import.meta.url));
const bundle = async (entry: string): Promise<string> => {
  const r = await build({ entryPoints: [at(entry)], bundle: true, write: false, minify: true, format: 'iife', platform: 'browser', target: 'es2022', charset: 'utf8', legalComments: 'none', logLevel: 'warning', absWorkingDir: at('') });
  return r.outputFiles[0]!.text;
};
async function buildPage(page: Page): Promise<void> {
  const [script, style] = await Promise.all([bundle(page.script), bundle(page.style)]);
  // functions as replacements: "$&" inside the bundle must stay as it is; "</script" would end the tag
  const html = readFileSync(at(page.html), 'utf8').replace('/*STYLE*/', () => style.trim()).replace('/*SCRIPT*/', () => script.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'));
  writeFileSync(at(page.out), html);
  console.log(`${page.out} (${(html.length / 1024 / 1024).toFixed(2)} MB)`);
}
const only = process.argv[2];
if (only && !PAGES[only]) throw new Error(`Unknown page "${only}". Options: ${Object.keys(PAGES).join(', ')}`);
await Promise.all(Object.entries(PAGES).filter(([name]) => !only || name === only).map(([, page]) => buildPage(page)));
