/** Right side: params of the previewed asset or properties of the selected node. */
import { getGenerator, hasGenerator, listTextures, resolveGeneratorParams, type Blueprint, type GeneratorDefinition, type SceneNode, type VoxelOp } from '../../src/index.js';
import { describe, type App } from './app.js';
import { button, debounce, el, modal, randomSeed } from './dom.js';
import { assetName, CATEGORIES } from './labels.js';
import { checkbox, jsonField, paramForm, seedField, selectField, slider, type Values } from './param-form.js';

/** Seed, presets and params of a generator. `change(params, live)` receives the complete new params. */
function generatorForm(g: GeneratorDefinition, params: Values, change: (p: Values, rebuild: boolean) => void): HTMLElement {
  const { values, seed } = resolveGeneratorParams(g, params), presets = Object.entries(g.presets ?? {});
  let current = params;
  const set = (p: Values, rebuild = false): void => { current = p; change(p, rebuild); };
  return el('div', { className: 'stack' },
    presets.length ? selectField('Modelo pronto', String(params.preset ?? ''), [['', 'Padrão'], ...presets.map(([k]) => [k, k.replace(/-/g, ' ')] as [string, string])], (v) => { const seedNow = current.seed ?? 1; set(v ? { seed: seedNow, preset: v } : { seed: seedNow }, true); }, presets.map(([k, p]) => `${k}: ${p.description}`).join('\n')) : null,
    seedField(seed, (s) => set({ ...current, seed: s })),
    paramForm(g.params, values, (k, v) => set({ ...current, [k]: v })));
}
/** True while an edit comes from this form: the controls already show the new value, and rebuilding them would drop focus and drags. */
let own = false;
function quiet(fn: () => void): void { own = true; try { fn(); } finally { own = false; } }

export function inspector(app: App): HTMLElement {
  const root = el('div', { className: 'panel' });
  let shown = '';
  const refresh = (force = false): void => {
    const key = app.mode === 'asset' ? `asset:${app.preview!.asset}` : app.selection ? `node:${app.selection}:${JSON.stringify(app.node(app.selection), (k, v: unknown) => (k === 'children' ? undefined : v))}` : JSON.stringify([app.doc.name, app.doc.nodes.length, app.doc.terrain?.size]);
    if (!force && (key === shown || own)) { shown = key; return; }
    shown = key;
    const scroll = root.scrollTop;
    root.replaceChildren(app.mode === 'asset' ? assetView(app, () => refresh(true)) : app.selection ? nodeView(app, app.selection) : emptyView(app));
    root.scrollTop = scroll;
  };
  app.on('mode', () => refresh()); app.on('selection', () => refresh()); app.on('doc', () => refresh());
  refresh();
  return root;
}
function emptyView(app: App): HTMLElement {
  return el('div', { className: 'stack' }, el('h2', {}, app.doc.name), el('p', { className: 'muted' }, `${app.doc.nodes.length} objetos principais${app.doc.terrain ? `, terreno de ${app.doc.terrain.size.join(' x ')} m` : ', sem terreno'}.`),
    el('p', { className: 'muted' }, 'Clique em um objeto para editar. Clique de novo para entrar no grupo; Alt+clique vai direto na peça.'),
    el('h3', {}, 'Atalhos'), el('p', { className: 'muted small' }, 'W mover · E girar · F enquadrar · Ctrl+D duplicar · Del apagar · Ctrl+Z desfazer · Ctrl+Shift+Z refazer'));
}
function assetView(app: App, refresh: () => void): HTMLElement {
  const p = app.preview!, g = getGenerator(p.asset), apply = debounce((v: Values) => app.setPreviewParams(v), 130);
  let params = p.params;
  return el('div', { className: 'stack' },
    el('div', {}, el('h2', {}, assetName(g)), el('span', { className: 'muted small' }, `${CATEGORIES[g.category].name} · ${g.id}`)), el('p', { className: 'muted small' }, g.description),
    button('Adicionar ao mundo', () => app.place({ asset: p.asset, params }), { className: 'primary', icon: 'plus' }),
    button('Colocar várias com cliques', () => app.setStamp({ asset: p.asset, params }), { icon: 'copy' }), el('hr'),
    generatorForm(g, params, (v, rebuild) => { params = v; if (rebuild) { app.setPreviewParams(v); refresh(); } else apply(v); }));
}
function nodeView(app: App, path: string): HTMLElement {
  const n = app.node(path);
  if (!n) return el('p', { className: 'empty' }, 'Objeto não encontrado.');
  const g = n.asset && hasGenerator(n.asset) ? getGenerator(n.asset) : null;
  const update = debounce((params: Values) => quiet(() => app.edit((e) => e.update(path, { params }))), 160);
  const id = el('input', { type: 'text', value: n.id });
  id.setAttribute('aria-label', 'Nome');
  id.onchange = () => { const next = id.value.trim(); if (next === n.id) return; if (app.edit((e) => e.update(path, { id: next }))) app.select([...path.split('/').slice(0, -1), next].join('/')); else id.value = n.id; };
  return el('div', { className: 'stack' },
    el('div', {}, el('h2', {}, describe(n)), el('span', { className: 'muted small' }, path)), id,
    el('div', { className: 'row wrap' }, button('Duplicar', () => app.duplicate(), { icon: 'copy' }), button('Apagar', () => app.remove(), { icon: 'trash', className: 'danger' }), button('', () => app.frameSelection(), { icon: 'frame', title: 'Enquadrar (F)' })),
    el('h3', {}, 'Posição (metros)'), xyz(n, (position) => quiet(() => app.edit((e) => e.update(path, { position })))),
    slider('Rotação', n.rotation ?? 0, { min: 0, max: 360, step: 5, title: 'Graus', onChange: debounce((rotation: number) => quiet(() => app.edit((e) => e.update(path, { rotation: rotation % 360 }))), 120) }),
    slider('Escala', n.scale ?? 1, { min: 0.25, max: 4, step: 0.05, onChange: debounce((scale: number) => quiet(() => app.edit((e) => e.update(path, { scale }))), 120) }),
    checkbox('Apoiar no terreno', n.snap ?? false, (snap) => quiet(() => app.edit((e) => e.update(path, { snap })))),
    g?.kind === 'composer' ? composerActions(app, path, n) : null,
    g?.kind === 'model' ? button('Converter em modelo editável', () => app.edit((e) => e.detach(path)), { icon: 'cube', title: 'Guarda os voxels no projeto para editar peça por peça' }) : null,
    n.blueprint ? button('Editar peças do modelo', () => blueprintEditor(app, n.blueprint!), { icon: 'cube' }) : null,
    g?.kind === 'model' || n.blueprint ? button(`Voxels extras${n.edits?.length ? ` (${n.edits.length})` : ''}`, () => editsEditor(app, path, n.edits ?? []), { icon: 'plus' }) : null,
    g ? el('hr') : null,
    // values are complete, so undefined marks what the new set no longer has
    g ? generatorForm(g, n.params ?? {}, (v, rebuild) => { const gone = Object.fromEntries(Object.keys(app.node(path)?.params ?? {}).filter((k) => !(k in v)).map((k) => [k, undefined])) as unknown as Values; if (rebuild) app.edit((e) => e.update(path, { params: { ...gone, ...v } })); else update({ ...gone, ...v }); }) : null);
}
function composerActions(app: App, path: string, n: SceneNode): HTMLElement {
  return el('div', { className: 'row wrap' },
    n.children ? null : button('Expandir em peças', () => app.edit((e) => e.expand(path)), { icon: 'open', title: 'Escreve cada peça no projeto para editar uma a uma' }),
    button(n.children ? 'Refazer e descartar ajustes' : 'Outra variação', () => app.edit((e) => e.regenerate(path, randomSeed())), { icon: 'dice' }));
}
function xyz(n: SceneNode, onChange: (p: [number, number, number]) => void): HTMLElement {
  const inputs = n.position.map((v) => el('input', { type: 'number', step: '0.25', value: String(Math.round(v * 1000) / 1000) }));
  for (const i of inputs) i.onchange = () => { const p = inputs.map((x) => x.valueAsNumber); if (p.every(Number.isFinite)) onChange(p as [number, number, number]); };
  return el('div', { className: 'xyz' }, ...inputs.map((i, k) => el('label', {}, 'XYZ'[k]!, i)));
}
/** Parts of a blueprint owned by the document, as JSON. */
function blueprintEditor(app: App, id: string): void {
  const bp = structuredClone(app.doc.blueprints![id]!) as Blueprint, list = el('div', { className: 'stack' });
  const draw = (): void => list.replaceChildren(...bp.parts.map((p, i) => el('div', { className: 'field' }, el('div', { className: 'name' }, el('strong', {}, p.name), button('Remover', () => { bp.parts.splice(i, 1); draw(); }, { className: 'ghost danger' })), jsonField('', p.ops as never, (v) => { p.ops = v as unknown as VoxelOp[]; }, '', 5))));
  draw();
  const m = modal(`Peças de ${id}`, el('div', { className: 'stack' }, el('p', { className: 'muted small' }, `Voxel de ${bp.voxelSize} m. Cada peça é uma lista de operações (box, cylinder, roof...). Há ${listTextures().length} texturas disponíveis.`), list), [
    button('Nova peça', () => { bp.parts.push({ name: `part-${bp.parts.length + 1}`, ops: [{ op: 'box', from: [0, 0, 0], to: [10, 10, 10], tex: 'oak_planks' }] }); draw(); }, { icon: 'plus' }), el('span', { className: 'grow' }),
    button('Aplicar', () => { let ok = false; app.edit((e) => { e.setBlueprint(id, bp); ok = true; }); if (ok) m.close(); }, { className: 'primary' }),
  ]);
}
function editsEditor(app: App, path: string, edits: VoxelOp[]): void {
  let value = edits;
  const m = modal('Voxels extras', el('div', { className: 'stack' }, el('p', { className: 'muted small' }, 'Operações aplicadas por cima do modelo gerado, em voxels. Modos: add, fill, paint, carve. Exemplo: [{"op":"box","from":[-5,0,10],"to":[5,12,12],"mode":"carve"}]'), jsonField('Operações', edits as never, (v) => { value = v as unknown as VoxelOp[]; }, '', 10)), [
    button('Aplicar', () => { let ok = false; app.edit((e) => { if (!Array.isArray(value)) throw new Error('As operações precisam ser uma lista'); e.update(path, { edits: value }); const bad = e.validate().filter((p) => p.startsWith(path)); if (bad.length) { e.undo(); throw new Error(bad[0]); } ok = true; }); if (ok) m.close(); }, { className: 'primary' }),
  ]);
}
