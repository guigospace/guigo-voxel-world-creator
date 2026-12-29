/** Left tab: terrain preset, its params, brush and list of edits. */
import { listTerrainPresets, resolveParams, type JsonValue, type ParamSchema, type BackdropSpec, type TerrainEdit } from '../../src/index.js';
import type { App } from './app.js';
import type { Brush, BrushTool } from './brush.js';
import { button, debounce, el, fill } from './dom.js';
import { checkbox, paramForm, seedField, selectField, slider } from './param-form.js';
import { textureButton } from './textures-ui.js';

const TOOLS: [BrushTool, string, string][] = [['raise', 'Elevar', 'Cria morros'], ['lower', 'Rebaixar', 'Cava buracos e vales'], ['flatten', 'Aplainar', 'Nivela pela altura do primeiro clique'], ['paint', 'Pintar', 'Troca a textura do chão'], ['path', 'Estrada', 'Arraste para traçar uma estrada'], ['river', 'Rio', 'Arraste para cavar um rio']];
const EDITS: Record<TerrainEdit['type'], string> = { raise: 'Relevo', flatten: 'Aplainado', paint: 'Pintura', path: 'Estrada', river: 'Rio', tunnel: 'Túnel', cave: 'Caverna', hollow: 'Sala subterrânea', pads: 'Base dos edifícios' };
const PRESETS: Record<string, string> = { flat: 'Plano', plains: 'Planície', hills: 'Colinas', mountains: 'Montanhas', desert: 'Deserto', snowlands: 'Terras geladas', canyon: 'Cânion', swamp: 'Pântano', island: 'Ilha', archipelago: 'Arquipélago', coast: 'Litoral', volcano: 'Vulcão', mixed: 'Biomas variados' };
export const presetOptions = (): [string, string][] => listTerrainPresets().map((p) => [p.id, PRESETS[p.id] ?? p.name]);

export function terrainPanel(app: App, brush: Brush): HTMLElement {
  const root = el('div', { className: 'stack' });
  let shown = '';
  const refresh = (force = false): void => {
    const t = app.doc.terrain, key = JSON.stringify([t?.preset, t?.seed, t?.size, t?.edits?.length, brush.tool, app.doc.backdrop]);
    if (root.parentElement?.hidden || (!force && key === shown)) return;
    shown = key;
    if (!t) {
      root.replaceChildren(el('div', { className: 'empty' }, el('p', {}, 'Este mundo não tem terreno.'), button('Criar terreno', () => app.edit((e) => e.setTerrain({ preset: 'flat', size: [96, 96] })), { className: 'primary', icon: 'plus' })));
      return;
    }
    const preset = listTerrainPresets().find((p) => p.id === t.preset) as { description: string; params?: ParamSchema } | undefined, schema = preset?.params ?? {};
    const setParam = debounce((k: string, v: JsonValue) => app.edit((e) => e.setTerrain({ params: { ...app.doc.terrain?.params, [k]: v } })), 160);
    const size = debounce((i: 0 | 1, v: number) => app.edit((e) => { const s = [...app.doc.terrain!.size] as [number, number]; s[i] = v; e.setTerrain({ size: s }); }), 200);
    const edits = t.edits ?? [], around = app.doc.backdrop, setAround = debounce((patch: BackdropSpec) => app.edit((e) => e.setBackdrop(patch)), 200);
    fill(root,
      el('h2', {}, 'Pincel'),
      el('div', { className: 'chips' }, ...TOOLS.map(([id, name, title]) => { const b = button(name, () => { brush.setTool(brush.tool === id ? null : id); refresh(true); }, { title }); if (brush.tool === id) b.classList.add('active'); return b; })),
      brush.tool ? el('p', { className: 'muted small' }, 'Arraste sobre o chão. Botão direito move a câmera. Esc para sair.') : null,
      slider('Raio do pincel', brush.radius, { min: 1, max: 30, step: 0.5, onChange: (v) => { brush.radius = v; } }),
      brush.tool === 'raise' || brush.tool === 'lower' || brush.tool === 'river' ? slider(brush.tool === 'river' ? 'Profundidade' : 'Força (m)', brush.strength, { min: 0.5, max: 10, step: 0.5, onChange: (v) => { brush.strength = v; } }) : null,
      brush.tool === 'paint' || brush.tool === 'path' ? textureButton(brush.texture, (r) => { brush.texture = r; }) : null,
      el('hr'), el('h2', {}, 'Relevo'),
      selectField('Tipo de terreno', t.preset, presetOptions(), (v) => app.edit((e) => e.setTerrain({ preset: v, params: {} }))),
      preset ? el('p', { className: 'muted small' }, preset.description) : null,
      seedField(t.seed, (seed) => app.edit((e) => e.setTerrain({ seed }))),
      slider('Largura (m)', t.size[0], { min: 16, max: 512, step: 8, onChange: (v) => size(0, v) }), slider('Profundidade (m)', t.size[1], { min: 16, max: 512, step: 8, onChange: (v) => size(1, v) }),
      paramForm(schema, resolveParams(schema, t.params ?? {}).values, (k, v) => setParam(k, v)),
      el('h2', {}, 'Mapa ao redor'),
      checkbox('Continuar a paisagem além da borda', !!around, (on) => app.edit((e) => e.setBackdrop(on ? {} : null)), 'Cenário até o horizonte, sem colisão'),
      ...(around ? [
        slider('Distância (m)', around.distance ?? 420, { min: 60, max: 1000, step: 20, onChange: (distance) => setAround({ distance }) }),
        slider('Morros no horizonte (m)', around.hills ?? 34, { min: 0, max: 120, step: 2, onChange: (hills) => setAround({ hills }) }),
        slider('Árvores', around.trees ?? 1, { min: 0, max: 2, step: 0.1, onChange: (trees) => setAround({ trees }) }),
        slider('Arbustos, pedras e grama', around.undergrowth ?? 1, { min: 0, max: 2, step: 0.1, onChange: (undergrowth) => setAround({ undergrowth }) }),
      ] : []),
      edits.length ? el('h2', {}, `Alterações (${edits.length})`) : null,
      ...edits.map((e, i) => el('div', { className: 'row' }, el('span', { className: 'grow small' }, `${i + 1}. ${EDITS[e.type]}`), button('', () => app.edit((ed) => ed.removeTerrainEdit(i)), { icon: 'trash', title: 'Remover alteração', className: 'ghost' }))).slice(-40).reverse(),
      button('Remover terreno', () => app.edit((e) => e.setTerrain(null)), { className: 'danger', icon: 'trash' }));
  };
  app.on('doc', () => refresh()); app.on('tool', () => refresh());
  root.addEventListener('panel-shown', () => refresh(true));
  return root;
}
