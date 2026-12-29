/**
 * Renders generators to PNG:
 *   npx tsx scripts/preview.ts <out.png> <asset>[:json] [<asset>[:json] ...] [--az 35] [--el 32] [--cut 2.2] [--span 10] [--cols 3] [--gap 1] [--size 960x720]
 *   npx tsx scripts/preview.ts previews/tmp/house.png 'house:{"seed":3}'
 * Or a whole document: npx tsx scripts/preview.ts out.png world.json
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { footprintOf, loadWorld } from '../src/index.js';
import { previewSheet, previewWorld, savePreview, type PreviewOptions } from '../src/preview/index.js';

const args = process.argv.slice(2), flags: Record<string, string> = {}, rest: string[] = [];
for (let i = 0; i < args.length; i++) if (args[i]!.startsWith('--')) flags[args[i]!.slice(2)] = args[++i] ?? ''; else rest.push(args[i]!);
const [out, ...subjects] = rest;
if (!out || !subjects.length) throw new Error('Usage: preview.ts <out.png> <asset[:json]>... | <document.json>');
const [width, height] = (flags.size ?? '960x720').split('x').map(Number), n = (k: string): number | undefined => (flags[k] === undefined ? undefined : Number(flags[k]));
const options: PreviewOptions = Object.fromEntries(Object.entries({ width, height, azimuth: n('az'), elevation: n('el'), cutY: n('cut'), span: n('span') }).filter(([, v]) => v !== undefined));
const started = performance.now();
const result = subjects[0]!.endsWith('.json')
  ? previewWorld(loadWorld(readFileSync(subjects[0]!, 'utf8')), options)
  : previewSheet(subjects.map((s) => { const i = s.indexOf(':'); return i < 0 ? { asset: s } : { asset: s.slice(0, i), params: JSON.parse(s.slice(i + 1)) }; }), { ...options, ...(n('cols') ? { columns: n('cols')! } : {}), gap: n('gap') ?? 1, footprints: footprintOf });
mkdirSync(dirname(out), { recursive: true });
savePreview(out, result);
const { png: _png, ...info } = result;
console.log(JSON.stringify({ ...info, ms: Math.round(performance.now() - started) }));
