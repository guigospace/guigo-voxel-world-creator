import { footprintOf, getGenerator, listGenerators, type GeneratorFilter } from '../core/registry.js';
import type { SceneNode, WorldDocument } from '../core/types.js';

/** One line per generator, grouped by category. */
export function catalogText(filter: GeneratorFilter): string {
  const list = listGenerators(filter);
  if (!list.length) return 'No generator matches. Call catalog with no arguments to see everything.';
  const groups = new Map<string, string[]>();
  for (const g of list) {
    const line = `- ${g.id} (${g.kind}): ${g.description}${g.presets ? ` Presets: ${Object.keys(g.presets).join(', ')}.` : ''}`;
    groups.set(g.category, [...(groups.get(g.category) ?? []), line]);
  }
  return [...groups].map(([c, lines]) => `## ${c}\n${lines.join('\n')}`).join('\n\n');
}
/** Ids only, to keep the first call short. */
export function catalogIndex(): string {
  const groups = new Map<string, string[]>();
  for (const g of listGenerators()) groups.set(g.category, [...(groups.get(g.category) ?? []), g.id]);
  return `${[...groups].map(([c, ids]) => `${c}: ${ids.join(', ')}`).join('\n')}\n\nUse category or query for descriptions, id for params and presets.`;
}
export function generatorDetails(id: string): object {
  const g = getGenerator(id), f = footprintOf(id);
  return { id: g.id, kind: g.kind, category: g.category, description: g.description, tags: g.tags, params: { seed: { type: 'int', default: 1, description: 'Variation' }, ...g.params }, presets: g.presets ?? {}, defaultFootprintMetres: f };
}
const round = (n: number): number => Math.round(n * 100) / 100;
/** Compact outline of the document tree. */
export function outline(doc: WorldDocument, nodes: readonly SceneNode[], prefix = '', depth = 1, limit = 200): string {
  const lines: string[] = [];
  const walk = (list: readonly SceneNode[], path: string, indent: string, d: number): void => {
    for (const n of list) {
      if (lines.length >= limit) { if (lines.length === limit) lines.push('... (more; narrow it with path or filter)'); return; }
      const params = Object.entries(n.params ?? {}).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(' ');
      lines.push(`${indent}${path}${n.id}: ${n.asset ?? (n.blueprint ? `blueprint:${n.blueprint}` : 'group')} @[${n.position.map(round).join(', ')}]${n.rotation ? ` rot ${round(n.rotation)}` : ''}${n.scale && n.scale !== 1 ? ` x${n.scale}` : ''} ${params.slice(0, 160)}${n.children ? ` (${n.children.length} children)` : ''}${n.tags?.length ? ` #${n.tags.join(' #')}` : ''}`);
      if (n.children && d < depth) walk(n.children, `${path}${n.id}/`, `${indent}  `, d + 1);
    }
  };
  walk(nodes, prefix, '', 1);
  return lines.join('\n') || `(no nodes in "${doc.name}")`;
}
