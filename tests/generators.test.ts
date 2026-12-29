/** Contract tests every generator must pass. MODULE=nature limits to one folder of src. */
import { describe, expect, it } from 'vitest';
import * as api from '../src/index.js';
import { compileBlueprint, footprintOf, hasTexture, listGenerators, resolveGeneratorParams, rotate2, Rng, type GeneratorDefinition, type JsonValue, type ParamSchema } from '../src/index.js';
import { resolveScene } from '../src/scene/index.js';
import { createWorld } from '../src/scene/editor.js';

const only = process.env.MODULE;
let defs: GeneratorDefinition[] = listGenerators();
if (only) {
  const mod = Object.values((await import(/* @vite-ignore */ new URL(`../src/${only}/index.ts`, import.meta.url).href)) as Record<string, unknown>).flat() as GeneratorDefinition[];
  const ids = new Set(mod.filter((g) => g && typeof g === 'object' && 'footprint' in g).map((g) => g.id));
  defs = defs.filter((d) => ids.has(d.id));
}
const cases = (def: GeneratorDefinition): Record<string, JsonValue>[] => [{ seed: 1 }, { seed: 7 }, ...Object.keys(def.presets ?? {}).map((preset) => ({ preset, seed: 2 }))];
const TOLERANCE = 0.3;

it('the catalog loads', () => { expect(api).toBeDefined(); expect(defs.length).toBeGreaterThan(0); });

describe.each(defs.map((d) => [d.id, d] as const))('%s', (id, def) => {
  it('is well described', () => {
    expect(def.description.length).toBeGreaterThan(20);
    expect(def.tags.length).toBeGreaterThan(0);
    for (const [k, p] of Object.entries(def.params as ParamSchema)) expect(p.description, `param ${k}`).toBeTruthy();
    for (const [k, p] of Object.entries(def.params as ParamSchema)) if (p.type === 'texture' && p.default) expect(hasTexture(typeof p.default === 'string' ? p.default : p.default.id), `texture of ${k}`).toBe(true);
    for (const params of cases(def)) expect(resolveGeneratorParams(def, params).warnings).toEqual([]);
  });
  it('is deterministic, serializable and inside its footprint', () => {
    for (const params of cases(def)) {
      const { values, seed } = resolveGeneratorParams(def, params), f = footprintOf(id, params)!, label = JSON.stringify(params);
      if (def.kind === 'model') {
        const make = () => def.build(values, { seed, rng: new Rng(seed) });
        const bp = make();
        expect(JSON.stringify(make()), label).toBe(JSON.stringify(bp));
        expect(JSON.parse(JSON.stringify(bp)), label).toEqual(bp);
        const v = compileBlueprint(bp, { seed });
        expect(v.cells.size, label).toBeGreaterThan(0);
        const { min, max } = v.bounds(), s = bp.voxelSize;
        for (const [a, b, size] of [[min[0]!, max[0]!, f.width], [min[2]!, max[2]!, f.depth]] as const) {
          expect(-a * s, `${label} footprint ${size}`).toBeLessThanOrEqual(size / 2 + TOLERANCE);
          expect(b * s, `${label} footprint ${size}`).toBeLessThanOrEqual(size / 2 + TOLERANCE);
        }
      } else {
        const doc = createWorld(); doc.nodes.push({ id: 'x', asset: id, params, position: [0, 0, 0] });
        const a = resolveScene(doc, { stage: true }), b = resolveScene(doc, { stage: true });
        expect(a.warnings, label).toEqual([]);
        expect(b.models.map((m) => [m.key, m.transform]), label).toEqual(a.models.map((m) => [m.key, m.transform]));
        expect(new Set(a.models.map((m) => m.path)).size, `${label} unique ids`).toBe(a.models.length);
        for (const m of a.models) {
          const mf = footprintOf(m.asset!, undefined), [x, z] = rotate2(m.transform.position[0], m.transform.position[2], 0);
          expect(mf, m.path).not.toBeNull();
          expect(Math.abs(x), `${label} ${m.path}`).toBeLessThanOrEqual(f.width / 2 + TOLERANCE);
          expect(Math.abs(z), `${label} ${m.path}`).toBeLessThanOrEqual(f.depth / 2 + TOLERANCE);
        }
      }
    }
  }, 60_000);
});
