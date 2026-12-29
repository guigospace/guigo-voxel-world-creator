import type { WorldEditor } from '../scene/editor.js';
import type { AddInput, Operation, UpdateInput } from './schemas.js';

const clean = (o: object): Record<string, unknown> => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

/** Applies one operation and says what happened. */
export function applyOperation(e: WorldEditor, o: Operation): string {
  switch (o.op) {
    case 'add': { const { op: _op, parent, ...node } = o; return `added ${e.add(clean(node) as AddInput, parent)}`; }
    case 'update': { const { op: _op, path, ...patch } = o; e.update(path, clean(patch) as UpdateInput); return `updated ${path}`; }
    case 'remove': e.remove(o.path); return `removed ${o.path}`;
    case 'duplicate': return `duplicated as ${e.duplicate(o.path, o.offset)}`;
    case 'expand': { const c = e.expand(o.path); return `expanded ${o.path}: ${c.length} children (${c.slice(0, 40).map((n) => n.id).join(', ')}${c.length > 40 ? ', ...' : ''})`; }
    case 'regenerate': e.regenerate(o.path, o.seed); return `regenerated ${o.path}`;
    case 'detach': { const id = e.detach(o.path, o.blueprint); return `detached ${o.path} into blueprint "${id}" (parts: ${e.doc.blueprints![id]!.parts.map((p) => p.name).join(', ')})`; }
    case 'set_blueprint': e.setBlueprint(o.id, o.blueprint); return `saved blueprint "${o.id}"`;
    case 'set_part': e.setBlueprintPart(o.blueprint, o.part, o.ops); return `${o.ops ? 'saved' : 'removed'} part "${o.part}" of "${o.blueprint}"`;
    case 'set_texture': e.setTexture(o.texture); return `saved texture "${o.texture.id}"`;
    case 'set_terrain': e.setTerrain(o.terrain); return o.terrain ? 'terrain changed' : 'terrain removed';
    case 'set_backdrop': e.setBackdrop(o.backdrop && clean(o.backdrop)); return o.backdrop ? 'backdrop changed' : 'backdrop removed';
    case 'set_weather': e.setWeather(o.weather && clean(o.weather)); return o.weather ? `weather: ${e.doc.weather?.kind ?? 'normal'}` : 'weather removed';
    case 'edit_terrain': e.editTerrain(...o.edits); return `${o.edits.length} terrain edit(s) added`;
    case 'remove_terrain_edit': e.removeTerrainEdit(o.index); return `terrain edit ${o.index} removed`;
  }
}
/** All or nothing, as one undo step. */
export function applyOperations(editor: WorldEditor, operations: readonly Operation[]): string[] {
  return editor.transaction(() => operations.map((o, i) => {
    try { return applyOperation(editor, o); } catch (e) { throw new Error(`operation ${i + 1} (${o.op}) failed, nothing was changed: ${(e as Error).message}`); }
  }));
}
